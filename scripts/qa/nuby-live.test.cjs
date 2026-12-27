'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {LTC_ORIGIN,NUBY_ENDPOINT,PROGRESS_ENDPOINT,PROMPTS,digest,validateFixture,requireLiveGate,ownerAuthorized,validateRequest,validateProgressRequest,validateReply}=require('./nuby-live.cjs');
const fixture={ownerSha256:digest('synthetic-owner'),habitTitle:'LTC QA Nuby Lectura demo',xp:10,completed:1,historyCount:1,ltcSha:'a'.repeat(40),litaSha:'b'.repeat(40)};
const token=sub=>'Bearer e30.'+Buffer.from(JSON.stringify({sub})).toString('base64url')+'.c2ln';
const expected={shareProgress:false,messages:[{role:'user',content:PROMPTS[0]}]};
const body={consent:true,shareProgress:false,topic:'goals',messages:expected.messages};
const request={url:NUBY_ENDPOINT,method:'POST',authorization:token('synthetic-owner'),body};
const reply={source:'ai',mood:'calm',bubbles:['Una pregunta ficticia.'],context:{status:'not_shared'}};
test('fixture rejects extra fields, real-looking marker, missing release SHA and empty progress',()=>{
 assert.deepEqual(validateFixture(fixture),fixture);
 for(const patch of [{email:'x'},{ownerSha256:'uid'},{habitTitle:'Lectura'},{xp:0},{completed:0},{historyCount:21},{ltcSha:'main'}])assert.throws(()=>validateFixture({...fixture,...patch}));
});
test('requires local explicit opt-ins and exact origin',()=>{
 const env={LTC_QA_NUBY_LIVE:'yes',LTC_QA_ALLOW_PRODUCTION:'yes',LTC_QA_NUBY_RELEASE_VERIFIED:'yes',LTC_QA_BASE_URL:LTC_ORIGIN,LTC_QA_AUTH_STATE:'.qa-auth/nuby-storage-state.json'};
 requireLiveGate(env,LTC_ORIGIN);
 for(const patch of [{CI:'true'},{LTC_QA_NUBY_LIVE:'no'},{LTC_QA_ALLOW_PRODUCTION:'no'},{LTC_QA_NUBY_RELEASE_VERIFIED:'no'},{LTC_QA_BASE_URL:'https://preview.vercel.app'},{LTC_QA_AUTH_STATE:'.qa-auth/storage-state.json'}])assert.throws(()=>requireLiveGate({...env,...patch},LTC_ORIGIN));
 assert.throws(()=>requireLiveGate(env,'https://elsewhere.example'));
});
test('request guard rejects unexpected owner, destination, consent or additional context',()=>{
 assert.equal(ownerAuthorized(token('synthetic-owner'),fixture.ownerSha256),true);
 assert.equal(ownerAuthorized(token('another-owner'),fixture.ownerSha256),false);
 assert.equal(ownerAuthorized('Bearer malformed',fixture.ownerSha256),false);
 validateRequest(request,fixture,expected);
 for(const patch of [{url:NUBY_ENDPOINT+'?x=1'},{method:'GET'},{authorization:token('another-owner')},{body:{...body,consent:false}},{body:{...body,shareProgress:true}},{body:{...body,xp:10}},{body:{...body,messages:[{role:'user',content:'private data'}]}}])assert.throws(()=>validateRequest({...request,...patch},fixture,expected));
 assert.throws(()=>validateRequest(request,fixture,null));
});
test('reply guard requires genuine source, private cache and exact owner counters',()=>{
 assert.deepEqual(validateReply(200,'private, no-store',reply,false,fixture),reply.bubbles);
 const verified={...reply,context:{status:'verified',progress:{xp:10,completed:1}}};
 validateReply(200,'no-store',verified,true,fixture);
 for(const invalid of [{...reply,source:'fallback'},{...reply,bubbles:[]},{...reply,context:{status:'not_shared',progress:{xp:10}}},verified])assert.throws(()=>validateReply(200,'no-store',invalid,false,fixture));
 assert.throws(()=>validateReply(503,'no-store',reply,false,fixture));
 assert.throws(()=>validateReply(200,'public',reply,false,fixture));
 assert.throws(()=>validateReply(200,'no-store',reply,true,fixture));
 assert.throws(()=>validateReply(200,'no-store',{...verified,context:{status:'verified',progress:{xp:11,completed:1}}},true,fixture));
});

test('continuity permits only the exact previous synthetic exchange and resets on opt-in',()=>{
 const assistant={role:'assistant',content:'Una pregunta ficticia.'};
 const history=[{role:'user',content:PROMPTS[0]},assistant,{role:'user',content:PROMPTS[1]}];
 validateRequest({...request,body:{...body,messages:history}},fixture,{shareProgress:false,messages:history});
 assert.throws(()=>validateRequest({...request,body:{...body,messages:history}},fixture,{shareProgress:true,messages:[{role:'user',content:PROMPTS[2]}]}));
 const shared={...body,shareProgress:true,messages:[{role:'user',content:PROMPTS[2]}]};
 validateRequest({...request,body:shared},fixture,{shareProgress:true,messages:shared.messages});
});

test('read-only progress requires isolated owner before the model is armed',()=>{
 const progress={url:PROGRESS_ENDPOINT,method:'POST',authorization:token('synthetic-owner'),body:{includeHistory:true}};
 validateProgressRequest(progress,fixture);
 for(const patch of [{url:NUBY_ENDPOINT},{authorization:token('other')},{body:{includeHistory:true,xp:100}},{body:{includeHistory:'yes'}}])assert.throws(()=>validateProgressRequest({...progress,...patch},fixture));
});
