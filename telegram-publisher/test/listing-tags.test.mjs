import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectRooms, taggedListing, channelEdit } from '../src/listing-tags.mjs';
import { preview } from '../src/dialog.mjs';
import { classify } from '../src/catalog.mjs';

const chat = {type:'channel', id:-100123, username:'orient_luxury_uz'};
const text = '🏡 ЖК Оазис, 3х ком.\nКомнат 3\nНовостройка, 86 м²';
const tags = '#3комнаты@orient_luxury_uz #новостройки@orient_luxury_uz';

test('room formats, conflicting counts and uncertain housing', () => {
  for (const sample of ['3х ком.', '3-х комнатная', 'Комнат 3', '3/4/9', '3 хонали', '3 xonali', '3 комнаты 85 м²']) {
    assert.equal(detectRooms(sample), 3, sample);
  }
  assert.equal(detectRooms('2-комнатная или 3-комнатная'), null);
  assert.equal(detectRooms('Этаж 4/9, 65 м²'), null);
  assert.equal(detectRooms('Цена 123 ком.'), null);
  assert.equal(taggedListing('ЖК Оазис, 2 комнаты'), 'ЖК Оазис, 2 комнаты\n\n#2комнаты@orient_luxury_uz');
  assert.doesNotMatch(taggedListing('Комнат 4, не новостройка'), /#новостройки/);
  assert.match(taggedListing('Вторичный рынок, 5-комнатная'), /#5комнат@orient_luxury_uz #вторичка@orient_luxury_uz$/);
  assert.equal(taggedListing('1-комнатная квартира, вторичка и новостройки'), '1-комнатная квартира, вторичка и новостройки\n\n#1комната@orient_luxury_uz');
});

test('preview, direct forwards, edits and catalog agree', () => {
  const expected = text + '\n\n' + tags;
  assert.equal(preview({mode:'forward',values:{raw:text}}),expected);
  assert.equal(taggedListing(expected),expected);
  assert.equal(taggedListing('Цена 70000, комнат 2\n\n' + tags), 'Цена 70000, комнат 2\n\n#2комнаты@orient_luxury_uz');
  assert.equal(classify(text,11).rooms,3);
  assert.equal(classify(text,11).newbuild,1);
  assert.equal(classify('ЖК Оазис, 3х ком., вторичка',11).newbuild,0);
  const entity = {type:'bold',offset:3,length:2};
  const post = {chat, message_id:5, caption:text, caption_entities:[entity],show_caption_above_media:true};
  const edit = channelEdit(post);
  assert.equal(edit.method,'editMessageCaption');
  assert.deepEqual(edit.params,{chat_id:chat.id,message_id:5,caption:expected,caption_entities:[entity],show_caption_above_media:true});
  assert.equal(channelEdit({...post, caption:expected}),null);
  assert.equal(channelEdit({...post, caption:text+' '.repeat(975)}),null);
  assert.equal(channelEdit({chat,text:'НЕДВИЖИМОСТЬ НА ВЫБОР\nНовостройки\n2 комнаты'}),null);
});

test('service processes two forwards, one caption per album, retries no rejected edit, ignores other channels', async t => {
  const dir = mkdtempSync(join(tmpdir(),'aga-channel-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  Object.assign(process.env,{BOT_TOKEN:'mock',ADMIN_CHAT_ID:'123',CHANNEL_ID:'@orient_luxury_uz',
    PUBLISHER_DB:join(dir,'test.sqlite'),PUBLISHER_CATALOG_SCAN:'0',PUBLISHER_READY_FILE:''});
  const post = {chat, message_id:1, forward_origin:{type:'channel'},text};
  const album = {chat, message_id:2,media_group_id:'10',caption:'Продажа, вторичка, 2 комнаты'};
  const updates = [
    {channel_post:{...post,chat:{...chat,username:'other',id:-100456}}},
    {channel_post:post},
    {channel_post:{...post,message_id:5,text:'Старая версия, 2 комнаты'}},
    {channel_post:{...album,caption:undefined}},
    {channel_post:{...album,message_id:3}},
    {channel_post:{...album,message_id:4}},
    {edited_channel_post:{...post,message_id:5,text:taggedListing(text)}},
    {edited_channel_post:{...album,media_group_id:'11',message_id:6,caption:'Вторичка, 1 комната'}},
  ].map((u,i)=>({...u,update_id:i+1}));
  const edits = [];
  let allowed;
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    const method = url.split('/').at(-1);
    const params = JSON.parse(opts.body);
    let result;
    if (method === 'getMe') result = {username:'AGA_Estate_Publisher_01_bot'};
    else if (method === 'getWebhookInfo') result = {url:''};
    else if (method === 'getUpdates') {
      allowed = params.allowed_updates;
      if (params.offset) {
        await new Promise(resolve=>setTimeout(resolve,40));
        process.emit('SIGTERM');
      }
      result = params.offset ? [] : updates;
    } else {
      edits.push([method, params.message_id, params.text || params.caption]);
      if (params.message_id === 1) return Response.json({ok:false,error_code:403});
      result = true;
    }
    return Response.json({ok:true,result});
  });
  await import('../src/service.mjs');
  for (let i=0;i<100 && edits.length<3;i++) await new Promise(resolve=>setTimeout(resolve,10));
  assert.ok(allowed.includes('channel_post') && allowed.includes('edited_channel_post'));
  assert.deepEqual(edits,[
    ['editMessageText',1,text+'\n\n'+tags],
    ['editMessageCaption',3,taggedListing(album.caption)],
    ['editMessageCaption',6,taggedListing('Вторичка, 1 комната')],
  ]);
});
