// No user content is persisted. Limit maintenance, not the real-time listener.
// A failed pass is cooled down as well; repeated route changes cannot amplify 429s.
const attempts=new Map();
const DAY=24*60*60*1000,FAILURE=15*60*1000;
const key=uid=>'ltc:reminder-reconcile:'+uid;
function last(uid){
 try{return Number(localStorage.getItem(key(uid)))||0;}catch{return 0;}
}
export async function reconcileOnce(uid,work,now=Date.now()){
 if(!uid)return false;
 const previous=attempts.get(uid);
 if(previous?.pending||now<(previous?.until||0)||now-last(uid)<DAY&&last(uid)>0)return false;
 attempts.set(uid,{pending:true});
 try{
  await work();
  attempts.set(uid,{until:now+DAY});
  try{localStorage.setItem(key(uid),String(now));}catch{}
  return true;
 }catch(error){
  attempts.set(uid,{until:now+FAILURE});throw error;
 }
}
