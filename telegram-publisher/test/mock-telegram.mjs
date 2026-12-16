// Test-only in-memory Telegram API. No external requests are made.
let seq=1;
const queue=[{update_id:seq++,message:{chat:{id:42,type:'private'},text:'/start'}}];
globalThis.fetch=async (url,options)=>{
  const method=String(url).split('/').at(-1);
  const body=JSON.parse(options.body);
  let result=true;
  if(method==='getMe') result={username:'AGA_Estate_Publisher_01_bot'};
  else if(method==='getWebhookInfo') result={url:''};
  else if(method==='getUpdates') {
    if(!queue.length) await new Promise(r=>setTimeout(r,30));
    result=queue.splice(0);
  } else if(method==='answerCallbackQuery') {
    console.log('MOCK_ACK');
  } else if(method==='sendMessage') {
    const buttons=body.reply_markup?.inline_keyboard?.flat()||[];
    if(buttons.length) {
      let choice;
      if(body.text.includes('Как хотите')) choice=buttons.find(b=>b.text==='Создать объявление');
      else if(body.text.includes('Тип сделки')) choice=buttons.find(b=>b.text==='Продажа');
      else if(body.text.includes('Тип недвижимости')) choice=buttons.find(b=>b.text==='Квартира');
      else if(body.text.includes('Район Ташкента')) {
        console.log('MOCK_DISTRICTS:'+buttons.filter(b=>b.text!=='Главное меню').length);
        choice=buttons.find(b=>b.text==='Юнусабадский');
      } else if(body.text.includes('Ориентир')) console.log('MOCK_NEXT_STEP');
      if(choice) queue.push({update_id:seq++,callback_query:{
        id:String(seq),data:choice.callback_data,from:{id:42},
        message:{chat:{id:42,type:'private'},message_id:seq}
      }});
    }
  } else throw new Error('Unexpected mock method: '+method);
  return new Response(JSON.stringify({ok:true,result}),{status:200});
};
