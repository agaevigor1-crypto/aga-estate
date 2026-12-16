import { randomBytes } from 'node:crypto';

export const districts = ['Алмазарский','Бектемирский','Мирабадский','Мирзо-Улугбекский','Сергелийский','Учтепинский','Чиланзарский','Шайхантахурский','Юнусабадский','Яккасарайский','Яшнабадский','Янгихаётский'];
const short = ['Алмазар','Бектемир','Мирабад','Мирзо-Улугбек','Сергели','Учтепа','Чиланзар','Шайхантахур','Юнусабад','Яккасарай','Яшнабад','Янгихаёт'];
const norm = s => s.toLowerCase().replace(/ё/g,'е').replace(/район|[\s-]/g,'');
const token = () => randomBytes(8).toString('hex');
export const fresh = () => ({stage:'menu', rev:token(), values:{}, photos:[]});
const change = (s,stage,extra={}) => ({...s,...extra,stage,rev:token()});
const opts = {deal:['Продажа','Аренда'],kind:['Квартира','Частный дом','Участок','Офис'],district:districts};
const labels = {deal:'Тип сделки',kind:'Тип недвижимости',district:'Район',landmark:'Ориентир или адрес',rooms:'Количество комнат',area:'Площадь',floor:'Этаж и этажность',price:'Цена в USD',description:'Описание',contact:'Контакт',raw:'Текст объявления',photos:'Фотографии'};
const prompts = {floor:'Этаж и этажность (например, 3/9)'};
const fields = s => s.mode==='forward'?['raw','district','rooms','photos']:[
  'deal','kind','district','landmark',...(s.values.kind==='Участок'?[]:['rooms']),
  'area',...(s.values.kind==='Квартира'?['floor']:[]),'price','description','contact','photos'
];
function nextStage(s) {
  return ({deal:'kind',kind:'district',district:'landmark',landmark:s.values.kind==='Участок'?'area':'rooms',
    rooms:'area',area:s.values.kind==='Квартира'?'floor':'price',floor:'price',price:'description',
    description:'contact',contact:'photos'})[s.stage];
}
export function normalizePhone(value) {
  const s=String(value||'').trim().replace(/[\s().-]/g,'');
  if(!/^\+?\d{7,15}$/.test(s)) return null;
  return s.startsWith('+')?s:'+'+s;
}
function accept(s,value) {
  const values={...s.values,[s.stage]:value};
  if(s.stage==='district'&&s.returnToRooms)
    return {state:change(s,'rooms',{values,returnToRooms:false})};
  if(s.mode==='forward'&&s.forwardSetup) {
    if(s.stage==='district') return {state:change(s,'rooms',{values})};
    if(s.stage==='rooms') return {state:change(s,'review',{values,forwardSetup:false,editing:false})};
  }
  if(s.editing) {
    if(s.stage==='kind') {
      if(value==='Участок') delete values.rooms;
      if(value!=='Квартира') delete values.floor;
    }
    const missing=fields({...s,values}).find(k=>k!=='photos'&&!(s.mode==='forward'&&k==='rooms')&&!values[k]);
    return {state:change(s,missing||'review',{values,editing:!!missing,manualContact:false})};
  }
  return {state:change(s,nextStage({...s,values}),{values,manualContact:false})};
}
export function preview(s) {
  if(s.mode==='forward') {
    const v=s.values,raw=v.raw||'Объявление с фото';
    const districtIndex=districts.indexOf(v.district);
    const hasDistrict=districtIndex>=0&&norm(raw).includes(norm(short[districtIndex]));
    const hasRooms=v.rooms&&new RegExp('(?:^|\\D)'+v.rooms+'[\\s-]*комнат','i').test(raw);
    return [raw,v.district&&!hasDistrict&&'📍 '+v.district+' район',
      v.rooms&&!hasRooms&&'Комнат: '+v.rooms].filter(Boolean).join('\n');
  }
  const v=s.values;
  const lines=[
    '🏠 '+[v.deal,v.kind].filter(Boolean).join(' · '),
    v.district&&'📍 '+v.district+' район',
    v.landmark&&'Ориентир: '+v.landmark,
    v.rooms&&'Комнат: '+v.rooms,
    v.area&&'Площадь: '+v.area+' м²',
    v.floor&&'Этаж: '+v.floor,
    v.price&&'💰 '+v.price+' USD',
    v.description&&'\n'+v.description,
    v.contact&&'📞 '+v.contact
  ].filter(Boolean);
  const n=Number(v.rooms);
  if(Number.isInteger(n)&&n>=1&&n<=20) {
    const word=n===1?'комната':n>=2&&n<=4?'комнаты':'комнат';
    lines.push('\n#'+n+word+'@orient_luxury_uz');
  }
  return lines.join('\n');
}
export function view(s,error='',options={}) {
  const button=(text,action)=>({text,callback_data:'aga:'+s.rev+':'+action});
  let rows=[], text=labels[s.stage] || '';
  if(s.stage==='menu') {
    text='Как хотите подать объявление?';
    rows=[[button('Создать объявление','create')],[button('Переслать готовое','forward')]];
    if(s.resume) rows.unshift([button('Продолжить черновик','resume')]);
  } else if(s.stage==='rooms') {
    text='Выберите количество комнат или введите число от 1 до 20.';
    for(let i=1;i<=6;i+=3) rows.push([i,i+1,i+2].map(n=>button(String(n),'room.'+n)));
    rows.push([button(s.values.district?'Изменить район · '+s.values.district:'Выбрать район','roomdistrict')]);
    if(s.forwardSetup) rows.push([button('Пропустить комнатность','skiprooms')]);
  } else if(opts[s.stage]) {
    text='Выберите вариант · '+labels[s.stage];
    if(s.stage==='district'&&s.mode==='forward'&&s.forwardSetup) {
      const i=districts.findIndex((d,j)=>norm(s.values.raw||'').includes(norm(short[j])));
      if(i>=0) text='Выберите район. В тексте найден · '+districts[i];
    }
    const list=opts[s.stage];
    for(let i=0;i<list.length;i+=2) rows.push(list.slice(i,i+2).map((v,j)=>button(v,String(i+j))));
  } else if(s.stage==='contact') {
    if(options.phone&&!s.manualContact) {
      text='Контакт для связи. Использовать ваш номер '+options.phone+'?';
      rows=[[button('Использовать мой номер','usephone')],[button('Другой номер','otherphone')]];
    } else {
      text=s.manualContact?'Введите другой номер или поделитесь своим через кнопку.':
        'Поделитесь своим номером Telegram или введите контакт вручную.';
      return {text:error+text+'\nДля отмены отправьте /menu.',reply_markup:{
        keyboard:[[{text:'Поделиться своим номером',request_contact:true}],[{text:'Главное меню'}]],
        one_time_keyboard:true,resize_keyboard:true
      }};
    }
  } else if(s.stage==='photos'||s.stage==='forward') {
    text=s.stage==='photos'?'Отправьте до 10 фото. Получено · '+s.photos.length:'Перешлите текст и фотографии объявления.';
    rows=[[button('Предпросмотр','preview')]];
  } else if(s.stage==='review') {
    text='Предпросмотр объявления. Так оно будет выглядеть в канале.';
    rows=[[button(options.moderation?'Отправить на модерацию':'Опубликовать',options.moderation?'submit':'publish')],
      [button('Редактировать','edit'),button('Показать снова','preview_again')]];
  } else if(s.stage==='editMenu') {
    text='Что хотите изменить?';
    const list=fields(s).filter(k=>k==='photos'||s.values[k]||(s.mode==='forward'&&k==='rooms'));
    for(let i=0;i<list.length;i+=2) rows.push(list.slice(i,i+2).map(k=>button(labels[k],'edit.'+k)));
    rows.push([button('К предпросмотру','review')]);
  } else if(s.stage==='editPhotos') {
    text='Фотографии · '+s.photos.length+' из 10. Отправьте новые фото или удалите лишние.';
    for(let i=0;i<s.photos.length;i+=2) rows.push(s.photos.slice(i,i+2).map((_,j)=>button('Удалить №'+(i+j+1),'photo.'+(i+j))));
    rows.push([button('Готово','review')]);
  } else if(s.stage==='sent') {
    text=s.delivery==='published'?'Объявление опубликовано.':
      s.delivery==='uncertain'?'Не удалось подтвердить публикацию. Проверьте канал перед повтором.':
      s.delivery==='publishing'?'Публикация обрабатывается.':'Объявление отправлено на модерацию.';
    rows=[[button('Главное меню','menu')]];
  } else text='Введите значение · '+(prompts[s.stage]||labels[s.stage]||'');
  if(!['menu','sent'].includes(s.stage)) rows.push([button('Главное меню','menu')]);
  return {text:error+text,reply_markup:{inline_keyboard:rows}};
}
export function handle(s,input,options={}) {
  s=s||fresh();
  const menu=()=>change(s,'menu',{resume:s.stage==='menu'?s.resume:
    s.stage!=='sent'?{...s,resume:undefined}:undefined});
  if(input.type==='start'||input.type==='menu') return {state:menu()};
  if(input.type==='callback') {
    const [prefix,rev,action]=String(input.data).split(':');
    if(prefix!=='aga'||rev!==s.rev) return {state:s,stale:true};
    if(action==='menu') return {state:menu()};
    if(action==='resume'&&s.stage==='menu'&&s.resume) return {state:{...s.resume,rev:token()}};
    if(action==='create') return {state:change(fresh(),'deal')};
    if(action==='forward') return {state:change(fresh(),'forward',{mode:'forward'})};
    if(action==='preview'&&['photos','forward'].includes(s.stage)) {
      if(s.stage==='forward'&&!s.values.raw&&!s.photos.length) return {state:s,error:'Сначала отправьте объявление.\n'};
      if(s.stage==='forward'&&!s.values.district)
        return {state:change(s,'district',{forwardSetup:true,editing:false,
          values:{...s.values,raw:s.values.raw||'Объявление с фото'}})};
      return {state:change(s,'review',{values:s.stage==='forward'?{...s.values,raw:s.values.raw||'Объявление с фото'}:s.values})};
    }
    if(action==='roomdistrict'&&s.stage==='rooms')
      return {state:change(s,'district',{returnToRooms:true})};
    if(action==='skiprooms'&&s.stage==='rooms'&&s.forwardSetup)
      return {state:change(s,'review',{forwardSetup:false,editing:false})};
    if(/^room\.(?:[1-9]|1\d|20)$/.test(action)&&s.stage==='rooms')
      return accept(s,action.slice(5));
    if(action==='preview_again'&&s.stage==='review') return {state:change(s,'review')};
    if(action==='edit'&&s.stage==='review') return {state:change(s,'editMenu')};
    if(action==='review'&&['editMenu','editPhotos'].includes(s.stage)) return {state:change(s,'review',{editing:false})};
    if(action.startsWith('edit.')&&s.stage==='editMenu') {
      const field=action.slice(5);
      if(!fields(s).includes(field)) return {state:s,stale:true};
      return {state:change(s,field==='photos'?'editPhotos':field,{editing:true,manualContact:false})};
    }
    if(action.startsWith('photo.')&&s.stage==='editPhotos') {
      const i=Number(action.slice(6));
      if(!Number.isInteger(i)||i<0||i>=s.photos.length) return {state:s,stale:true};
      return {state:change(s,'editPhotos',{photos:s.photos.filter((_,j)=>j!==i)})};
    }
    if(action==='usephone'&&s.stage==='contact'&&normalizePhone(options.phone)) return accept(s,normalizePhone(options.phone));
    if(action==='otherphone'&&s.stage==='contact') return {state:change(s,'contact',{manualContact:true})};
    if(['submit','publish'].includes(action)&&s.stage==='review')
      return {state:change(s,'sent',{delivery:action==='publish'?'publishing':'pending'}),intent:action,submission:s};
    const value=opts[s.stage]?.[Number(action)];
    if(value!==undefined&&/^\d+$/.test(action)) return accept(s,value);
    return {state:s,stale:true};
  }
  if(input.type==='photo'&&['photos','forward','editPhotos'].includes(s.stage)) {
    if(s.photos.length>=10) return {state:s,error:'Можно добавить до 10 фото.\n'};
    return {state:{...s,photos:[...s.photos,input.fileId],values:{...s.values,
      ...(s.stage==='forward'&&input.caption?{raw:[s.values.raw,input.caption].filter(Boolean).join('\n').slice(0,3500)}:{})}}};
  }
  if(input.type==='contact'&&s.stage==='contact'&&normalizePhone(input.phone)) return accept(s,normalizePhone(input.phone));
  if(input.type!=='text') return {state:s,error:'Используйте кнопки или введите ответ.\n'};
  let value=String(input.text||'').trim();
  if(s.stage==='forward'&&value) return {state:{...s,values:{raw:[s.values.raw,value].filter(Boolean).join('\n').slice(0,3500)}}};
  if(s.stage==='district') {
    const i=districts.findIndex((d,j)=>norm(d)===norm(value)||norm(short[j])===norm(value));
    if(i>=0) value=districts[i];
  }
  if(!['district','landmark','rooms','area','floor','price','description','contact','raw'].includes(s.stage))
    return {state:s,error:'Выберите кнопку.\n'};
  if(s.stage==='contact') value=normalizePhone(value)||(/^@[A-Za-z0-9_]{5,32}$/.test(value)?value:'');
  if(!value||value.length>(s.stage==='raw'?3500:s.stage==='description'?1200:200)||
    (s.stage==='district'&&!districts.includes(value))||
    (s.stage==='rooms'&&!/^(?:[1-9]|1\d|20)$/.test(value))||
    (['area','price'].includes(s.stage)&&(!/^\d+(?:[.,]\d{1,2})?$/.test(value)||Number(value.replace(',','.'))<=0))||
    (s.stage==='floor'&&!/^\d{1,2}\s*\/\s*\d{1,2}$/.test(value)))
    return {state:s,error:'Проверьте значение.\n'};
  return accept(s,value);
}
