import { createSiteDialog, siteButton, siteOwner } from './site-dialog.mjs';
import { createSitePublisher, siteConfig } from './site-publish.mjs';
import { channelEdit, matchesChannel } from './listing-tags.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fresh, handle, view, preview, normalizePhone } from './dialog.mjs';
import { classify,createCatalog,catalogStart,catalogView,catalogHandle } from './catalog.mjs';
import { scanCatalog } from './catalog-scan.mjs';

const token=process.env.BOT_TOKEN;
const admin=process.env.ADMIN_CHAT_ID;
const channel=process.env.CHANNEL_ID;
const expected='AGA_Estate_Publisher_01_bot';
if(!token||!admin||!/^\d+$/.test(admin)||!channel) {
  console.error('Set BOT_TOKEN, ADMIN_CHAT_ID and CHANNEL_ID before starting.');
  process.exit(1);
}
const path=resolve(process.env.PUBLISHER_DB||'./data/publisher.sqlite');
mkdirSync(dirname(path),{recursive:true});
const db=new DatabaseSync(path);
db.exec([
  'PRAGMA journal_mode=WAL',
  'CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, state TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, chat TEXT NOT NULL, state TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS seen (id INTEGER PRIMARY KEY)',
  'CREATE TABLE IF NOT EXISTS inbox (id INTEGER PRIMARY KEY, chat TEXT NOT NULL, payload TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS profiles (chat TEXT PRIMARY KEY, phone TEXT NOT NULL, shared_at INTEGER NOT NULL)',
  "INSERT OR IGNORE INTO meta VALUES('moderation','off')"
].join(';'));
db.exec('CREATE TABLE IF NOT EXISTS album_captions (album TEXT PRIMARY KEY, message INTEGER NOT NULL)');
const albumOwner = db.prepare('SELECT message FROM album_captions WHERE album=?');
const saveAlbum = db.prepare('INSERT OR IGNORE INTO album_captions VALUES (?,?)');
const getChat=db.prepare('SELECT state FROM chats WHERE id=?');
const saveChat=db.prepare('INSERT OR REPLACE INTO chats(id,state) VALUES(?,?)');
const getSubmission=db.prepare('SELECT * FROM submissions WHERE id=?');
const setStatus=db.prepare('UPDATE submissions SET status=? WHERE id=?');
const getPhone=db.prepare('SELECT phone FROM profiles WHERE chat=?');
const savePhone=db.prepare('INSERT OR REPLACE INTO profiles VALUES(?,?,?)');
const getMeta=db.prepare('SELECT value FROM meta WHERE key=?');
const setMeta=db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)');
const seen=db.prepare('SELECT id FROM seen WHERE id=?');
const markSeen=db.prepare('INSERT OR IGNORE INTO seen(id) VALUES(?)');
const putInbox=db.prepare('INSERT OR IGNORE INTO inbox(id,chat,payload) VALUES(?,?,?)');
// During downtime Telegram may queue several versions of a single post.
const discardOlderPost = db.prepare(`DELETE FROM inbox WHERE chat=? AND id<? AND
  coalesce(json_extract(payload,'$.channel_post.message_id'),
           json_extract(payload,'$.edited_channel_post.message_id'))=?`);
const removeInbox=db.prepare('DELETE FROM inbox WHERE id=?');
const moderation=()=>getMeta.get('moderation')?.value!=='off';
const catalog=createCatalog(db,JSON.parse(readFileSync(new URL('./catalog-seed.json',import.meta.url),'utf8')));
const phoneFor=chat=>getPhone.get(String(chat))?.phone;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const contactKeyboard={keyboard:[[{text:'Поделиться своим номером',request_contact:true}],[{text:'Главное меню'}]],one_time_keyboard:true,resize_keyboard:true};
const removeKeyboard={remove_keyboard:true};
let stopping=false;
process.on('SIGINT',()=>{stopping=true});
process.on('SIGTERM',()=>{stopping=true});

