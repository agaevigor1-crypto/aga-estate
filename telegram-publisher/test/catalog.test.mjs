import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {classify,createCatalog,catalogStart,catalogView,catalogHandle,parsePage} from '../src/catalog.mjs';

function click(s,action) {
  const r=catalogHandle(s,{type:'callback',data:'cat:'+s.rev+':'+action});
  assert.ok(!r.error,r.error);
  return r.state;
}
test('classifies Russian and Uzbek listings and skips menus',()=>{
  const r=classify('📍 Район: Юнусабадский\n2-комнатная квартира\nПлощадь: 65,5 м²\nЦена: 80 000 $\n#новостройки',12);
  assert.deepEqual(r,{id:12,district:'Юнусабадский',rooms:2,area:65.5,price:80000,rent:0,newbuild:1});
  const u=classify('Юнусобод тумани. 3 хона квартира ижара. 90 м². Цена: 500 $',13);
  assert.equal(u.district,'Юнусабадский');
  assert.equal(u.rooms,3);
  assert.equal(u.rent,1);
  assert.equal(classify('2-комнатные\nОбъявление 1 ↗\nОбъявление 2 ↗',14),null);
  const html='<div data-post="orient_luxury_uz/12"><div class="tgme_widget_message_text">2-комнатная квартира<br/>Юнусабадский район</div></div>';
  assert.equal(parsePage(html)[0].district,'Юнусабадский');
});
test('district then rooms, optional area and price, and actual links',()=>{
  const db=new DatabaseSync(':memory:');
  const store=createCatalog(db,[
    {id:10,district:'Юнусабадский',rooms:2,area:65,price:80000,rent:0,newbuild:1},
    {id:11,district:'Юнусабадский',rooms:3,area:95,price:120000,rent:1,newbuild:0},
    {id:12,district:'Мирабадский',rooms:2,area:null,price:null,rent:0,newbuild:0}]);
  let s=catalogStart();
  assert.match(catalogView(s,store).text,/Каталог/);
  s=click(s,'section.districts');
  s=click(s,'district.8');
  s=click(s,'deal.all');
  s=click(s,'rooms.2');
  s=click(s,'rooms.done');
  s=click(s,'area.all');
  s=click(s,'price.all');
  let result=store.results(s);
  assert.equal(result.total,1);
  assert.equal(catalogView(s,store).reply_markup.inline_keyboard[0][0].url,'https://t.me/orient_luxury_uz/10');
  s=click(s,'filters');
  s=click(s,'rooms.all');
  s=click(s,'area.gt');
  s=catalogHandle(s,{type:'text',text:'70'}).state;
  s=click(s,'price.lt');
  s=catalogHandle(s,{type:'text',text:'130000'}).state;
  assert.equal(store.results(s).rows[0].id,11);
  assert.ok(catalogHandle(s,{type:'callback',data:'cat:old:main'}).error);
  db.close();
});
test('district rent supports multiple rooms and preserves the selected filters',()=>{
  const db=new DatabaseSync(':memory:');
  const store=createCatalog(db,[
    {id:1,district:'Юнусабадский',rooms:1,rent:1,newbuild:0},
    {id:2,district:'Юнусабадский',rooms:2,rent:1,newbuild:0},
    {id:3,district:'Юнусабадский',rooms:3,rent:1,newbuild:0},
    {id:4,district:'Юнусабадский',rooms:2,rent:0,newbuild:0},
    {id:5,district:'Мирабадский',rooms:1,rent:1,newbuild:0},
    {id:6,district:'Юнусабадский',rooms:5,rent:1,newbuild:0}]);
  let s=click(catalogStart('districts'),'district.8');
  s=click(s,'deal.rent');
  s=click(s,'rooms.1');
  s=click(s,'rooms.2');
  assert.match(catalogView(s,store).text,/Комнатность · 1, 2/);
  assert.ok(catalogView(s,store).reply_markup.inline_keyboard.flat().some(b=>b.text==='✓ 1'));
  s=click(s,'rooms.done');
  assert.match(catalogView(s,store).text,/Сделка · Аренда/);
  assert.match(catalogView(s,store).text,/Комнатность · 1, 2/);
  s=click(s,'area.all'); s=click(s,'price.all');
  assert.deepEqual(store.results(s).rows.map(r=>r.id),[2,1]);
  s=click(s,'rooms.pick'); s=click(s,'rooms.4'); s=click(s,'rooms.done');
  assert.equal(s.stage,'results');
  assert.deepEqual(store.results(s).rows.map(r=>r.id),[6,2,1]);
  s=click(s,'rooms.pick'); s=click(s,'rooms.all');
  assert.equal(store.results(s).total,4);
  db.close();
});
test('legacy room selections remain visible and editable',()=>{
  const db=new DatabaseSync(':memory:'),store=createCatalog(db,[]);
  let s={stage:'area',section:'districts',district:'Мирабадский',rooms:2,rev:'old'};
  assert.match(catalogView(s,store).text,/Комнатность · 2/);
  s=click(s,'rooms.pick');
  assert.ok(catalogView(s,store).reply_markup.inline_keyboard.flat().some(b=>b.text==='✓ 2'));
  s=click(s,'rooms.done');
  assert.equal(s.stage,'area');
  db.close();
});
test('new builds and rent are independent catalog sections',()=>{
  const db=new DatabaseSync(':memory:');
  const store=createCatalog(db,[{id:1,rent:1,newbuild:0},{id:2,rent:0,newbuild:1}]);
  for(const [section,id] of [['rent',1],['new',2]]) {
    let s=catalogStart(section);
    s=click(s,'rooms.all'); s=click(s,'area.all'); s=click(s,'price.all');
    assert.equal(store.results(s).rows[0].id,id);
  }
  db.close();
});
