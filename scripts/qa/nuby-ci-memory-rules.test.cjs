'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runMemoryRulesQA}=require('./nuby-ci-memory-rules.cjs');
const env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REPOSITORY:'franciscofunes/lleva-tus-cuentas',GITHUB_REF:'refs/heads/main',GITHUB_SHA:'a'.repeat(40),NUBY_QA_LTC_SHA:'a'.repeat(40),NUBY_QA_LITA_SHA:'b'.repeat(40),NUBY_QA_CONFIRM_ISOLATED:'true',NUBY_QA_RELEASE_VERIFIED:'true',NUBY_QA_MODE:'memory_rules',NUBY_QA_CONFIRM_MEMORY_WRITE:'true',NUBY_QA_EMAIL:'a@example.invalid',NUBY_QA_PASSWORD:'synthetic',NUBY_QA_SECOND_EMAIL:'b@example.invalid',NUBY_QA_SECOND_PASSWORD:'synthetic'};
const login=(email,localId)=>({email,localId,idToken:'e30.'+Buffer.from(JSON.stringify({sub:localId,email,aud:'lleva-tus-cuentas',iss:'https://securetoken.google.com/lleva-tus-cuentas',firebase:{sign_in_provider:'password'}})).toString('base64url')+'.c2ln'});
const a=login(env.NUBY_QA_EMAIL,'owner-a'),b=login(env.NUBY_QA_SECOND_EMAIL,'owner-b');
const loginUrl='https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=synthetic';
const response=(status,data)=>({status,json:async()=>structuredClone(data)});
function mock({existing=false,leak=false,allowInvalid=false,sameOwner=false}={}){
 const docs=new Map(existing?[['owner-b',{fields:{real:'leave untouched'},updateTime:'original'}]]:[]);
 let version=0,mutations=0;
 const fetchImpl=async(url,options)=>{
  if(url===loginUrl){assert.equal(options.method,'POST');assert.equal(JSON.parse(options.body).email,env.NUBY_QA_SECOND_EMAIL);return response(200,sameOwner?{...b,localId:a.localId,idToken:a.idToken}:b);}
  const u=new URL(url);assert.equal(u.origin,'https://firestore.googleapis.com');
  const match=/\/users\/(owner-[ab])\/nubyMemory(\/notebook)?$/.exec(u.pathname);assert.ok(match);
  const [,uid,notebook]=match,h=options.headers.Authorization,owner=h==='Bearer '+(uid==='owner-a'?a:b).idToken;
  const current=docs.get(uid);
  if(!notebook)return response(403);
  if(!owner&&!(leak&&options.method==='GET'&&current))return response(h?403:401);
  if(options.method==='GET')return current?response(200,current):response(404);
  if(options.method==='DELETE'){
   assert.equal(u.searchParams.get('currentDocument.updateTime'),current.updateTime);docs.delete(uid);mutations++;return response(200,{});
  }
  assert.equal(options.method,'PATCH');
  const data=JSON.parse(options.body),records=data.fields?.records?.mapValue?.fields,entry=records?.m0?.mapValue?.fields;
  const valid=Object.keys(data.fields).length===1&&Object.keys(records||{}).length===1&&entry?.topic?.stringValue==='learning'&&entry.text.stringValue.length>0&&entry.text.stringValue.length<=360&&/^[A-Za-z0-9]{20}$/.test(entry.revision.stringValue);
  if(!valid&&!allowInvalid)return response(403);
  if(current)assert.equal(u.searchParams.get('currentDocument.updateTime'),current.updateTime);
  else assert.equal(u.searchParams.get('currentDocument.exists'),'false');
  const next={fields:data.fields,updateTime:'version-'+(++version)};docs.set(uid,next);mutations++;
  return response(200,next);
 };
 return {docs,fetchImpl,mutations:()=>mutations};
}
const run=(m,stage=()=>{},patch={})=>runMemoryRulesQA({login:a,loginUrl,env:{...env,...patch},stage,fetchImpl:m.fetchImpl});
test('two owner CRUD, denial probes, schema and cleanup with no remaining notebooks',async()=>{
 const m=mock(),stages=[];await run(m,s=>stages.push(s));
 assert.equal(m.docs.size,0);assert.equal(m.mutations(),6);assert.equal(stages.at(-1),'MEMORY_RULES_PASSED');
});
test('a pre-existing notebook aborts all writes',async()=>{
 const m=mock({existing:true});await assert.rejects(run(m),/Notebook exists/);
 assert.equal(m.mutations(),0);assert.deepEqual(m.docs.get('owner-b').fields,{real:'leave untouched'});
});
test('cross-owner disclosure fails the gate, cleans only test payloads',async()=>{
 const m=mock({leak:true}),stages=[];await assert.rejects(run(m,s=>stages.push(s)),/permission denial/);
 assert.equal(m.docs.size,0);assert.ok(!stages.includes('MEMORY_RULES_PASSED'));
});
test('permissive schema fails and deletes the exact invalid synthetic payload',async()=>{
 const m=mock({allowInvalid:true});await assert.rejects(run(m),/permission denial/);assert.equal(m.docs.size,0);
});
test('no explicit write authorization means no requests',async()=>{
 let called=false;await assert.rejects(run({fetchImpl:async()=>{called=true;}},()=>{},{NUBY_QA_CONFIRM_MEMORY_WRITE:'false'}));assert.equal(called,false);
});
test('second owner must be authenticated and distinct before any notebook changes',async()=>{
 const m=mock({sameOwner:true});await assert.rejects(run(m));assert.equal(m.mutations(),0);
});
