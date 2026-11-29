const BOT_TOKEN=process.env.BOT_TOKEN, RELAY_KEY=process.env.RELAY_KEY||'';
const TG=`https://api.telegram.org/bot${BOT_TOKEN}`;
const MENU={keyboard:[[{text:'ورود به سایت'},{text:'وضعیت من'}],[{text:'راهنما'}]],resize_keyboard:true,is_persistent:true};
async function tg(method,body){const r=await fetch(`${TG}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});return r.json();}
async function send(it){return tg('sendMessage',{chat_id:it.chat_id,text:String(it.text),parse_mode:'HTML',disable_web_page_preview:true,reply_markup:Array.isArray(it.inline_keyboard)?{inline_keyboard:it.inline_keyboard}:it.menu===false?undefined:MENU});}
export default async function handler(req,res){
 res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'post_only'});
 if(!RELAY_KEY||req.headers['x-relay-key']!==RELAY_KEY)return res.status(401).json({ok:false,error:'unauthorized'});
 if(!BOT_TOKEN)return res.status(500).json({ok:false,error:'no_bot_token'});
 const b=req.body||{};
 try{
 if(b.action==='me'){const d=await tg('getMe');return res.status(200).json({ok:!!d.ok,bot:d.result?.username||null});}
 if(b.action==='pull'){
 const offset=Number(b.offset||0);const d=await tg('getUpdates',{offset:offset>0?offset+1:undefined,timeout:0,limit:20,allowed_updates:['message','callback_query']});
 if(!d.ok)return res.status(200).json({ok:false,error:d.description||'getUpdates failed'});
 let maxId=offset;const messages=[];
 for(const u of d.result||[]){maxId=Math.max(maxId,u.update_id);const c=u.callback_query,m=c?.message||u.message,f=c?.from||m?.from;if(!m?.chat)continue;
 messages.push({update_id:u.update_id,chat_id:m.chat.id,chat_type:m.chat.type,telegram_id:String(f?.id||m.chat.id),name:[f?.first_name,f?.last_name].filter(Boolean).join(' ')||'رهجو',username:f?.username||'',text:c?'':(m.text||'').trim(),date:m.date,...(c?{callback_data:c.data||'',callback_id:c.id}: {})});}
 return res.status(200).json({ok:true,offset:maxId,messages});}
 if(b.action==='answer_callback'){const d=await tg('answerCallbackQuery',{callback_query_id:String(b.callback_id||''),text:String(b.text||'').slice(0,190)});return res.status(200).json({ok:!!d.ok});}
 if(b.action==='send'){if(!b.chat_id||!b.text)return res.status(400).json({ok:false,error:'chat_id and text required'});const d=await send(b);return res.status(200).json({ok:!!d.ok,error:d.description||null});}
 if(b.action==='send_many'){const items=Array.isArray(b.items)?b.items.slice(0,20):[],results=[];for(const it of items){if(!it.chat_id||!it.text){results.push({ok:false});continue;}const d=await send(it);results.push({chat_id:it.chat_id,ok:!!d.ok,error:d.description||null});}return res.status(200).json({ok:results.every(x=>x.ok),sent:results.filter(x=>x.ok).length,results});}
 if(b.action==='fetch'){const url=String(b.url||'');if(!/^https?:\/\//i.test(url))return res.status(400).json({ok:false,error:'bad_url'});const t0=Date.now();const r=await fetch(url,{redirect:'follow',headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36','Accept':'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, text/html;q=0.8, */*;q=0.7','Accept-Language':'en-US,en;q=0.9'}});let text=await r.text();const truncated=text.length>900000;if(truncated)text=text.slice(0,900000);return res.status(200).json({ok:r.ok,status:r.status,ms:Date.now()-t0,truncated,body:text});}
 return res.status(400).json({ok:false,error:'unknown_action'});
 }catch(e){console.error('[relay] request failed');return res.status(500).json({ok:false,error:'relay_failed'});}
}
