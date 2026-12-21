import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createSiteDialog, siteOwner } from '../src/site-dialog.mjs';

const owner = '123';
const draft = () => ({
  rev:'abc', siteKey:'draft-one', stage:'review', photos:['first','second'],
  values:{deal:'Аренда',kind:'Квартира',district:'Юнусабадский',rooms:'3',floor:'4/9',
    description:'Ремонт',area:'75,5',price:'900',contact:'+998901234567'},
});
const message = (text, id=123) => ({message:{text,from:{id},chat:{id,type:'private'}}});
const click = (data, user=123, chat=123, type='private') => ({
  callback_query:{from:{id:user},message:{chat:{id:chat,type}},data},
});

function session(t, publish, id=owner) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  t.after(()=>db.close());
  const state = draft();
  const submission = {state:JSON.stringify(draft()), status:'pending'};
  const messages = [];
  const sent = [];
  const open = () => createSiteDialog({
    db, owner:id, getState:()=>state, getSubmission:key=>key==='test' ? submission : null,
    send:(chat,text,markup,protect)=>{
      assert.equal(chat,owner);
      assert.equal(protect,true);
      messages.push({text, buttons:markup?.inline_keyboard.flat() || []});
    },
    publish:async request=>{
      sent.push(request);
      if (publish) await publish(request);
    },
  });
  const button = label=>{
    const result = messages.at(-1)?.buttons.find(b=>b.text===label);
    assert.ok(result,'No button ' + label + ' on ' + messages.at(-1)?.text);
    return result.callback_data;
  };
  return {state, submission, sent, messages, button, open, handle:open()};
}

test('personal access fails closed with no owner, different IDs, forwarded buttons and groups', async t=>{
  assert.equal(siteOwner('123',undefined),null);
  assert.equal(siteOwner('123','55'),null);
  assert.equal(siteOwner('123','123'),'123');
  const disabled = session(t,undefined,null);
  await disabled.handle(click('site:own:abc'));
  assert.equal(disabled.messages.length,0);
  const {handle,messages,sent,button} = session(t);
  await handle(message('/site',45));
  await handle(click('site:row:test',45,45));
  await handle(click('site:own:abc',123,123,'group'));
  assert.equal(messages.length,0);
  await handle(click('site:own:abc'));
  const confirm = button('Опубликовать на сайте');
  await handle(click(confirm,45));
  await handle(click(confirm,123,45));
  assert.equal(sent.length,0);
  await handle(click(button('Отмена')));
  await handle(click(confirm));
  assert.equal(sent.length,0);
});

test('personal preview sends one listing with agency phone, preserves Telegram draft and rejects stale confirm', async t=>{
  const {handle,button,state,sent,messages} = session(t);
  await handle(message('/site'));
  assert.match(messages.at(-1).text,/75\.5 м²/);
  const old = button('Опубликовать на сайте');
  await handle(click(button('Изменить для сайта')));
  await handle(click(button('Цена в USD')));
  await handle(message('800'));
  const confirm = button('Опубликовать на сайте');
  await handle(click(old));
  assert.equal(sent.length,0);
  await handle(click(confirm));
  assert.match(messages.at(-1).text,/agaestate\.uz\/property\//);
  await handle(click(confirm));
  await handle(click('site:row:test'));
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].photos,state.photos);
  assert.equal(sent[0].listing.price,'800');
  assert.equal(sent[0].listing.deal_type,'rent');
  assert.equal(sent[0].listing.seller_phone,'+998887519999');
  assert.equal(sent[0].listing.floor,'4');
  assert.equal(sent[0].listing.total_floors,'9');
  assert.deepEqual(state,draft());
});

test('forwarded draft requires USD price and valid floors, asks deal and supports changing the text',async t=>{
  const {state,handle,button,sent,messages} = session(t);
  state.values = {raw:'Новостройка, 3х ком. 75 м², 850 000 000 сум',district:'Мирабадский'};
  await handle(click('site:own:abc'));
  await handle(click(button('Продажа')));
  await handle(message('0'));
  assert.match(messages.at(-1).text,/Цена в USD/);
  await handle(message('82000'));
  await handle(message('9/4'));
  assert.match(messages.at(-1).text,/Проверьте/);
  await handle(message('3/9'));
  await handle(click(button('Изменить для сайта')));
  await handle(click(button('Описание')));
  await handle(message('Новостройка с ремонтом'));
  assert.equal(sent.length,0);
  await handle(click(button('Опубликовать на сайте')));
  const data = sent[0].listing;
  assert.equal(data.category,'newbuild');
  assert.equal(data.rooms,'3');
  assert.equal(data.deal_type,'sale');
  assert.equal(data.description,'Новостройка с ремонтом');
  assert.equal(data.price,'82000');
});

test('moderation actions, changed drafts and missing photos cannot bypass confirmation',async t=>{
  const {handle,button,submission,state,sent,messages} = session(t);
  await handle(click('site:row:test'));
  submission.status='rejected';
  await handle(click(button('Опубликовать на сайте')));
  await handle(click('site:own:abc'));
  state.rev='edited';
  await handle(click(button('Опубликовать на сайте')));
  state.photos=[];
  await handle(click('site:own:edited'));
  assert.match(messages.at(-1).text,/фото/);
  assert.equal(sent.length,0);
});

test('retry after restart uses the same listing ID and never repeats a completed write',async t=>{
  let offline=true;
  const {handle,button,open,sent,messages} = session(t,async()=>{
    if (offline) throw new Error('secret');
  });
  await handle(click('site:row:test'));
  await handle(click(button('Опубликовать на сайте')));
  assert.doesNotMatch(messages.at(-1).text,/secret/);
  offline=false;
  const resume=open();
  await resume(click(button('Проверить и повторить')));
  assert.equal(sent.length,2);
  assert.deepEqual(sent[0],sent[1]);
  await resume(click('site:row:test'));
  assert.equal(sent.length,2);
  assert.ok(messages.at(-1).text.includes(sent[0].id));
});
