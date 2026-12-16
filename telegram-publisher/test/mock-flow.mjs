// In-memory Telegram API for full publication flows.
let seq=1;
const queue=[];
const user={id:42,first_name:'Test'};
const admin={id:123,first_name:'Admin'};
const privateChat=id=>({id,type:'private'});
function message(text,from=user,extra={}) {
  queue.push({update_id:seq++,message:{chat:privateChat(from.id),from,text,...extra}});
}
function click(button,from=user) {
  queue.push({update_id:seq++,callback_query:{id:String(seq),from,data:button.callback_data,
    message:{chat:privateChat(from.id),message_id:seq}}});
}
message('/start submit');
if(process.env.MOCK_MODE==='moderated') message('/moderation on',admin);
let previews=[],reviewed=false,phoneRequested=false;
globalThis.fetch=async (url,options)=>{
  const method=String(url).split('/').at(-1), body=JSON.parse(options.body);
  let result=true;
  if(method==='getMe') result={username:'AGA_Estate_Publisher_01_bot'};
  else if(method==='getWebhookInfo') result={url:''};
  else if(method==='getUpdates') {
    if(!queue.length) await new Promise(r=>setTimeout(r,25));
    result=queue.splice(0);
  } else if(method==='answerCallbackQuery') {}
  else if(method==='sendPhoto'||method==='sendMediaGroup') {
    const caption=body.caption||body.media?.[0]?.caption;
    if(String(body.chat_id)==='42') {
      previews.push(caption);
      console.log('MOCK_PREVIEW_PHOTOS');
    }
    if(body.chat_id==='@testchannel') {
      console.log('MOCK_PUBLISHED');
      if(caption===previews.at(-1)) console.log('MOCK_MATCHED_PREVIEW');
      if(process.env.MOCK_MODE==='moderated') message('/moderation off',admin);
    }
  } else if(method==='sendMessage') {
    const buttons=body.reply_markup?.inline_keyboard?.flat()||[];
    const find=t=>buttons.find(b=>b.text===t);
    const text=body.text;
    if(String(body.chat_id)==='42') {
      if(text.includes('Как хотите')) click(find('Создать объявление'));
      else if(text.includes('Тип сделки')) click(find('Продажа'));
      else if(text.includes('Тип недвижимости')) click(find('Квартира'));
      else if(text.includes('Район')) click(find('Юнусабадский'));
      else if(text.includes('Ориентир или адрес')) message('Метро');
      else if(text.includes('количество комнат')) click(find('2'));
      else if(text.includes('Площадь')) message('50');
      else if(text.includes('Этаж и этажность')) message('3/9');
      else if(text.includes('Цена в USD')) message('50000');
      else if(text.includes('Описание')) message('Ремонт');
      else if(body.reply_markup?.keyboard&&!phoneRequested) {
        phoneRequested=true;
        console.log('MOCK_CONTACT_REQUEST');
        message(undefined,user,{contact:{user_id:42,phone_number:'+998901234567'}});
      } else if(text.includes('Отправьте до 10 фото')) {
        if(!body.reply_markup?.inline_keyboard) throw Error('Missing photo controls');
        if(!globalThis.photosQueued) {
          globalThis.photosQueued=true;
          message(undefined,user,{photo:[{file_id:'photo1'}]});
          message(undefined,user,{photo:[{file_id:'photo2'}]});
          click(find('Предпросмотр'));
        }
      } else if(text.includes('Предпросмотр объявления')) {
        if(!reviewed) { reviewed=true; click(find('Редактировать')); }
        else click(find(process.env.MOCK_MODE==='moderated'?'Отправить на модерацию':'Опубликовать'));
      } else if(text.includes('Что хотите изменить')) click(find('Контакт'));
      else if(text.includes('Использовать ваш номер')) {
        console.log('MOCK_DEFAULT_PHONE');
        click(find('Другой номер'));
      } else if(text.includes('Введите другой номер')) message('+998931112233');
    } else if(String(body.chat_id)==='123') {
      if(text.startsWith('Модерация включена')) console.log('MOCK_MODERATION_ON');
      if(text.startsWith('Модерация отключена')) console.log('MOCK_MODERATION_OFF');
      if(text.startsWith('Заявка ')&&buttons.length) {
        console.log('MOCK_REVIEW');
        click(buttons.find(b=>b.text==='Одобрить'),admin);
      }
    }
  } else throw Error('Unexpected method '+method);
  return new Response(JSON.stringify({ok:true,result}),{status:200});
};
