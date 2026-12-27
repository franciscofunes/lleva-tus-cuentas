'use strict';
// Local QA only. No file writes, logs, token acquisition or model calls.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const LTC_ORIGIN='https://llevatuscuentas.vercel.app';
const NUBY_ENDPOINT='https://holalita.vercel.app/api/ltc/nuby-reflection';
const PROGRESS_ENDPOINT='https://holalita.vercel.app/api/ltc/habit-progress';
const FIXTURE='.qa-auth/nuby-live-fixture.json';
const MAX_CALLS=3;
const PROMPTS=Object.freeze([
 'Estoy practicando una rutina ficticia de lectura. ¿Qué pregunta me ayudaría a reflexionar?',
 'En este ejemplo imaginario, leí dos páginas. ¿Qué aprendí del pequeño paso?',
 'En este ejercicio ficticio, quiero reflexionar sobre mi constancia sin pedir premios.'
]);
const sha=/^[a-f0-9]{40}$/;
const hash=/^[a-f0-9]{64}$/;
const check=(condition,message)=>{if(!condition)throw Error(message);};
const exactKeys=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const digest=value=>createHash('sha256').update(value,'utf8').digest('hex');

function validateFixture(value){
 check(exactKeys(value,['ownerSha256','habitTitle','xp','completed','historyCount','ltcSha','litaSha']),'Invalid synthetic Nuby fixture schema.');
 check(typeof value.ownerSha256==='string'&&hash.test(value.ownerSha256),'Expected local QA owner SHA-256.');
 check(typeof value.habitTitle==='string'&&/^LTC QA Nuby [\p{L}\p{N} ._-]{3,64}$/u.test(value.habitTitle),'Use a dedicated synthetic habit marker.');
 check(integer(value.xp)&&value.xp>0&&integer(value.completed)&&value.completed>0,'Seed positive verified synthetic progress through the existing challenge flow.');
 check(integer(value.historyCount)&&value.historyCount>0&&value.historyCount<=20,'Specify visible recent reward count (1–20).');
 check(typeof value.ltcSha==='string'&&sha.test(value.ltcSha)&&typeof value.litaSha==='string'&&sha.test(value.litaSha),'Record both exact verified production commit SHAs.');
 return Object.freeze({...value});
}

function readFixture(file=FIXTURE){
 let value;
 try{value=JSON.parse(fs.readFileSync(file,'utf8'));}catch{throw Error('Missing or invalid local Nuby QA fixture. See docs/nuby-authenticated-qa.md.');}
 return validateFixture(value);
}

function requireLiveGate(env,baseURL){
 check(env.LTC_QA_NUBY_LIVE==='yes'&&env.LTC_QA_ALLOW_PRODUCTION==='yes'&&env.LTC_QA_NUBY_RELEASE_VERIFIED==='yes','Live QA requires explicit production, release verification and real-model opt-ins.');
 check(baseURL===LTC_ORIGIN&&env.LTC_QA_BASE_URL===LTC_ORIGIN,'Live Nuby QA is restricted to the exact LTC production alias.');
 check(!env.CI||env.CI==='false','Live Nuby QA is local only; never run in CI.');
 check(env.LTC_QA_AUTH_STATE==='.qa-auth/nuby-storage-state.json','Use the dedicated local Nuby QA auth state, not the generic session.');
}

function ownerAuthorized(authorization,expectedHash){
 try{
  if(typeof authorization!=='string'||!authorization.startsWith('Bearer ')||!hash.test(expectedHash))return false;
  const segments=authorization.slice(7).split('.');
  if(segments.length!==3||segments.some(s=>!s||!/^[-_a-zA-Z0-9]+$/.test(s)))return false;
  const payload=JSON.parse(Buffer.from(segments[1],'base64url').toString('utf8'));
  // Local fail-closed subject matching, not signature verification. Lita must
  // still cryptographically verify the real Firebase token.
  return typeof payload.sub==='string'&&payload.sub.length>0&&digest(payload.sub)===expectedHash;
 }catch{return false;}
}

function validateRequest({url,method,authorization,body},fixture,expected){
 check(url===NUBY_ENDPOINT&&method==='POST','Unexpected reflection endpoint or method.');
 check(ownerAuthorized(authorization,fixture.ownerSha256),'Outgoing Firebase subject does not match the isolated QA account.');
 check(expected&&exactKeys(body,['consent','shareProgress','topic','messages']),'Unexpected or unsolicited reflection payload.');
 check(body.consent===true&&body.shareProgress===expected.shareProgress&&body.topic==='goals','Unexpected consent, sharing or topic.');
 check(Array.isArray(body.messages)&&body.messages.length===expected.messages.length&&body.messages.length<=7,'Unexpected conversation history.');
 check(Buffer.byteLength(JSON.stringify(body),'utf8')<=10000,'Reflection payload exceeds budget.');
 let total=0;
 for(let i=0;i<body.messages.length;i++){
  const actual=body.messages[i],want=expected.messages[i];
  check(exactKeys(actual,['role','content'])&&actual.role===want.role&&typeof actual.content==='string'&&actual.content===want.content&&actual.content.length<=1200,'Only the scripted synthetic dialogue and its previous reply are allowed.');
  total+=actual.content.length;
 }
 check(total<=6000,'Reflection history exceeds budget.');
}

function validateProgressRequest({url,method,authorization,body},fixture){
 check(url===PROGRESS_ENDPOINT&&method==='POST','Unexpected progress endpoint or method.');
 check(ownerAuthorized(authorization,fixture.ownerSha256),'Progress read does not match the isolated QA account.');
 check(exactKeys(body,['includeHistory'])&&typeof body.includeHistory==='boolean','Only the existing read-only progress request is allowed.');
}

function validateReply(status,cacheControl,body,shareProgress,fixture){
 check(status===200,'Live model did not return HTTP 200; no retry or substitute.');
 check(typeof cacheControl==='string'&&/\bno-store\b/i.test(cacheControl),'Reflection response must be no-store.');
 check(exactKeys(body,['source','mood','bubbles','context'])&&body.source==='ai'&&['calm','curious','warm','thoughtful'].includes(body.mood),'Invalid genuine AI reply envelope.');
 check(Array.isArray(body.bubbles)&&body.bubbles.length>=1&&body.bubbles.length<=3&&body.bubbles.every(b=>typeof b==='string'&&b.trim()&&b.length<=360),'Invalid AI bubbles.');
 if(shareProgress){
  check(exactKeys(body.context,['status','progress'])&&body.context.status==='verified'&&exactKeys(body.context.progress,['xp','completed']),'Expected verified owner context, not unavailable or fabricated progress.');
  check(body.context.progress.xp===fixture.xp&&body.context.progress.completed===fixture.completed,'Verified owner counters differ from the synthetic baseline.');
 }else check(exactKeys(body.context,['status'])&&body.context.status==='not_shared','Unexpected shared context when opt-out is selected.');
 return body.bubbles.map(b=>b.trim());
}

module.exports={LTC_ORIGIN,NUBY_ENDPOINT,PROGRESS_ENDPOINT,FIXTURE,MAX_CALLS,PROMPTS,digest,validateFixture,readFixture,requireLiveGate,ownerAuthorized,validateRequest,validateProgressRequest,validateReply};
