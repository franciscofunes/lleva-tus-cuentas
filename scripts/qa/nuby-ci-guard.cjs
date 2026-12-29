'use strict';
// Separate manually dispatched production runner. No secrets or responses logged.
const {digest,ownerAuthorized,validateFixture}=require('./nuby-live.cjs');
const LOGIN_HOST='https://identitytoolkit.googleapis.com';
const LOGIN_PATH='/v1/accounts:signInWithPassword';
const PROJECT='lleva-tus-cuentas';
const HABIT='LTC QA Nuby Lectura demo';
const sha=/^[a-f0-9]{40}$/;
const check=(condition,message)=>{if(!condition)throw Error(message);};
function requireCiGate(env){
 check(env.GITHUB_ACTIONS==='true'&&env.GITHUB_EVENT_NAME==='workflow_dispatch'&&env.GITHUB_REPOSITORY==='franciscofunes/lleva-tus-cuentas'&&env.GITHUB_REF==='refs/heads/main','Only manual LTC main workflow may run remote QA.');
 check(env.NUBY_QA_CONFIRM_ISOLATED==='true'&&env.NUBY_QA_RELEASE_VERIFIED==='true','Explicit synthetic account and release attestations required.');
 check(sha.test(env.NUBY_QA_LTC_SHA||'')&&env.NUBY_QA_LTC_SHA===env.GITHUB_SHA&&sha.test(env.NUBY_QA_LITA_SHA||''),'Exact LTC checkout and verified Lita SHA required.');
 check(['preflight','live','challenge_replay','challenge_fresh','memory_rules'].includes(env.NUBY_QA_MODE),'Choose a supported QA mode.');
 check(env.NUBY_QA_MODE!=='challenge_fresh'||env.NUBY_QA_CONFIRM_CHALLENGE_WRITE==='true','Explicit synthetic challenge write consent required.');
 check(typeof env.NUBY_QA_EMAIL==='string'&&env.NUBY_QA_EMAIL.trim().length>3&&typeof env.NUBY_QA_PASSWORD==='string'&&env.NUBY_QA_PASSWORD.length>0,'Missing dedicated QA secrets.');
 if(env.NUBY_QA_MODE==='memory_rules'){
  check(env.NUBY_QA_CONFIRM_MEMORY_WRITE==='true','Explicit synthetic notebook write consent required.');
  check(typeof env.NUBY_QA_SECOND_EMAIL==='string'&&env.NUBY_QA_SECOND_EMAIL.trim().length>3&&!emailMatch(env.NUBY_QA_EMAIL,env.NUBY_QA_SECOND_EMAIL)&&typeof env.NUBY_QA_SECOND_PASSWORD==='string'&&env.NUBY_QA_SECOND_PASSWORD.length>0,'Distinct dedicated second QA account required.');
 }
}
function isLoginUrl(value){
 try{const u=new URL(value);return u.origin===LOGIN_HOST&&u.pathname===LOGIN_PATH&&u.searchParams.has('key')&&!u.hash&&!u.username&&!u.password;}
 catch{return false;}
}
const emailMatch=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.trim().toLowerCase()===b.trim().toLowerCase();
function validateLoginRequest({url,method,body},email,password){
 check(isLoginUrl(url)&&method==='POST','Unexpected password login destination.');
 check(body&&emailMatch(body.email,email)&&body.password===password&&body.returnSecureToken===true,'Password login must use the dedicated QA secrets.');
}
function loginOwner(response,email){
 check(response&&emailMatch(response.email,email)&&typeof response.localId==='string'&&response.localId.length>0&&typeof response.idToken==='string','Fresh Firebase password login did not match QA identity.');
 const fingerprint=digest(response.localId);
 check(ownerAuthorized('Bearer '+response.idToken,fingerprint),'Fresh Firebase subject mismatch.');
 let claims;try{claims=JSON.parse(Buffer.from(response.idToken.split('.')[1],'base64url').toString('utf8'));}catch{throw Error('Invalid Firebase claims.');}
 check(emailMatch(claims.email,email)&&claims.aud===PROJECT&&claims.iss==='https://securetoken.google.com/'+PROJECT&&claims.firebase?.sign_in_provider==='password','Unexpected Firebase project, email or authentication provider.');
 return fingerprint;
}
function fixtureFromBaseline(ownerSha256,body,historyCount,env){
 check(body&&body.progress&&Array.isArray(body.awards)&&body.awards.length>=historyCount,'Missing read-only confirmed reward history.');
 return validateFixture({ownerSha256,habitTitle:HABIT,xp:body.progress.xp,completed:body.progress.completed,historyCount,ltcSha:env.NUBY_QA_LTC_SHA,litaSha:env.NUBY_QA_LITA_SHA});
}
module.exports={HABIT,requireCiGate,isLoginUrl,validateLoginRequest,loginOwner,fixtureFromBaseline};
