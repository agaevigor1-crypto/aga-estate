let seq=1;
const queue=[{update_id:seq++,message:{chat:{id:42,type:'private'},text:'/start catalog_districts'}}];
const click=b=>queue.push({update_id:seq++,callback_query:{id:String(seq),data:b.callback_data,
  from:{id:42},message:{chat:{id:42,type:'private'},message_id:seq}}});
globalThis.fetch=async (url,options)=>{
  const method=String(url).split('/').at(-1),body=JSON.parse(options.body);
  let result=true;
  if(method==='getMe') result={username:'AGA_Estate_Publisher_01_bot'};
  else if(method==='getWebhookInfo') result={url:''};
  else if(method==='getUpdates') {
    if(!queue.length) await new Promise(r=>setTimeout(r,30));
    result=queue.splice(0);
  } else if(method==='answerCallbackQuery') {}
  else if(method==='sendMessage'||method==='editMessageText') {
    const b=body.reply_markup?.inline_keyboard?.flat()||[];
    const choose=t=>click(b.find(x=>x.text===t));
    if(body.text.includes('Выберите район')) {console.log('CAT_DISTRICTS');choose('Мирзо-Улугбекский');}
    else if(body.text.includes('Выберите тип сделки')) {console.log('CAT_RENT');choose('Аренда');}
    else if(body.text.includes('Отметьте одну или несколько комнатностей')) {console.log('CAT_ROOMS');choose('Любая комнатность');}
    else if(body.text.includes('Площадь · необязательно')) {console.log('CAT_AREA');choose('Любая площадь');}
    else if(body.text.includes('Цена в USD · необязательно')) {console.log('CAT_PRICE');choose('Без ограничения цены');}
    else if(body.text.includes('Объявления ·')) {
      if(b.some(x=>x.url?.startsWith('https://t.me/orient_luxury_uz/'))) console.log('CAT_LINKS');
    }
  } else throw Error('Unexpected method '+method);
  return new Response(JSON.stringify({ok:true,result}),{status:200});
};
