'use strict';
// Dedicated production rules probes. Only two explicitly attested synthetic accounts.
// No Admin SDK, other document paths, model calls, or diagnostic response bodies.
const {randomBytes}=require('node:crypto');
const {requireCiGate,isLoginUrl,loginOwner}=require('./nuby-ci-guard.cjs');
const base='https://firestore.googleapis.com/v1/projects/lleva-tus-cuentas/databases/(default)/documents/users/';
const str=stringValue=>({stringValue});
const map=fields=>({mapValue:{fields}});
const revision=()=>randomBytes(10).toString('hex');
const doc=(text,rev=revision())=>({fields:{records:map({m0:map({topic:str('learning'),text:str(text),revision:str(rev)})})}});
const canonical=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(p=>[p,x[p]])):x);
const eq=(a,b)=>canonical(a)===canonical(b);
function check(ok,label){if(!ok)throw Error(label);}
async function runMemoryRulesQA({login,loginUrl,env,stage=()=>{},fetchImpl=fetch}){
 requireCiGate(env);
 check(env.NUBY_QA_MODE==='memory_rules'&&isLoginUrl(loginUrl),'Memory QA gate failed.');
 const aId=loginOwner(login,env.NUBY_QA_EMAIL);
 const call=async(url,method,token,body)=>{
  try{
   const res=await fetchImpl(url,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(9000),headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   // Never read/log a denied response or a list response.
   return res;
  }catch{throw Error('Synthetic rules transport failed.');}
 };
 const signin=await call(loginUrl,'POST',null,{email:env.NUBY_QA_SECOND_EMAIL,password:env.NUBY_QA_SECOND_PASSWORD,returnSecureToken:true});
 check(signin.status===200,'Second synthetic login failed.');
 let second;try{second=await signin.json();}catch{throw Error('Invalid second synthetic login.');}
 check(loginOwner(second,env.NUBY_QA_SECOND_EMAIL)!==aId,'Synthetic owners must be distinct.');
 const owners=[login,second].map(o=>({url:base+encodeURIComponent(o.localId)+'/nubyMemory/notebook',token:o.idToken,allowed:[],armed:false}));
 stage('MEMORY_SECOND_OWNER_VERIFIED');
 const get=async(o,token=o.token)=>call(o.url,'GET',token);
 const write=(o,token,body,condition)=>call(o.url+'?'+new URLSearchParams(condition),'PATCH',token,body);
 const del=(o,token,time)=>call(o.url+'?'+new URLSearchParams({'currentDocument.updateTime':time}),'DELETE',token);
 const denied=(res,anonymous=false)=>check(res.status===403||(anonymous&&res.status===401),'Expected Firestore permission denial.');
 const snap=async(res,expected)=>{
  check(res.status===200,'Expected synthetic owner success.');
  let v;try{v=await res.json();}catch{throw Error('Invalid document response.');}
  check(typeof v.updateTime==='string'&&eq(v.fields,expected.fields),'Unexpected synthetic snapshot.');
  return v.updateTime;
 };
 // Never modify a pre-existing notebook; absence must be confirmed for both before any write.
 for(const o of owners)check((await get(o)).status===404,'Notebook exists or owner read is not allowed; no writes attempted.');
 stage('MEMORY_EMPTY_CONFIRMED');
 const nonce=randomBytes(12).toString('hex');
 const initial=doc('Synthetic Nuby QA '+nonce),updated=doc('Updated synthetic Nuby QA '+nonce);
 const bad=[
  {fields:{...initial.fields,xp:{integerValue:'99'}}},
  {fields:{records:map({m10:initial.fields.records.mapValue.fields.m0})}},
  doc(('Synthetic QA '+nonce).padEnd(361,'x')),
  {fields:{records:map({m0:map({topic:str('private'),text:str('Synthetic QA '+nonce),revision:str(revision())})})}},
  doc('Synthetic QA '+nonce,'invalid'),
  {fields:{records:map({m0:map({topic:str('learning'),text:str(''),revision:str(revision())})})}},
 ];
 let failure=null;
 try{
  for(let i=0;i<owners.length;i++){
   const o=owners[i],other=owners[1-i];
   o.allowed=[initial,updated,...bad];o.armed=true;
   denied(await write(o,other.token,initial,{'currentDocument.exists':'false'}));
   denied(await write(o,null,initial,{'currentDocument.exists':'false'}),true);
   for(const invalid of bad)denied(await write(o,o.token,invalid,{'currentDocument.exists':'false'}));
   const created=await snap(await write(o,o.token,initial,{'currentDocument.exists':'false'}),initial);
   await snap(await get(o),initial);
   const time=await snap(await write(o,o.token,updated,{'currentDocument.updateTime':created}),updated);
   await snap(await get(o),updated);
   denied(await get(o,other.token));
   denied(await get(o,null),true);
   denied(await write(o,other.token,initial,{'currentDocument.updateTime':time}));
   denied(await write(o,null,initial,{'currentDocument.updateTime':time}),true);
   denied(await del(o,other.token,time));
   denied(await del(o,null,time),true);
   const listUrl=o.url.slice(0,-'/notebook'.length)+'?pageSize=1';
   denied(await call(listUrl,'GET',o.token));
   denied(await call(listUrl,'GET',other.token));
   denied(await call(listUrl,'GET',null),true);
   for(const invalid of bad)denied(await write(o,o.token,invalid,{'currentDocument.updateTime':time}));
   const finalTime=await snap(await get(o),updated);
   check((await del(o,o.token,finalTime)).status===200,'Owner cleanup failed.');
   check((await get(o)).status===404,'Owner delete not confirmed.');
   o.armed=false;
  }
  stage('MEMORY_OWNER_CRUD_PASSED');stage('MEMORY_ISOLATION_PASSED');stage('MEMORY_SCHEMA_PASSED');
 }catch(e){failure=e;}
 // On failure, only remove an exact payload that this run attempted, with a
 // version precondition. Never delete an unknown/concurrently edited notebook.
 let cleanupFailed=false;
 for(const o of owners){
  if(!o.armed)continue;
  try{
   const res=await get(o);
   if(res.status===404)continue;
   check(res.status===200,'Cleanup read failed.');
   const current=await res.json();
   check(typeof current.updateTime==='string'&&o.allowed.some(x=>eq(x.fields,current.fields)),'Unknown notebook; manual synthetic-account review required.');
   check((await del(o,o.token,current.updateTime)).status===200,'Cleanup delete failed.');
   check((await get(o)).status===404,'Cleanup not confirmed.');
  }catch{cleanupFailed=true;}
 }
 check(!cleanupFailed,'Synthetic cleanup blocked; inspect only the dedicated QA accounts.');
 stage('MEMORY_CLEANUP_PASSED');
 if(failure)throw failure;
 stage('MEMORY_RULES_PASSED');
}
module.exports={runMemoryRulesQA};
