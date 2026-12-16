import test from 'node:test';
import assert from 'node:assert/strict';
import { districts, fresh, view, handle, preview, normalizePhone } from '../src/dialog.mjs';

function click(s,action) {
  return handle(s,{type:'callback',data:'aga:'+s.rev+':'+action});
}
function type(s,text) { return handle(s,{type:'text',text}); }

test('all 96 deal, type and district combinations reach review',()=>{
  for(let deal=0;deal<2;deal++) for(let kind=0;kind<4;kind++) for(let district=0;district<12;district++) {
    let s=click(fresh(),'create').state;
    s=click(s,String(deal)).state;
    s=click(s,String(kind)).state;
    const buttons=view(s).reply_markup.inline_keyboard.flat();
    assert.equal(buttons.length,13);
    const old=buttons[district].callback_data;
    s=handle(s,{type:'callback',data:old}).state;
    assert.equal(s.values.district,districts[district]);
    assert.ok(handle(s,{type:'callback',data:old}).stale);
    for(const v of ['Метро',...(kind===2?[]:['2']),'65',...(kind===0?['3/9']:[]),'100000','Ремонт','@contact']) {
      const r=type(s,v);
      assert.ok(!r.error,r.error);
      s=r.state;
    }
    assert.equal(s.stage,'photos');
    s=handle(s,{type:'photo',fileId:'photo-1'}).state;
    s=click(s,'preview').state;
    assert.match(preview(s),new RegExp(districts[district]));
    assert.equal(click(s,'publish').intent,'publish');
    assert.equal(click(s,'submit').intent,'submit');
  }
});
test('shared phone, default selection and editing keep other fields and photos',()=>{
  assert.equal(normalizePhone('998 90 123 45 67'),'+998901234567');
  assert.equal(normalizePhone('bad'),null);
  let s={stage:'contact',rev:'123',values:{deal:'Продажа',kind:'Квартира',district:districts[8],
    landmark:'Метро',rooms:'2',area:'50',floor:'3/9',price:'50000',description:'Ремонт'},photos:['a']};
  assert.equal(view(s,'',{phone:'+998901234567'}).reply_markup.inline_keyboard[0][0].text,'Использовать мой номер');
  assert.equal(view(s).reply_markup.keyboard[0][0].request_contact,true);
  s=handle(s,{type:'contact',phone:'+998901234567'}).state;
  assert.equal(s.stage,'photos');
  s=click(s,'preview').state;
  s=click(s,'edit').state;
  s=click(s,'edit.contact').state;
  s=type(s,'+998931112233').state;
  assert.equal(s.stage,'review');
  assert.equal(s.values.contact,'+998931112233');
  assert.deepEqual(s.photos,['a']);
  assert.match(preview(s),/\+998931112233/);
  s=click(click(s,'edit').state,'edit.photos').state;
  s=click(s,'photo.0').state;
  s=handle(s,{type:'photo',fileId:'b'}).state;
  s=click(s,'review').state;
  assert.deepEqual(s.photos,['b']);
});
test('changing property type requests newly required fields',()=>{
  let s={stage:'review',rev:'x',values:{deal:'Продажа',kind:'Участок',district:districts[0],
    landmark:'Метро',area:'50',price:'100',description:'Дом',contact:'@contact'},photos:[]};
  s=click(click(click(s,'edit').state,'edit.kind').state,'0').state;
  assert.equal(s.stage,'rooms');
  s=click(s,'room.2').state;
  assert.equal(s.stage,'floor');
  s=type(s,'3/9').state;
  assert.equal(s.stage,'review');
});
test('district text, invalid values, resume and forwarded photos',()=>{
  let s=click(click(click(fresh(),'create').state,'0').state,'0').state;
  assert.ok(type(s,'неизвестный').error);
  s=type(s,'Юнусабад').state;
  assert.equal(s.values.district,'Юнусабадский');
  s=handle(s,{type:'start'}).state;
  s=click(s,'resume').state;
  assert.equal(s.stage,'landmark');
  s=click(s,'menu').state;
  s=click(s,'forward').state;
  s=type(s,'Продаётся квартира').state;
  for(let i=0;i<10;i++) s=handle(s,{type:'photo',fileId:'photo-'+i}).state;
  assert.ok(handle(s,{type:'photo',fileId:'extra'}).error);
  s=click(s,'preview').state;
  assert.equal(s.stage,'district');
  s=click(s,'8').state;
  assert.equal(s.stage,'rooms');
  s=click(s,'room.2').state;
  assert.equal(s.stage,'review');
  assert.match(preview(s),/Продаётся квартира/);
  assert.match(preview(s),/Юнусабадский район/);
  assert.match(preview(s),/Комнат: 2/);
  assert.equal(s.photos.length,10);
});
test('district can be changed from the room selector',()=>{
  let s=click(click(click(fresh(),'create').state,'0').state,'0').state;
  s=click(s,'2').state;
  s=type(s,'Метро').state;
  assert.equal(s.stage,'rooms');
  s=click(s,'roomdistrict').state;
  s=click(s,'8').state;
  assert.equal(s.stage,'rooms');
  assert.equal(s.values.district,'Юнусабадский');
  s=click(s,'room.3').state;
  assert.equal(s.values.rooms,'3');
  assert.equal(s.stage,'area');
});
