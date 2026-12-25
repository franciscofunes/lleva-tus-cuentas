const prefix='ltc:habit-draft:';
const ttl=30*60*1000;
const key=(uid,id,day,c)=>prefix+JSON.stringify([uid,id,c.frequency,c.period||day]);
export function readChallengeDraft(uid,id,day,c){
 try{
  const k=key(uid,id,day,c),raw=sessionStorage.getItem(k);
  if(!raw)return '';
  const d=JSON.parse(raw);
  if(d.question!==c.question||!Number.isFinite(d.expires)||d.expires<=Date.now()||typeof d.answer!=='string'||d.answer.length>2000){sessionStorage.removeItem(k);return '';}
  return d.answer;
 }catch{return '';}
}
export function writeChallengeDraft(uid,id,day,c,answer){
 try{
  const k=key(uid,id,day,c);
  if(!answer.trim()){sessionStorage.removeItem(k);return;}
  sessionStorage.setItem(k,JSON.stringify({question:c.question,answer:answer.slice(0,2000),expires:Date.now()+ttl}));
 }catch{/* Storage unavailable: keep the in-memory answer. */}
}
