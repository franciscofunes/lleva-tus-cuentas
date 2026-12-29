'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {digest}=require('./nuby-live.cjs');
const {requireCiGate,isLoginUrl,validateLoginRequest,loginOwner,fixtureFromBaseline}=require('./nuby-ci-guard.cjs');
const env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REPOSITORY:'franciscofunes/lleva-tus-cuentas',GITHUB_REF:'refs/heads/main',GITHUB_SHA:'a'.repeat(40),NUBY_QA_LTC_SHA:'a'.repeat(40),NUBY_QA_LITA_SHA:'b'.repeat(40),NUBY_QA_CONFIRM_ISOLATED:'true',NUBY_QA_RELEASE_VERIFIED:'true',NUBY_QA_MODE:'live',NUBY_QA_EMAIL:'synthetic@example.invalid',NUBY_QA_PASSWORD:'synthetic-test-only'};
const claims={sub:'fake-qa-owner',email:env.NUBY_QA_EMAIL,aud:'lleva-tus-cuentas',iss:'https://securetoken.google.com/lleva-tus-cuentas',firebase:{sign_in_provider:'password'}};
const token=c=>'e30.'+Buffer.from(JSON.stringify(c)).toString('base64url')+'.c2ln';
const login={email:env.NUBY_QA_EMAIL,localId:claims.sub,idToken:token(claims)};
const url='https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=synthetic';
test('manual main only, explicit attestations, exact checkout and both secrets',()=>{
 requireCiGate(env);
 for(const patch of [{GITHUB_EVENT_NAME:'pull_request'},{GITHUB_REF:'refs/heads/topic'},{GITHUB_REPOSITORY:'other/repo'},{NUBY_QA_CONFIRM_ISOLATED:'false'},{NUBY_QA_RELEASE_VERIFIED:'false'},{NUBY_QA_LTC_SHA:'c'.repeat(40)},{NUBY_QA_LITA_SHA:'main'},{NUBY_QA_MODE:'other'},{NUBY_QA_PASSWORD:''}])assert.throws(()=>requireCiGate({...env,...patch}));
});
test('login request only accepts official password endpoint and exact secret credentials',()=>{
 assert.ok(isLoginUrl(url));
 const req={url,method:'POST',body:{email:env.NUBY_QA_EMAIL,password:env.NUBY_QA_PASSWORD,returnSecureToken:true}};
 validateLoginRequest(req,env.NUBY_QA_EMAIL,env.NUBY_QA_PASSWORD);
 for(const patch of [{url:'https://example.invalid/v1/accounts:signInWithPassword?key=x'},{method:'GET'},{body:{...req.body,email:'other@example.invalid'}},{body:{...req.body,password:'other'}}])assert.throws(()=>validateLoginRequest({...req,...patch},env.NUBY_QA_EMAIL,env.NUBY_QA_PASSWORD));
});
test('fresh login binds owner to matching email, subject, project and password provider',()=>{
 assert.equal(loginOwner(login,env.NUBY_QA_EMAIL),digest(claims.sub));
 for(const patch of [{email:'other@example.invalid'},{localId:'other-uid'},{idToken:'bad'},{idToken:token({...claims,aud:'different-project'})},{idToken:token({...claims,email:'other@example.invalid'})},{idToken:token({...claims,firebase:{sign_in_provider:'google.com'}})}])assert.throws(()=>loginOwner({...login,...patch},env.NUBY_QA_EMAIL));
});
test('fixture requires actual positive counters and recent history, not synthetic award fabrication',()=>{
 const body={progress:{xp:10,completed:1},awards:[{}]};
 const f=fixtureFromBaseline(digest(claims.sub),body,1,env);
 assert.equal(f.xp,10);assert.equal(f.historyCount,1);
 assert.throws(()=>fixtureFromBaseline(digest(claims.sub),{...body,progress:{xp:0,completed:0}},1,env));
 assert.throws(()=>fixtureFromBaseline(digest(claims.sub),{...body,awards:[]},1,env));
 assert.throws(()=>fixtureFromBaseline(digest(claims.sub),body,0,env));
});

test('reporter emits only fixed stage and result labels',()=>{
 const Reporter=require('./nuby-ci-reporter.cjs');
 const reporter=new Reporter(),lines=[],original=console.log;
 console.log=(line)=>lines.push(line);
 try{
  reporter.onStdOut('private data\nNUBY_QA_STAGE:GATE_PASSED\nNUBY_QA_STAGE:CHALLENGE_EVALUATION_UNGRADED\nNUBY_QA_STAGE:CHALLENGE_EVALUATION_GRADED\nNUBY_QA_STAGE:UNKNOWN\nNUBY_QA_STAGE:LOGIN_STARTED unexpected\n');
  reporter.onStdErr('private error');
  reporter.onEnd({status:'failed'});
 }finally{console.log=original;}
 assert.deepEqual(lines,['NUBY_QA_STAGE:GATE_PASSED','NUBY_QA_STAGE:CHALLENGE_EVALUATION_UNGRADED','NUBY_QA_STAGE:CHALLENGE_EVALUATION_GRADED','NUBY_QA_RESULT:FAILED']);
});

test('memory rules mode requires separately confirmed writes and a distinct synthetic owner',()=>{
 const memory={...env,NUBY_QA_MODE:'memory_rules',NUBY_QA_CONFIRM_MEMORY_WRITE:'true',NUBY_QA_SECOND_EMAIL:'second@example.invalid',NUBY_QA_SECOND_PASSWORD:'test-only'};
 requireCiGate(memory);
 for(const patch of [{NUBY_QA_CONFIRM_MEMORY_WRITE:'false'},{NUBY_QA_SECOND_EMAIL:env.NUBY_QA_EMAIL.toUpperCase()},{NUBY_QA_SECOND_EMAIL:''},{NUBY_QA_SECOND_PASSWORD:''}])assert.throws(()=>requireCiGate({...memory,...patch}));
});