// Never log request URLs, token values, phone numbers or Telegram response bodies.
async function api(method,body={},timeout=15000) {
  let response,result;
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
async function send(chat_id,text,reply_markup,protect = false) {
  const message = {chat_id,text,reply_markup,protect_content:protect};
  try { return await api('sendMessage',message); }
  catch(e) {
    if(e.code===429&&e.retryAfter&&e.retryAfter<=30) {
      await wait(e.retryAfter*1000);
      return api('sendMessage',message);
    }
    throw e;
  }
}
function getState(chat) {
  const row=getChat.get(String(chat));
  try { return row?JSON.parse(row.state):fresh(); } catch { return fresh(); }
}
const owner = siteOwner(admin, process.env.PUBLISHER_OWNER_ID);
const handleSite = createSiteDialog({
  db, owner, send, getState,
  getSubmission: id => getSubmission.get(id),
  publish: owner && createSitePublisher({config:siteConfig(), api, token}),
});

async function photos(chat,files,caption='') {
  if(!files.length) return;
  if(files.length===1) return api('sendPhoto',{chat_id:chat,photo:files[0],...(caption?{caption}:{})});
  return api('sendMediaGroup',{chat_id:chat,media:files.map((media,i)=>({
    type:'photo',media,...(i===0&&caption?{caption}:{})
  }))});
}
// The exact same renderer is used for the private preview and the channel post.
async function sendContent(chat,s) {
  const body=preview(s),files=s.photos||[];
  if(files.length&&body.length<=1024) return photos(chat,files,body);
  else {
    if(files.length) await photos(chat,files);
    return send(chat,body);
  }
}
async function show(chat,s,error='',render=false) {
  const v=view(s,error,{phone:phoneFor(chat),moderation:moderation()});
  const personal = chat === owner && s.stage === 'review';
  if (personal) {
    const rows = v.reply_markup.inline_keyboard;
    if (!moderation()) rows[0][0].text = 'Опубликовать в канале';
    rows.splice(1, 0, [siteButton('own:' + s.rev)]);
  }
  if(s.stage==='review'&&render&&!error) {
    try { await sendContent(chat,s); }
    catch {
      await send(chat,'Не удалось показать предпросмотр. Попробуйте снова.',{
        inline_keyboard:[[{text:'Повторить',callback_data:'aga:'+s.rev+':preview_again'}]]
      });
      return;
    }
  }
  return send(chat,v.text,v.reply_markup,personal);
}
function moderationKeyboard(id) {
  return {inline_keyboard:[[
    {text:'Одобрить',callback_data:'mod:approve:'+id},
    {text:'Отклонить',callback_data:'mod:reject:'+id}
  ]]};
}
async function review(id) {
  const row=getSubmission.get(id);
  if(!row) return;
  await sendContent(admin,JSON.parse(row.state));
  const keyboard = row.status === 'pending' ? moderationKeyboard(id) : {inline_keyboard:[]};
  if (owner && ['pending','published','publish_uncertain'].includes(row.status)) {
    keyboard.inline_keyboard.push([siteButton('row:' + id)]);
  }
  await send(admin,'Заявка '+id,keyboard.inline_keyboard.length ? keyboard : undefined,Boolean(owner));
}
async function publish(id) {
  const row=getSubmission.get(id);
  if(!row||!['pending','publishing'].includes(row.status)) return;
  setStatus.run('publishing',id);
  let delivery='published';
  try {
    const state=JSON.parse(row.state),message=await sendContent(channel,state);
    setStatus.run('published',id);
    try {
      const messageId=Array.isArray(message)?message[0]?.message_id:message?.message_id;
      const listing=messageId&&classify(preview(state),messageId,Number(state.values.rooms)||null);
      if(listing) catalog.add(listing);
    } catch { console.error('Catalog indexing failed for a published message.'); }
  } catch {
    delivery='uncertain';
    setStatus.run('publish_uncertain',id);
    await send(admin,'Проверьте канал вручную. Результат публикации заявки '+id+' неизвестен.').catch(()=>{});
  }
  const current=getState(row.chat);
  if(current.stage==='sent'&&current.submissionId===id)
    saveChat.run(row.chat,JSON.stringify({...current,delivery}));
  const text=delivery==='published'?'Объявление опубликовано в канале.':
    'Не удалось подтвердить публикацию. Проверьте канал перед повтором.';
  const actions = row.chat === owner ? {inline_keyboard:[[siteButton('row:' + id)]]} : undefined;
  await send(row.chat,text,actions,Boolean(actions)).catch(()=>console.error('Publication notification failed.'));
}
async function moderate(q) {
  if(String(q.message?.chat?.id||'')!==admin||String(q.from?.id)!==admin) return;
  const [,action,id]=q.data.split(':');
  const row=getSubmission.get(id);
  if(!row||row.status!=='pending') return send(admin,'Заявка уже обработана.');
  if(action==='reject') {
    setStatus.run('rejected',id);
    await send(admin,'Заявка отклонена.');
    await send(row.chat,'Объявление отклонено модератором.').catch(()=>{});
  } else if(action==='approve') {
    await publish(id);
    await send(admin,'Статус заявки '+id+' · '+getSubmission.get(id).status);
  }
}
function commitChat(chat,state,updateId) {
  db.exec('BEGIN IMMEDIATE');
  try {
    saveChat.run(chat,JSON.stringify(state));
    markSeen.run(updateId);
    db.exec('COMMIT');
  } catch(e) { db.exec('ROLLBACK'); throw e; }
}
async function showCatalog(chat,state,error='',messageId=null) {
  const v=catalogView(state,catalog,error);
  if(messageId) {
    try {
      return await api('editMessageText',{chat_id:chat,message_id:messageId,text:v.text,reply_markup:v.reply_markup});
    } catch {}
  }
  return send(chat,v.text,v.reply_markup);
}
async function openSubmissionMenu(chat,updateId) {
  catalog.remove(chat);
  const state=handle(getState(chat),{type:'menu'}).state;
  commitChat(chat,state,updateId);
  await show(chat,state);
}
async function processChannelPost(post) {
  if (!matchesChannel(post, channel)) return;
  const text = post.text || post.caption;
  if (!text) return;
  const album = post.media_group_id && post.chat.id + ':' + post.media_group_id;
  const owner = album && albumOwner.get(album);
  if (owner && owner.message !== post.message_id) return;

  const listing = classify(text, post.message_id);
  const edit = channelEdit(post);
  if (!listing && !edit) return;
  if (album) saveAlbum.run(album, post.message_id);
  if (listing) catalog.add(listing);
  if (!edit) return;
  try {
    await api(edit.method, edit.params);
  } catch (error) {
    // An uneditable forward must not block the next listing or trigger a repost.
    if (error.code === 400 || error.code === 403) {
      console.error('Channel edit rejected:', post.message_id, error.code);
      return;
    }
    if (error.retryAfter) await wait(error.retryAfter * 1000);
    throw error;
  }
}

async function processUpdate(u) {
  if(seen.get(u.update_id)) return;
  const post = u.channel_post || u.edited_channel_post;
  if (post) {
    await processChannelPost(post);
    markSeen.run(u.update_id);
    return;
  }
  if (await handleSite(u)) {
    markSeen.run(u.update_id);
    return;
  }
  const q=u.callback_query;
  if(q?.data?.startsWith('mod:')) {
    await moderate(q);
    markSeen.run(u.update_id);
    return;
  }
  const m=u.message||q?.message;
  if(!m||m.chat?.type!=='private') { markSeen.run(u.update_id); return; }
  const chat=String(m.chat.id),text=m.text||'';
  const isAdmin=chat===admin&&String(m.from?.id)===admin&&!q;
  if (isAdmin && text === '/myid') {
    await send(chat,'Ваш Telegram ID · ' + chat, undefined, true);
    markSeen.run(u.update_id);
    return;
  }
  if(isAdmin&&/^\/moderation(?:@\w+)?(?:\s|$)/i.test(text)) {
    const arg=text.trim().split(/\s+/)[1]?.toLowerCase();
    if(arg==='on'||arg==='off') setMeta.run('moderation',arg);
    await send(admin,'Модерация '+(moderation()?'включена.':'отключена.')+
      '\nКоманды /moderation on и /moderation off.');
    markSeen.run(u.update_id); return;
  }
  if(isAdmin&&/^\/pending(?:\s|$)/.test(text)) {
    const rows=db.prepare("SELECT id,status FROM submissions WHERE status IN ('pending','publish_uncertain','publishing') ORDER BY created DESC LIMIT 20").all();
    await send(admin,rows.length?rows.map(r=>'/review '+r.id+' · '+r.status).join('\n'):'Нет заявок.');
    markSeen.run(u.update_id); return;
  }
  if(isAdmin&&/^\/review [a-f0-9-]{36}$/.test(text)) {
    await review(text.split(' ')[1]);
    markSeen.run(u.update_id); return;
  }
  const start=!q&&text.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]+))?\s*$/i);
  if(start) {
    const payload=start[1]||'catalog';
    if(payload==='submit') return openSubmissionMenu(chat,u.update_id);
    const sections={catalog:'main',catalog_districts:'districts',catalog_new:'new',catalog_rent:'rent',catalog_all:'all'};
    const legacy=payload.match(/^room_([0-3])$/);
    if(sections[payload]||legacy) {
      const state=catalogStart(legacy?'districts':sections[payload]);
      if(legacy) state.rooms=Number(legacy[1])+1;
      catalog.save(chat,state);
      markSeen.run(u.update_id);
      return showCatalog(chat,state);
    }
    return openSubmissionMenu(chat,u.update_id);
  }
  if(q?.data?.startsWith('cat:')) {
    const state=catalog.get(chat)||catalogStart();
    const result=catalogHandle(state,{type:'callback',data:q.data});
    if(result.submit) return openSubmissionMenu(chat,u.update_id);
    catalog.save(chat,result.state);
    markSeen.run(u.update_id);
    return showCatalog(chat,result.state,result.error||'',q.message?.message_id);
  }
  const activeCatalog=catalog.get(chat);
  if(!q&&activeCatalog&&!text.startsWith('/')&&text!=='Главное меню'&&!m.contact&&!m.photo) {
    const result=catalogHandle(activeCatalog,{type:'text',text});
    catalog.save(chat,result.state);
    markSeen.run(u.update_id);
    return showCatalog(chat,result.state,result.error||'');
  }
  if(!q&&(/^\/menu(?:@\w+)?(?:\s|$)/i.test(text)||text==='Главное меню')) catalog.remove(chat);
  if(q?.data?.startsWith('aga:')) catalog.remove(chat);
  const state=getState(chat);
  let input;
  if(q) {
    if(!q.data?.startsWith('aga:')) { markSeen.run(u.update_id); return; }
    input={type:'callback',data:q.data};
  } else if(/^\/(?:start|menu)(?:@\w+)?(?:\s|$)/i.test(text)||text==='Главное меню') input={type:'menu'};
  else if(/^\/phone(?:@\w+)?(?:\s|$)/i.test(text)) {
    await send(chat,'Поделитесь своим номером Telegram для следующих объявлений.',contactKeyboard);
    markSeen.run(u.update_id); return;
  } else if(m.contact) {
    const phone=normalizePhone(m.contact.phone_number);
    if(!phone||String(m.contact.user_id||'')!==String(m.from?.id||'')||String(m.from?.id)!==chat) {
      await send(chat,'Поделитесь своим контактом через кнопку. Чужой номер не сохраняется.');
      markSeen.run(u.update_id); return;
    }
    savePhone.run(chat,phone,Date.now());
    if(state.stage!=='contact') {
      await send(chat,'Ваш номер сохранён для следующих объявлений.',removeKeyboard);
      markSeen.run(u.update_id); return;
    }
    input={type:'contact',phone};
  } else if(m.photo?.length) input={type:'photo',fileId:m.photo.at(-1).file_id,caption:m.caption};
  else input={type:'text',text};
  const result=handle(state,input,{phone:phoneFor(chat)});
  if(result.intent) {
    const direct=!moderation();
    // A button shown under an earlier moderation setting never changes its meaning.
    if((result.intent==='publish')!==direct) {
      commitChat(chat,state,u.update_id);
      await send(chat,'Режим публикации изменился. Выберите действие снова.');
      await show(chat,state,'',true);
      return;
    }
    const id=randomUUID();
    const sent={...result.state,submissionId:id,delivery:direct?'publishing':'pending'};
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('INSERT INTO submissions VALUES(?,?,?,?,?)').run(id,chat,JSON.stringify(result.submission),direct?'publishing':'pending',Date.now());
      saveChat.run(chat,JSON.stringify(sent));
      markSeen.run(u.update_id);
      db.exec('COMMIT');
    } catch(e) { db.exec('ROLLBACK'); throw e; }
    if(direct) await publish(id);
    else await Promise.all([
      show(chat,sent).catch(()=>console.error('Submission confirmation failed.')),
      review(id).catch(()=>console.error('Review notification failed; use /pending.'))
    ]);
    return;
  }
  commitChat(chat,result.state,u.update_id);
  if(state.stage==='contact'&&result.state.stage!=='contact'&&!q)
    await send(chat,'Контактный ввод завершён.',removeKeyboard).catch(()=>{});
  if(input.type!=='photo'||result.error) {
    const render=result.state.stage==='review'&&!result.stale&&result.state.rev!==state.rev;
    await show(chat,result.state,result.stale?'Кнопка устарела.\n':result.error||'',render);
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
const workers=new Map(),photoTimers=new Map();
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
  if(process.env.PUBLISHER_READY_FILE)
    writeFileSync(process.env.PUBLISHER_READY_FILE,JSON.stringify({pid:process.pid,started:Date.now(),bot:me.username}));
  console.log('Publisher ready for @'+me.username);
  if(process.env.PUBLISHER_CATALOG_SCAN==='1')
    scanCatalog(catalog,()=>Number(getMeta.get('catalog_cursor')?.value||0),
      n=>setMeta.run('catalog_cursor',String(n)),()=>stopping).catch(()=>console.error('Catalog scan stopped.'));
  let offset=Number(getMeta.get('offset')?.value||0);
  while(!stopping) {
    try {
      drain();
      const updates=await api('getUpdates',{offset,timeout:25,allowed_updates:['message','callback_query','channel_post','edited_channel_post']},35000);
      if(!updates.length) continue;
      for(const u of updates.filter(u=>u.callback_query))
        api('answerCallbackQuery',{callback_query_id:u.callback_query.id},5000).catch(()=>{});
      const nextOffset=Math.max(...updates.map(u=>u.update_id))+1;
      db.exec('BEGIN IMMEDIATE');
      try {
        for(const u of updates) {
          const post = u.channel_post || u.edited_channel_post;
          const chat=String(post?.chat?.id||u.message?.chat?.id||u.callback_query?.message?.chat?.id||u.update_id);
          if (post) discardOlderPost.run(chat, u.update_id, post.message_id);
          putInbox.run(u.update_id,chat,JSON.stringify(u));
        }
        setMeta.run('offset',String(nextOffset));
        db.exec('COMMIT');
      } catch(e) { db.exec('ROLLBACK'); throw e; }
      offset=nextOffset;
      drain();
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
