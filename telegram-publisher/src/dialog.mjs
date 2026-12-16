import { randomBytes } from 'node:crypto';

export const districts = ['Алмазарский','Бектемирский','Мирабадский','Мирзо-Улугбекский','Сергелийский','Учтепинский','Чиланзарский','Шайхантахурский','Юнусабадский','Яккасарайский','Яшнабадский','Янгихаётский'];
const short = ['Алмазар','Бектемир','Мирабад','Мирзо-Улугбек','Сергели','Учтепа','Чиланзар','Шайхантахур','Юнусабад','Яккасарай','Яшнабад','Янгихаёт'];
const norm = s => s.toLowerCase().replace(/ё/g,'е').replace(/район|[\s-]/g,'');
const token = () => randomBytes(4).toString('hex');
export const fresh = () => ({stage:'menu', rev:token(), values:{}, photos:[]});
const change = (s, stage, extra={}) => ({...s,...extra,stage,rev:token()});
const opts = {deal:['Продажа','Аренда'],kind:['Квартира','Частный дом','Участок','Офис'],district:districts};
const labels = {deal:'Тип сделки',kind:'Тип недвижимости',district:'Район Ташкента',landmark:'Ориентир или адрес',rooms:'Количество комнат',area:'Площадь',floor:'Этаж и этажность (например, 3/9)',price:'Цена в USD',description:'Описание',contact:'Контакт для связи',photos:'Фотографии'};
function nextStage(s) {
  return ({deal:'kind',kind:'district',district:'landmark',landmark:s.values.kind==='Участок'?'area':'rooms',rooms:'area',area:s.values.kind==='Квартира'?'floor':'price',floor:'price',price:'description',description:'contact',contact:'photos'})[s.stage];
}
export function preview(s) {
  if(s.mode==='forward') return s.values.raw || 'Объявление с фото';
  return Object.entries(s.values).filter(([k])=>labels[k]).map(([k,v])=>`${labels[k]} · ${v}`).join('\n');
}
export function view(s, error='') {
  const button=(text,action)=>({text,callback_data:`aga:${s.rev}:${action}`});
  let rows=[], text=labels[s.stage] || '';
  if(s.stage==='menu') {
    text='Как хотите подать объявление?';
    rows=[[button('Создать объявление','create')],[button('Переслать готовое','forward')]];
    if(s.resume) rows.unshift([button('Продолжить черновик','resume')]);
  } else if(opts[s.stage]) {
    text=`Выберите вариант · ${labels[s.stage]}`;
    const list=opts[s.stage];
    for(let i=0;i<list.length;i+=2) rows.push(list.slice(i,i+2).map((v,j)=>button(v,String(i+j))));
  } else if(s.stage==='photos'||s.stage==='forward') {
    text=s.stage==='photos'?`Отправьте до 10 фото. Получено · ${s.photos.length}`:'Перешлите текст и фотографии объявления.';
    rows=[[button('Предпросмотр','preview')]];
  } else if(s.stage==='review') {
    text=`Предпросмотр объявления\n\n${preview(s)}\nФото · ${s.photos.length}`;
    rows=[[button('Отправить на модерацию','submit')],[button('Заполнить заново','create')]];
  } else if(s.stage==='sent') {
    text='Объявление отправлено на модерацию.';
    rows=[[button('Главное меню','menu')]];
  } else text=`Введите значение · ${labels[s.stage]}`;
  if(!['menu','sent'].includes(s.stage)) rows.push([button('Главное меню','menu')]);
  return {text:error+text,reply_markup:{inline_keyboard:rows}};
}
export function handle(s, input) {
  s=s||fresh();
  const menu = () => change(s,'menu',{resume:s.stage==='menu'?s.resume:!['sent'].includes(s.stage)?{...s,resume:undefined}:undefined});
  if(input.type==='start') return {state:menu()};
  if(input.type==='callback') {
    const [prefix,rev,action]=String(input.data).split(':');
    if(prefix!=='aga'||rev!==s.rev) return {state:s,stale:true};
    if(action==='menu') return {state:menu()};
    if(action==='resume'&&s.stage==='menu'&&s.resume) return {state:{...s.resume,rev:token()}};
    if(action==='create') return {state:change(fresh(),'deal')};
    if(action==='forward') return {state:change(fresh(),'forward',{mode:'forward'})};
    if(action==='preview' && ['photos','forward'].includes(s.stage)) {
      if(s.stage==='forward'&&!s.values.raw&&!s.photos.length) return {state:s,error:'Сначала отправьте объявление.\n'};
      const values=s.stage==='forward'?{...s.values,raw:s.values.raw||'Объявление с фото'}:s.values;
      return {state:change(s,'review',{values})};
    }
    if(action==='submit'&&s.stage==='review') return {state:change(s,'sent'),submit:true,submission:s};
    const value=opts[s.stage]?.[Number(action)];
    if(value!==undefined && /^\d+$/.test(action)) {
      const updated={...s,values:{...s.values,[s.stage]:value}};
      return {state:change(updated,nextStage(updated))};
    }
    return {state:s,stale:true};
  }
  if(input.type==='photo' && ['photos','forward'].includes(s.stage)) {
    if(s.photos.length>=10) return {state:s,error:'Можно добавить до 10 фото.\n'};
    return {state:{...s,photos:[...s.photos,input.fileId],values:{...s.values,...(s.stage==='forward'&&input.caption?{raw:[s.values.raw,input.caption].filter(Boolean).join('\n')}: {})}}};
  }
  if(input.type!=='text') return {state:s,error:'Используйте кнопки или введите ответ.\n'};
  let value=String(input.text||'').trim();
  if(s.stage==='forward'&&value) return {state:{...s,values:{raw:[s.values.raw,value].filter(Boolean).join('\n').slice(0,3500)}}};
  if(s.stage==='district') {
    const i=districts.findIndex((d,j)=>norm(d)===norm(value)||norm(short[j])===norm(value));
    if(i>=0) value=districts[i];
  }
  if(!['district','landmark','rooms','area','floor','price','description','contact'].includes(s.stage)) return {state:s,error:'Выберите кнопку.\n'};
  if(!value||value.length>(s.stage==='description'?1200:200)||
    (s.stage==='district'&&!districts.includes(value))||
    (s.stage==='rooms'&&!/^(?:[1-9]|1\d|20)$/.test(value))||
    (['area','price'].includes(s.stage)&&(!/^\d+(?:[.,]\d{1,2})?$/.test(value)||Number(value.replace(',','.'))<=0))||
    (s.stage==='floor'&&!/^\d{1,2}\s*\/\s*\d{1,2}$/.test(value))) return {state:s,error:'Проверьте значение.\n'};
  const updated={...s,values:{...s.values,[s.stage]:value}};
  return {state:change(updated,nextStage(updated))};
}
