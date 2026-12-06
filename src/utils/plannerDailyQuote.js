import {recommendedQuote,quoteById} from './quoteCatalog.js';
export function dailyQuoteDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(type=>parts.find(p=>p.type===type)?.value).join('-');
}
export function localDailyQuote(day,uid=''){return recommendedQuote(day,uid).text;}
// The heart trains future recommendations, not the card currently on screen.
export function stableDailyQuote(day,uid,favorites=[]){
 const key='ltc:daily-editorial-quote:'+uid;
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null');
  if(saved?.day===day&&quoteById(saved.id))return quoteById(saved.id);
  const chosen=recommendedQuote(day,uid,favorites);
  localStorage.setItem(key,JSON.stringify({day,id:chosen.id}));
  return chosen;
 }catch{return recommendedQuote(day,uid,favorites);}
}
export function validDailyQuote(payload,day){
 return payload?.day===day&&typeof payload.text==='string'&&payload.text.length>=20&&payload.text.length<=180&&!/[\r\n<>{}\x00-\x1f]/.test(payload.text)&&['ai','local'].includes(payload.source)&&typeof payload.pending==='boolean';
}
