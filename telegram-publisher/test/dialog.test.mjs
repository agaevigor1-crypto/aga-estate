import test from 'node:test';
import assert from 'node:assert/strict';
import { districts, fresh, view, handle, preview } from '../src/dialog.mjs';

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
    assert.ok(click(s,'submit').submit);
  }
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
  assert.equal(preview(s),'Продаётся квартира');
  assert.equal(s.photos.length,10);
});
