'use strict';
const {ownerAuthorized,digest}=require('./nuby-live.cjs');
const {HABIT}=require('./nuby-ci-guard.cjs');
const ENDPOINT='https://holalita.vercel.app/api/ltc/habit-challenges';
const ANSWER='En este ejercicio ficticio practiqué lectura comprensiva: identifiqué la idea principal, la resumí con mis palabras y comparé el resumen con el texto.';
const REPLAY_ANSWER='Respuesta sintética de reintento: no debe reemplazar la respuesta guardada.';
const MODES=['auto','quiz','reflection','action'];
const id=/^[a-zA-Z0-9_-]{1,128}$/;
const date=/^\d{4}-\d{2}-\d{2}$/;
const check=(x,m)=>{if(!x)throw Error(m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
function today(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const p=Object.fromEntries(parts.map(({type,value})=>[type,value]));return p.year+'-'+p.month+'-'+p.day;
}
function award(a){return !!a&&a.base===10&&integer(a.bonus)&&a.bonus<=10&&a.xp===a.base+a.bonus;}
function sameAward(a,b){return award(a)&&award(b)&&['xp','base','bonus'].every(k=>a[k]===b[k]);}
function baselineState(value){
 check(value&&value.progress&&['xp','completed','weekly'].every(k=>integer(value.progress[k]))&&Array.isArray(value.awards)&&value.awards.length>=1&&value.awards.length<=20,'Invalid verified baseline.');
 const habitId=value.awards[0]?.habitId;
 check(id.test(habitId||'')&&value.awards.every(a=>a.habitId===habitId&&date.test(a.day)&&['daily','weekly'].includes(a.frequency)&&award(a)),'History must belong only to a single synthetic habit.');
 check(new Set(value.awards.map(a=>a.day)).size===value.awards.length,'Duplicate receipt in verified baseline.');
 return habitId;
}
function selectScenario(value,day,mode){
 let habitId;
 try { habitId=baselineState(value); } catch { throw Error('CHALLENGE_BASELINE_INVALID'); }
 check(date.test(day),'CHALLENGE_BASELINE_INVALID');
 check(value.awards.every(a=>a.day<=day),'CHALLENGE_FUTURE_RECEIPT');
 const receipt=value.awards.find(a=>a.day===day);
 check(mode==='challenge_fresh'||mode==='challenge_replay','Unexpected challenge mode.');
 if(mode==='challenge_fresh')check(!receipt,'CHALLENGE_ALREADY_REWARDED');
 else {
  check(receipt,'CHALLENGE_REPLAY_RECEIPT_MISSING');
  check(receipt.frequency==='daily','CHALLENGE_REPLAY_NOT_DAILY');
 }
 return {habitId,day,receipt};
}
function validateChallengeRequest({url,method,authorization,body},fixture,scenario,expected){
 check(url===ENDPOINT&&method==='POST'&&ownerAuthorized(authorization,fixture.ownerSha256),'Unexpected challenge endpoint or owner.');
 const keys=['action','useHistory','gamify','habitId','title','day','mode','frequency','consent',...(expected?.action==='evaluate'?['answer']:[])];
 check(expected&&body&&Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k)),'Unexpected challenge payload.');
 check(body.action===expected.action&&body.consent===true&&body.gamify===true&&body.useHistory===true&&body.habitId===scenario.habitId&&body.title===HABIT&&body.day===scenario.day&&body.frequency==='daily'&&MODES.includes(body.mode),'Unexpected challenge identity or consent.');
 check(!expected.mode||body.mode===expected.mode,'Unexpected challenge mode.');
 if(expected.action==='evaluate')check(body.answer===expected.answer&&typeof body.answer==='string','Only scripted synthetic answer allowed.');
}
function challengeReply(status,headers,result,scenario){
 const c=result?.challenge;
 check(status===200&&/\bno-store\b/i.test(headers['cache-control']||'')&&c&&c.habitId===scenario.habitId&&c.title===HABIT&&c.day===scenario.day&&c.period===scenario.day&&c.frequency==='daily'&&MODES.includes(c.mode)&&typeof c.question==='string'&&c.question.trim(),'Invalid challenge response.');
 return {...c,evaluation:result.evaluation};
}
// Only a server-returned, versioned rubric consistent with the receipt is graded.
// Zero bonus can be a genuine all-zero rubric; participation alone is not one.
function assessmentKey(c){
 const e=c?.evaluation;
 if(!award(c?.award)||e?.version!==1)return 'unknown';
 if(e.status==='ungraded'&&c.award.bonus===0)return 'ungraded';
 const r=e.rubric,keys=['relevance','clarity','application'];
 if(e.status!=='graded'||!r||!keys.every(k=>integer(r[k])&&r[k]<=2)||Math.floor((4*r.relevance+3*r.clarity+3*r.application)/2)!==c.award.bonus)return 'unknown';
 return 'graded:'+keys.map(k=>r[k]).join(':');
}
function requireGradedQuiz(completed,reopened,replay,receipt){
 if(completed.mode!=='quiz')throw Error('CHALLENGE_QUIZ_MODE_REQUIRED');
 const key=assessmentKey(completed);
 if(key==='ungraded')throw Error('CHALLENGE_EVALUATION_UNGRADED');
 if(key==='unknown')throw Error('CHALLENGE_EVALUATION_UNKNOWN');
 if(![reopened,replay,{award:receipt,evaluation:receipt?.evaluation}].every(c=>assessmentKey(c)===key))throw Error('CHALLENGE_EVALUATION_MISMATCH');
}
function requireSaved(c,expectedAnswer){
 check(typeof c.answer==='string'&&c.answer.trim()&&typeof c.feedback==='string'&&c.feedback.trim()&&award(c.award),'Saved completion and valid award required.');
 if(expectedAnswer!==undefined)check(c.answer===expectedAnswer,'Saved answer mismatch.');
 return c;
}
function sameSaved(a,b){
 requireSaved(a);requireSaved(b);
 check(['habitId','title','day','period','frequency','mode','question','answer','feedback'].every(k=>a[k]===b[k])&&sameAward(a.award,b.award)&&b.newlyAwarded!==true,'Replay changed saved completion or awarded again.');
}
const canonical=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(canonical):Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))):v;
const row=a=>JSON.stringify(canonical(a));
function verifyTransition(before,after,scenario,newAward){
 check(baselineState(before)===baselineState(after)&&baselineState(after)===scenario.habitId,'History owner habit changed.');
 const delta=newAward?newAward.xp:0;
 check(!newAward||award(newAward),'Invalid new award.');
 check(after.progress.xp===before.progress.xp+delta&&after.progress.completed===before.progress.completed+(newAward?1:0)&&after.progress.weekly===before.progress.weekly,'Unexpected progress delta.');
 const next=[...after.awards].sort((a,b)=>b.day.localeCompare(a.day));
 const old=[...before.awards].sort((a,b)=>b.day.localeCompare(a.day));
 if(newAward){
  check(next[0].day===scenario.day&&next[0].frequency==='daily'&&sameAward(next[0],newAward),'Fresh receipt missing or invalid.');
  check(next.length===Math.min(20,old.length+1)&&next.slice(1).every((a,i)=>row(a)===row(old[i])),'Existing recent receipts changed.');
 }else check(next.length===old.length&&next.every((a,i)=>row(a)===row(old[i])),'Recent receipts changed on replay.');
}
function entryUrl(login,fixture,scenario){
 check(login&&id.test(login.localId||'')&&digest(login.localId)===fixture.ownerSha256&&ownerAuthorized('Bearer '+login.idToken,fixture.ownerSha256)&&id.test(scenario.habitId)&&date.test(scenario.day),'Invalid isolated owner entry read.');
 return 'https://firestore.googleapis.com/v1/projects/lleva-tus-cuentas/databases/(default)/documents/users/'+encodeURIComponent(login.localId)+'/plannerHabitChallenges/'+encodeURIComponent(scenario.habitId)+'/entries/daily-'+scenario.day;
}
module.exports={ENDPOINT,ANSWER,REPLAY_ANSWER,today,award,sameAward,selectScenario,validateChallengeRequest,challengeReply,requireSaved,sameSaved,verifyTransition,entryUrl,assessmentKey,requireGradedQuiz};
