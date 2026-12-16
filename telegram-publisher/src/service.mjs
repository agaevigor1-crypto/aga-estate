import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fresh, handle, view, preview } from './dialog.mjs';

const token=process.env.BOT_TOKEN;
const admin=process.env.ADMIN_CHAT_ID;
const channel=process.env.CHANNEL_ID;
const expected='AGA_Estate_Publisher_01_bot';
if(!token || !admin || !/^\d+$/.test(admin) || !channel) {
  console.error('Set BOT_TOKEN, ADMIN_CHAT_ID and CHANNEL_ID before starting.');
  process.exit(1);
}
const path=resolve(process.env.PUBLISHER_DB || './data/publisher.sqlite');
mkdirSync(dirname(path),{recursive:true});
const db=new DatabaseSync(path);
db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, state TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY, chat TEXT NOT NULL, state TEXT NOT NULL,
    status TEXT NOT NULL, created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS seen (id INTEGER PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS inbox (id INTEGER PRIMARY KEY, chat TEXT NOT NULL, payload TEXT NOT NULL);
`);
const getChat=db.prepare('SELECT state FROM chats WHERE id=?');
const saveChat=db.prepare('INSERT OR REPLACE INTO chats(id,state) VALUES(?,?)');
const getSubmission=db.prepare('SELECT * FROM submissions WHERE id=?');
const setStatus=db.prepare('UPDATE submissions SET status=? WHERE id=?');
const seen=db.prepare('SELECT id FROM seen WHERE id=?');
const markSeen=db.prepare('INSERT OR IGNORE INTO seen(id) VALUES(?)');
const putInbox=db.prepare('INSERT OR IGNORE INTO inbox(id,chat,payload) VALUES(?,?,?)');
const removeInbox=db.prepare('DELETE FROM inbox WHERE id=?');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let stopping=false;
process.on('SIGINT',()=>{stopping=true});
process.on('SIGTERM',()=>{stopping=true});

// Never log request URLs or Telegram response bodies. They may contain credentials.
async function api(method, body={}, timeout=15000) {
  let response, result;
  try {
    response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)
    });
    result=await response.json();
  } catch { throw new Error('Telegram transport failed: '+method); }
  if(!result.ok) {
    const err=new Error('Telegram request failed: '+method+' ('+(result.error_code||response.status)+')');
    err.code=result.error_code||response.status;
    err.retryAfter=result.parameters?.retry_after;
    throw err;
  }
  return result.result;
}
async function send(chat_id,text,reply_markup) {
  try { return await api('sendMessage',{chat_id,text,...(reply_markup?{reply_markup}:{})}); }
  catch(e) {
    if(e.code===429 && e.retryAfter && e.retryAfter<=30) {
      await wait(e.retryAfter*1000);
      return api('sendMessage',{chat_id,text,...(reply_markup?{reply_markup}:{})});
    }
    throw e;
  }
}
function getState(chat) {
  const row=getChat.get(String(chat));
  try { return row?JSON.parse(row.state):fresh(); } catch { return fresh(); }
}
function show(chat,s,error='') {
  const v=view(s,error);
  return send(chat,v.text,v.reply_markup);
}
function moderationKeyboard(id) {
  return {inline_keyboard:[[
    {text:'Одобрить',callback_data:'mod:approve:'+id},
    {text:'Отклонить',callback_data:'mod:reject:'+id}
  ]]};
}
async function photos(chat,files,caption='') {
  if(!files.length) return;
  if(files.length===1) {
    return api('sendPhoto',{chat_id:chat,photo:files[0],...(caption?{caption}:{})});
  }
  return api('sendMediaGroup',{chat_id:chat,media:files.map((media,i)=>({
    type:'photo',media,...(i===0&&caption?{caption}:{})
  }))});
}
async function review(id) {
  const row=getSubmission.get(id);
  if(!row) return;
  const s=JSON.parse(row.state);
  await photos(admin,s.photos);
  await send(admin,'Заявка '+id+'\n'+preview(s),
    row.status==='pending'?moderationKeyboard(id):undefined);
}
async function moderate(q) {
  const chat=String(q.message?.chat?.id||'');
  if(chat!==admin || String(q.from?.id)!==admin) return;
  const [,action,id]=q.data.split(':');
  const row=getSubmission.get(id);
  if(!row || row.status!=='pending') return send(admin,'Заявка уже обработана.');
  if(action==='reject') {
    setStatus.run('rejected',id);
    await send(admin,'Заявка отклонена.');
    await send(row.chat,'Объявление отклонено модератором.').catch(()=>{});
    return;
  }
  if(action!=='approve') return;
  const s=JSON.parse(row.state);
  // Do not retry an ambiguous Telegram publish. An operator can inspect the channel.
  setStatus.run('publishing',id);
  try {
    const body=preview(s);
    if(s.photos.length && body.length<=1024) await photos(channel,s.photos,body);
    else {
      if(s.photos.length) await photos(channel,s.photos);
      await send(channel,body);
    }
    setStatus.run('published',id);
  } catch {
    setStatus.run('publish_uncertain',id);
    await send(admin,'Результат публикации неизвестен. Проверьте канал вручную. Заявка '+id);
    return;
  }
  await send(admin,'Опубликовано. '+id);
  await send(row.chat,'Объявление опубликовано.').catch(()=>{});
}
async function processUpdate(u) {
  if(seen.get(u.update_id)) return;
  const q=u.callback_query;
  if(q?.data?.startsWith('mod:')) {
    await moderate(q);
    markSeen.run(u.update_id);
    return;
  }
  const m=u.message || q?.message;
  if(!m || m.chat?.type!=='private' || !q && !u.message) {
    markSeen.run(u.update_id);
    return;
  }
  const chat=String(m.chat.id), text=m.text||'';
  if(!q && chat===admin && /^\/pending(?:\s|$)/.test(text)) {
    const rows=db.prepare("SELECT id,status FROM submissions WHERE status IN ('pending','publish_uncertain','publishing') ORDER BY created DESC LIMIT 20").all();
    await send(admin,rows.length?rows.map(r=>'/review '+r.id+' · '+r.status).join('\n'):'Нет заявок.');
    markSeen.run(u.update_id); return;
  }
  if(!q && chat===admin && /^\/review [a-f0-9-]{36}$/.test(text)) {
    await review(text.split(' ')[1]);
    markSeen.run(u.update_id); return;
  }
  const state=getState(chat);
  let input;
  if(q) {
    if(!q.data?.startsWith('aga:')) { markSeen.run(u.update_id); return; }
    input={type:'callback',data:q.data};
  } else if(/^\/(?:start|menu)(?:@\w+)?(?:\s|$)/i.test(text)) input={type:'start'};
  else if(m.photo?.length) input={type:'photo',fileId:m.photo.at(-1).file_id,caption:m.caption};
  else input={type:'text',text};
  const result=handle(state,input);
  if(result.submit) {
    const id=randomUUID();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('INSERT INTO submissions VALUES(?,?,?,?,?)').run(id,chat,JSON.stringify(result.submission),'pending',Date.now());
      saveChat.run(chat,JSON.stringify(result.state));
      markSeen.run(u.update_id);
      db.exec('COMMIT');
    } catch(e) { db.exec('ROLLBACK'); throw e; }
    await Promise.all([
      show(chat,result.state).catch(()=>console.error('Submission confirmation failed.')),
      review(id).catch(()=>console.error('Review notification failed; use /pending.'))
    ]);
    return;
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    saveChat.run(chat,JSON.stringify(result.state));
    markSeen.run(u.update_id);
    db.exec('COMMIT');
  } catch(e) { db.exec('ROLLBACK'); throw e; }
  // Photo uploads are accumulated silently. The existing Preview button remains active.
  if(input.type!=='photo' || result.error) {
    await show(chat,result.state,result.stale?'Кнопка устарела.\n':result.error||'');
  } else {
    clearTimeout(photoTimers.get(chat));
    const rev=result.state.rev;
    photoTimers.set(chat,setTimeout(()=>{
      photoTimers.delete(chat);
      const latest=getState(chat);
      if(latest.rev===rev) show(chat,latest).catch(()=>console.error('Photo confirmation failed.'));
    },800));
  }
}

const workers=new Map();
const photoTimers=new Map();
function drain() {
  const chats=db.prepare('SELECT DISTINCT chat FROM inbox').all();
  for(const {chat} of chats) {
    if(workers.has(chat)) continue;
    const worker=(async()=>{
      while(!stopping) {
        const row=db.prepare('SELECT id,payload FROM inbox WHERE chat=? ORDER BY id LIMIT 1').get(chat);
        if(!row) break;
        try { await processUpdate(JSON.parse(row.payload)); removeInbox.run(row.id); }
        catch(e) {
          // A committed update must never be applied to the next field after a send failure.
          if(seen.get(row.id)) removeInbox.run(row.id);
          console.error('Update failed:',e.message);
          if(!seen.get(row.id)) break;
        }
      }
    })();
    workers.set(chat,worker);
    worker.finally(()=>workers.delete(chat)).catch(()=>{});
  }
}

async function main() {
  const me=await api('getMe');
  if(me.username?.toLowerCase()!==expected.toLowerCase()) throw new Error('Unexpected bot identity.');
  const hook=await api('getWebhookInfo');
  if(hook.url) throw new Error('A webhook is configured. Stop and check the existing deployment.');
  console.log('Publisher ready for @'+me.username);
  const offsetRow=db.prepare("SELECT value FROM meta WHERE key='offset'").get();
  let offset=Number(offsetRow?.value||0);
  while(!stopping) {
    try {
      drain();
      const updates=await api('getUpdates',{offset,timeout:25,allowed_updates:['message','callback_query']},35000);
      if(!updates.length) continue;
      // Acknowledge immediately. Network delivery runs independently for each chat.
      for(const u of updates.filter(u=>u.callback_query))
        api('answerCallbackQuery',{callback_query_id:u.callback_query.id},5000).catch(()=>{});
      const nextOffset=Math.max(...updates.map(u=>u.update_id))+1;
      db.exec('BEGIN IMMEDIATE');
      try {
        for(const u of updates) {
          const chat=String(u.message?.chat?.id||u.callback_query?.message?.chat?.id||u.update_id);
          putInbox.run(u.update_id,chat,JSON.stringify(u));
        }
        db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)').run('offset',String(nextOffset));
        db.exec('COMMIT');
      } catch(e) { db.exec('ROLLBACK'); throw e; }
      offset=nextOffset;
      drain();
      // Keep recent update IDs for restart deduplication.
      db.prepare('DELETE FROM seen WHERE id < ?').run(Math.max(0,offset-10000));
    } catch(e) {
      console.error(e.message);
      if(e.code===409) {
        console.error('Another poller is active. Stop this instance to avoid disrupting it.');
        break;
      }
      await wait(3000);
    }
  }
  await Promise.allSettled([...workers.values()]);
  for(const timer of photoTimers.values()) clearTimeout(timer);
  db.close();
}
main().catch(e=>{console.error(e.message);db.close();process.exitCode=1;});
