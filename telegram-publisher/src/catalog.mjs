import { randomBytes } from 'node:crypto';
import { districts } from './dialog.mjs';

const aliases=[
  ['алмазар','олмазор','olmazor','almazar'],['бектемир','bektemir'],
  ['мираба','миробод','mirobod','mirabad'],['мирзоулугбек','mirzoulugbek','mirzoulughbek'],
  ['сергели','сирғали','сирғали','sergeli','sirğali','sirgali'],
  ['учтеп','учтепа','uchtepa'],['чиланзар','чилонзор','chilonzor','chilanzar'],
  ['шайхантахур','шайхонтоҳур','shayxontohur','shaykhantakhur'],
  ['юнусабад','юнусобод','yunusobod','yunusabad'],['яккасарай','яккасарой','yakkasaroy'],
  ['яшнабад','яшнобод','yashnobod','yashnabad'],['янгихаёт','yangihayot']
];
const clean=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[\s\-–'‘’ʻʼ]/g,'');
const entity={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
export function plainHtml(s) {
  return s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(_,e)=>{
    if(e[0]==='#') {
      const n=e[1]?.toLowerCase()==='x'?parseInt(e.slice(2),16):Number(e.slice(1));
      return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
    }
    return entity[e.toLowerCase()]??' ';
  }).replace(/\r/g,'').trim();
}
function number(s) {
  if(!s) return null;
  let v=s.replace(/\s/g,'');
  if(/^\d{1,3}(?:[.,]\d{3})+$/.test(v)) v=v.replace(/[.,]/g,'');
  else v=v.replace(',','.');
  const n=Number(v);
  return Number.isFinite(n)&&n>0?n:null;
}
export function classify(text,id,roomHint=null) {
  if(!text||/НЕДВИЖИМОСТЬ НА ВЫБОР/i.test(text)||/Объявление\s+\d+\s*↗/iu.test(text)) return null;
  const lines=text.split('\n').filter(Boolean);
  const preferred=lines.filter(l=>/район|туман|тумани|district|tuman|📍/iu.test(l));
  const findDistrict=t=>aliases.findIndex(a=>a.some(x=>clean(t).includes(clean(x))));
  let di=findDistrict(preferred.join(' '));
  if(di<0) di=findDistrict(text);
  const rm=text.match(/#(\d{1,2})комнат/iu)||text.match(/(\d{1,2})[\s-]*комнат(?:н|а|ы|ая|ые)/iu)||
    text.match(/комнат(?:ы|ность)?\s*[:·–-]?\s*(\d{1,2})\b/iu)||
    text.match(/(\d{1,2})\s*(?:хоналик|хонали|хона|xonal[i]?|rooms?\b)/iu);
  const rooms=roomHint||(+rm?.[1]>0&&+rm?.[1]<=20?+rm[1]:null);
  const am=text.match(/(\d+(?:[.,]\d+)?)\s*(?:м[²2]|кв\.?\s*м|кв\.?\s*метр|m[²2])/iu)||
    text.match(/площад[ььи]\s*[:·–-]?\s*(\d+(?:[.,]\d+)?)/iu);
  const area=number(am?.[1]);
  const pm=text.match(/цен[аы]\s*[:·–-]?\s*(\d[\d \u00a0.,]{0,18})\s*(?:\$|usd|у\.?\s?е\.?|дол|у\.?\s?э\.?)/iu)||
    text.match(/(\d[\d \u00a0.,]{0,18})\s*(?:\$|usd|у\.?\s?е\.?)(?:\s|$)/iu);
  const price=number(pm?.[1]);
  const rent=/аренд|сда[еёю]|сдам|ижара|ijara|\brent\b|на[её]м/iu.test(text);
  const newbuild=/новостро|#новостройки|жилой комплекс|(?:^|\s)жк\s|новый дом|novostroy|yangi (?:uy|qurilish)/iu.test(text);
  if(!rooms&&!area&&!/квартир|недвижимост|продажа|аренда|уй сотил|хонадон|дом прода/iu.test(text)) return null;
  return {id,district:di>=0?districts[di]:null,rooms,area,price,rent:+rent,newbuild:+newbuild};
}
export const pageIds=html=>[...html.matchAll(/data-post="orient_luxury_uz\/(\d+)"/g)].map(m=>+m[1]);
export function parsePage(html,roomHints=new Map()) {
  const parts=[...html.matchAll(/data-post="orient_luxury_uz\/(\d+)"/g)];
  return parts.map((m,i)=>{
    const id=+m[1],part=html.slice(m.index,parts[i+1]?.index??html.length);
    const body=part.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if(!body) return null;
    return classify(plainHtml(body),id,roomHints.get(id));
  }).filter(Boolean);
}
export function createCatalog(db,seed) {
  db.exec('CREATE TABLE IF NOT EXISTS catalog_listings (id INTEGER PRIMARY KEY,district TEXT,rooms INTEGER,area REAL,price REAL,rent INTEGER,newbuild INTEGER);'+
    'CREATE TABLE IF NOT EXISTS catalog_sessions (chat TEXT PRIMARY KEY,state TEXT NOT NULL)');
  const put=db.prepare('INSERT INTO catalog_listings VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET '+
    'district=coalesce(excluded.district,district),rooms=coalesce(excluded.rooms,rooms),area=coalesce(excluded.area,area),'+
    'price=coalesce(excluded.price,price),rent=max(excluded.rent,rent),newbuild=max(excluded.newbuild,newbuild)');
  const add=r=>put.run(r.id,r.district??null,r.rooms??null,r.area??null,r.price??null,r.rent||0,r.newbuild||0);
  const insert=db.prepare('INSERT OR IGNORE INTO catalog_listings VALUES (?,?,?,?,?,?,?)');
  for(const r of seed) insert.run(r.id,r.district??null,r.rooms??null,r.area??null,r.price??null,r.rent||0,r.newbuild||0);
  const load=db.prepare('SELECT state FROM catalog_sessions WHERE chat=?');
  const save=db.prepare('INSERT OR REPLACE INTO catalog_sessions VALUES (?,?)');
  const remove=db.prepare('DELETE FROM catalog_sessions WHERE chat=?');
  return {add,get:chat=>{try{return JSON.parse(load.get(chat)?.state||'null')}catch{return null}},
    save:(chat,s)=>save.run(chat,JSON.stringify(s)),remove:chat=>remove.run(chat),results:s=>{
      s=normalizeState(s);
      const where=[],args=[];
      if(s.section==='rent') where.push('rent=1');
      if(s.section==='new') where.push('newbuild=1');
      if(s.section!=='rent'&&s.deal==='rent') where.push('rent=1');
      if(s.deal==='sale') where.push('rent=0');
      if(s.district){where.push('district=?');args.push(s.district);}
      if(s.rooms.length) {
        const choices=s.rooms.filter(n=>n<4),conditions=[];
        if(choices.length) {
          conditions.push('rooms IN ('+choices.map(()=>'?').join(',')+')');
          args.push(...choices);
        }
        if(s.rooms.includes(4)) conditions.push('rooms>=4');
        where.push('('+conditions.join(' OR ')+')');
      }
      if(s.area){where.push('area '+(s.area.op==='gt'?'>':'<')+' ?');args.push(s.area.value);}
      if(s.price){where.push('price '+(s.price.op==='gt'?'>=':'<=')+' ?');args.push(s.price.value);}
      const clause=where.length?' WHERE '+where.join(' AND '):'';
      const total=db.prepare('SELECT count(*) AS n FROM catalog_listings'+clause).get(...args).n;
      const page=Math.max(0,Math.min(s.page||0,Math.max(0,Math.ceil(total/8)-1)));
      const rows=db.prepare('SELECT * FROM catalog_listings'+clause+' ORDER BY id DESC LIMIT 8 OFFSET ?').all(...args,page*8);
      return {total,page,rows};
    }};
}
const rev=()=>randomBytes(8).toString('hex');
const roomList=value=>[...new Set((Array.isArray(value)?value:value==null?[]:[value])
  .map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=4))].sort((a,b)=>a-b);
function normalizeState(s) {
  return {...s,rooms:roomList(s.rooms),roomsChosen:s.roomsChosen??(s.rooms!=null||['area','areaValue','price','priceValue','results'].includes(s.stage)),
    deal:s.deal??(s.section==='rent'?'rent':null),dealChosen:s.dealChosen??(s.section==='rent')};
}
export const catalogStart=(section='main')=>({stage:section==='main'?'main':section==='districts'?'district':'rooms',
  section,district:null,deal:section==='rent'?'rent':null,dealChosen:section==='rent',
  rooms:[],roomsChosen:false,area:null,price:null,page:0,rev:rev()});
const move=(s,stage,patch={})=>({...s,...patch,stage,rev:rev()});
const sectionNames={districts:'Районы',new:'Новостройки',rent:'Аренда',all:'Все объявления'};
const dealNames={rent:'Аренда',sale:'Продажа'};
const roomsText=rooms=>rooms.map(n=>n===4?'4+':String(n)).join(', ');
function summary(s) {
  const lines=[];
  if(s.section&&s.section!=='main') lines.push('Раздел · '+(sectionNames[s.section]||s.section));
  if(s.district) lines.push('Район · '+s.district);
  if(s.dealChosen) lines.push('Сделка · '+(dealNames[s.deal]||'любая'));
  if(s.roomsChosen||s.rooms.length) lines.push('Комнатность · '+(s.rooms.length?roomsText(s.rooms):'любая'));
  if(s.areaChosen||s.area) lines.push('Площадь · '+(s.area?(s.area.op==='gt'?'>':'<')+' '+s.area.value+' м²':'любая'));
  if(s.priceChosen||s.price) lines.push('Цена · '+(s.price?(s.price.op==='gt'?'от ':'до ')+s.price.value+' USD':'любая'));
  return lines.join('\n');
}
export function catalogView(s,store,error='') {
  s=normalizeState(s);
  const b=(text,action)=>({text,callback_data:'cat:'+s.rev+':'+action});
  const rows=[]; let text='';
  const add=(...buttons)=>rows.push(buttons);
  if(s.stage==='main') {
    text='Каталог недвижимости';
    add(b('Районы','section.districts'),b('Новостройки','section.new'));
    add(b('Аренда','section.rent'),b('Все объявления','section.all'));
    add(b('Подать объявление','submit'));
  } else if(s.stage==='district') {
    text='Выберите район Ташкента';
    for(let i=0;i<districts.length;i+=2) add(...districts.slice(i,i+2).map((d,j)=>b(d,'district.'+(i+j))));
    if(s.section!=='districts') add(b('Все районы','district.all'));
  } else if(s.stage==='deal') {
    text='Выберите тип сделки';
    add(b((s.deal==='sale'&&s.dealChosen?'✓ ':'')+'Продажа','deal.sale'),
      b((s.deal==='rent'&&s.dealChosen?'✓ ':'')+'Аренда','deal.rent'));
    add(b((s.deal===null&&s.dealChosen?'✓ ':'')+'Все сделки','deal.all'));
  } else if(s.stage==='rooms') {
    text='Отметьте одну или несколько комнатностей.';
    add(...[1,2,3,4].map(n=>b((s.rooms.includes(n)?'✓ ':'')+(n===4?'4+':n),'rooms.'+n)));
    if(s.rooms.length) add(b('Готово','rooms.done'));
    add(b('Любая комнатность','rooms.all'));
    if(s.section!=='districts') add(b('Район · '+(s.district||'все'),'district.pick'));
    if(s.section!=='rent') add(b('Сделка · '+(dealNames[s.deal]||'все'),'deal.pick'));
  } else if(s.stage==='area') {
    text='Площадь · необязательно';
    add(b('Больше','area.gt'),b('Меньше','area.lt'));
    add(b('Любая площадь','area.all'));
  } else if(s.stage==='areaValue'||s.stage==='priceValue') {
    text=(s.stage==='areaValue'?'Введите площадь в м²':'Введите цену в USD')+
      (s.op==='gt'?' больше указанного значения.':' меньше указанного значения.');
  } else if(s.stage==='price') {
    text='Цена в USD · необязательно';
    add(b('До','price.lt'),b('От','price.gt'));
    add(b('Без ограничения цены','price.all'));
  } else if(s.stage==='results') {
    const {total,page,rows:items}=store.results(s);
    text='Объявления · '+total+'\n\nУже выбрано\n'+summary(s);
    for(const [i,r] of items.entries()) {
      const detail=[r.district,r.rooms?r.rooms+' комн.':null,r.area?r.area+' м²':null,r.price?r.price+' $':null].filter(Boolean).join(' · ');
      add({text:(page*8+i+1)+'. '+(detail||'Открыть объявление'),url:'https://t.me/orient_luxury_uz/'+r.id});
    }
    if(!total) text+='\nПо этим фильтрам пока ничего не найдено. Измените фильтры или попробуйте позже.';
    if(total>8) {
      const nav=[];
      if(page>0) nav.push(b('‹','page.'+(page-1)));
      if((page+1)*8<total) nav.push(b('›','page.'+(page+1)));
      if(nav.length) add(...nav);
    }
    add(b('Изменить фильтры','filters'));
  }
  if(!['main','results'].includes(s.stage)) {
    const selected=summary(s);
    if(selected) text+='\n\nУже выбрано\n'+selected;
  }
  if(['area','areaValue','price','priceValue','results'].includes(s.stage))
    add(b('Изменить комнатность','rooms.pick'));
  if(s.stage!=='main') add(b('Назад','back'),b('Главное','main'));
  return {text:error+text,reply_markup:{inline_keyboard:rows}};
}
export function catalogHandle(s,input) {
  s=normalizeState(s);
  if(input.type==='text'&&['areaValue','priceValue'].includes(s.stage)) {
    const n=number(String(input.text||'').trim());
    if(!n||n>100000000) return {state:s,error:'Введите положительное число.\n'};
    return {state:s.stage==='areaValue'?move(s,'price',{area:{op:s.op,value:n},areaChosen:true}):
      move(s,'results',{price:{op:s.op,value:n},priceChosen:true,page:0})};
  }
  if(input.type!=='callback') return {state:s,error:'Используйте кнопки.\n'};
  const [,r,a]=String(input.data).split(':');
  if(r!==s.rev||!a) return {state:s,error:'Кнопка устарела.\n'};
  if(a==='main') return {state:catalogStart()};
  if(a==='submit'&&s.stage==='main') return {submit:true};
  if(s.stage==='main'&&/^section\.(districts|new|rent|all)$/.test(a)) return {state:catalogStart(a.split('.')[1])};
  if(a==='back') {
    const prev={district:s.returnRooms?'rooms':'main',deal:s.dealFromRooms?'rooms':s.section==='districts'?'district':'main',
      rooms:s.roomsReturn|| (s.section==='districts'?'deal':'main'),
      area:'rooms',areaValue:'area',price:'area',priceValue:'price',results:'price'}[s.stage]||'main';
    return {state:move(s,prev,{returnRooms:false,dealFromRooms:false,roomsReturn:null})};
  }
  if(s.stage==='district'&&/^district\.(?:all|\d{1,2})$/.test(a)) {
    const k=a.split('.')[1],d=k==='all'?null:districts[+k];
    if(k!=='all'&&!d) return {state:s};
    return {state:move(s,s.returnRooms?'rooms':s.section==='districts'?'deal':'rooms',{district:d,returnRooms:false})};
  }
  if(s.stage==='rooms'&&a==='district.pick') return {state:move(s,'district',{returnRooms:true})};
  if(s.stage==='rooms'&&a==='deal.pick'&&s.section!=='rent')
    return {state:move(s,'deal',{dealFromRooms:true})};
  if(s.stage==='deal'&&/^deal\.(?:all|sale|rent)$/.test(a)) {
    const d=a.split('.')[1];
    return {state:move(s,'rooms',{deal:d==='all'?null:d,dealChosen:true,dealFromRooms:false})};
  }
  if(s.stage==='rooms'&&/^rooms\.[1-4]$/.test(a)) {
    const n=+a.split('.')[1],rooms=s.rooms.includes(n)?s.rooms.filter(x=>x!==n):roomList([...s.rooms,n]);
    return {state:move(s,'rooms',{rooms,roomsChosen:false})};
  }
  if(s.stage==='rooms'&&(a==='rooms.all'||(a==='rooms.done'&&s.rooms.length))) {
    const target=s.roomsReturn||'area';
    return {state:move(s,target,{rooms:a==='rooms.all'?[]:s.rooms,roomsChosen:true,roomsReturn:null,page:0})};
  }
  if(['area','areaValue','price','priceValue','results'].includes(s.stage)&&a==='rooms.pick') {
    const target=s.stage==='areaValue'?'area':s.stage==='priceValue'?'price':s.stage;
    return {state:move(s,'rooms',{roomsReturn:target})};
  }
  if(s.stage==='area'&&/^area\.(gt|lt|all)$/.test(a)) {
    const op=a.split('.')[1];
    return {state:op==='all'?move(s,'price',{area:null,areaChosen:true}):move(s,'areaValue',{op})};
  }
  if(s.stage==='price'&&/^price\.(gt|lt|all)$/.test(a)) {
    const op=a.split('.')[1];
    return {state:op==='all'?move(s,'results',{price:null,priceChosen:true,page:0}):move(s,'priceValue',{op})};
  }
  if(s.stage==='results'&&a==='filters') return {state:move(s,'rooms')};
  if(s.stage==='results'&&/^page\.\d{1,4}$/.test(a)) return {state:move(s,'results',{page:+a.split('.')[1]})};
  return {state:s,error:'Кнопка устарела.\n'};
}
