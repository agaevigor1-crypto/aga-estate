import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

test('only owner has the site button and can submit through the running poller', async t=>{
  const root = mkdtempSync(join(tmpdir(),'aga-site-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const database = join(root,'publisher.sqlite');
  const db = new DatabaseSync(database);
  db.exec('CREATE TABLE chats (id TEXT PRIMARY KEY, state TEXT NOT NULL)');
  const review = {rev:'preview',stage:'review',photos:['picture'],values:{
    district:'Мирабадский', deal:'Продажа', kind:'Квартира', rooms:'3', area:'75',
    price:'97000', floor:'3/7', description:'Квартира с ремонтом',
  }};
  for (const id of ['42','123']) db.prepare('INSERT INTO chats VALUES (?,?)').run(id,JSON.stringify(review));
  db.close();
  Object.assign(process.env,{
    PUBLISHER_DB:database, BOT_TOKEN:'mock', ADMIN_CHAT_ID:'123', PUBLISHER_OWNER_ID:'123',
    PUBLISHER_SUPABASE_URL:'https://test.supabase.co', PUBLISHER_SUPABASE_KEY:'sb_publishable_test',
    PUBLISHER_SITE_EMAIL:'test@example.org', PUBLISHER_SITE_PASSWORD:'test-only',
    CHANNEL_ID:'@testchannel', PUBLISHER_CATALOG_SCAN:'0',PUBLISHER_READY_FILE:'',
  });
  const queue = [];
  let id=0;
  function click(user,data) {
    queue.push({update_id:++id,callback_query:{
      id:String(id),from:{id:user},data,message:{chat:{type:'private',id:user},message_id:id},
    }});
  }
  click(42,'aga:preview:preview_again');
  click(123,'aga:preview:preview_again');
  const previews=[],requests=[],unexpected=[];
  let link, confirmed=false;
  const stopAt = Date.now()+7000;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const path = new URL(url).pathname;
    if (path.startsWith('/file/botmock/')) return new Response(new Uint8Array([255,216,255,17,255,217]));
    if (path === '/auth/v1/token') return Response.json({access_token:'session',expires_in:300});
    if (path === '/auth/v1/user') return Response.json({id:'moderator',app_metadata:{aga_moderator:true}});
    if (path === '/rest/v1/properties') {
      const item=requests.at(-1);
      return Response.json(item ? [{id:item.listing_id,is_published:true,
        property_images:item.photo_paths.map((storage_path,sort_order)=>({storage_path,sort_order}))}] : []);
    }
    if (path.startsWith('/storage/v1/object/')) return Response.json({});
    if (path === '/rest/v1/rpc/publish_bulk_listing_with_phone') {
      if (!confirmed) unexpected.push('early publication');
      requests.push(JSON.parse(options.body));
      return new Response(null,{status:204});
    }
    const method=path.split('/').at(-1);
    const body=JSON.parse(options.body);
    let result=true;
    if (method==='getMe') result={username:'AGA_Estate_Publisher_01_bot'};
    else if (method==='getWebhookInfo') result={url:''};
    else if (method==='getFile') result={file_path:'photos/test.jpg'};
    else if (method==='getUpdates') {
      if (!queue.length) await wait(20);
      if ((link && previews.length===2 && !queue.length) || Date.now()>stopAt) process.emit('SIGTERM');
      result=queue.splice(0);
    } else if (method==='sendMessage') {
      const buttons=body.reply_markup?.inline_keyboard.flat() || [];
      const site=buttons.find(b=>b.text==='🌐 На сайт');
      const confirm=buttons.find(b=>b.text==='Опубликовать на сайте');
      if (body.text.includes('Предпросмотр объявления')) {
        previews.push([body.chat_id,Boolean(site),body.protect_content]);
        if (site) {
          click(42,site.callback_data);
          click(123,site.callback_data);
        }
      }
      if (confirm) {
        if (body.chat_id!=='123' || !body.protect_content) unexpected.push('unprotected confirm');
        confirmed=true;
        click(123,confirm.callback_data);
        click(123,confirm.callback_data);
      }
      if (body.text.startsWith('Опубликовано на сайте')) link=body.text;
    } else if (!['answerCallbackQuery','sendPhoto'].includes(method)) unexpected.push(method);
    if (body.chat_id==='@testchannel') unexpected.push('channel delivery');
    return Response.json({ok:true,result});
  });
  await import('../src/service.mjs');
  while ((!link || previews.length<2) && Date.now()<stopAt) await wait(25);
  await wait(100);
  assert.deepEqual(previews.sort(),[['123',true,true],['42',false,false]]);
  assert.equal(requests.length,1);
  assert.ok(link.includes(requests[0].listing_id));
  assert.deepEqual(unexpected,[]);
});
