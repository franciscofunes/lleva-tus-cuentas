'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {digest}=require('./nuby-live.cjs');
const {requireCiGate,HABIT}=require('./nuby-ci-guard.cjs');
const {ENDPOINT,ANSWER,REPLAY_ANSWER,today,selectScenario,validateChallengeRequest,challengeReply,requireSaved,sameSaved,verifyTransition,entryUrl,assessmentKey,requireGradedQuiz}=require('./nuby-ci-challenge-guard.cjs');
const uid='synthetic-owner',auth='Bearer e30.'+Buffer.from(JSON.stringify({sub:uid})).toString('base64url')+'.c2ln',fixture={ownerSha256:digest(uid)};
const day='2026-12-27',id='synthetic-habit',a={habitId:id,day:'2026-12-26',frequency:'daily',xp:10,base:10,bonus:0,evaluation:{status:'ungraded'}};
const baseline={progress:{xp:10,completed:1,weekly:0},awards:[a]};
const scenario=selectScenario(baseline,day,'challenge_fresh');
const body={action:'open',useHistory:true,gamify:true,habitId:id,title:HABIT,day,mode:'quiz',frequency:'daily',consent:true};
const request=(patch={})=>({url:ENDPOINT,method:'POST',authorization:auth,body,...patch});
test('fresh and replay select only an isolated daily receipt and current local day',()=>{
 assert.equal(today(new Date('2026-12-28T01:00:00Z')),day);
 assert.equal(scenario.habitId,id);
 assert.throws(()=>selectScenario(baseline,day,'challenge_replay'));
 assert.throws(()=>selectScenario({...baseline,awards:[{...a,day}]},day,'challenge_fresh'));
 assert.throws(()=>selectScenario({...baseline,awards:[a,{...a,habitId:'other'}]},day,'challenge_fresh'));
 assert.throws(()=>selectScenario({...baseline,awards:[a,a]},day,'challenge_fresh'));
 assert.equal(selectScenario({...baseline,awards:[{...a,day}]},day,'challenge_replay').receipt.day,day);
});
test('challenge guard rejects cross-owner, cross-habit, wrong consent, day, mode, extra fields and unarmed requests',()=>{
 validateChallengeRequest(request(),fixture,scenario,{action:'open'});
 for(const patch of [{habitId:'other'},{title:'Personal'},{day:'2026-12-26'},{consent:false},{useHistory:false},{gamify:false},{frequency:'weekly'},{connectionHabitId:'other'},{mode:'off'}]){
  assert.throws(()=>validateChallengeRequest(request({body:{...body,...patch}}),fixture,scenario,{action:'open'}));
 }
 assert.throws(()=>validateChallengeRequest(request({authorization:'Bearer bad'}),fixture,scenario,{action:'open'}));
 assert.throws(()=>validateChallengeRequest(request({url:'https://example.invalid'}),fixture,scenario,{action:'open'}));
 assert.throws(()=>validateChallengeRequest(request(),fixture,scenario,null));
});
test('evaluation only accepts armed scripted answer and selected mode',()=>{
 const expected={action:'evaluate',mode:'quiz',answer:ANSWER};
 validateChallengeRequest(request({body:{...body,action:'evaluate',answer:ANSWER}}),fixture,scenario,expected);
 assert.throws(()=>validateChallengeRequest(request({body:{...body,action:'evaluate',answer:REPLAY_ANSWER}}),fixture,scenario,expected));
 assert.throws(()=>validateChallengeRequest(request({body:{...body,action:'evaluate',answer:ANSWER,mode:'reflection'}}),fixture,scenario,expected));
});
test('saved response checks exact identity, valid award and replay immutability',()=>{
 const c={habitId:id,title:HABIT,day,period:day,frequency:'daily',mode:'quiz',question:'synthetic question',answer:ANSWER,feedback:'synthetic feedback',award:{xp:13,base:10,bonus:3},newlyAwarded:true};
 const saved=requireSaved(challengeReply(200,{'cache-control':'private, no-store'},{challenge:c},scenario),ANSWER);
 sameSaved(saved,{...c,newlyAwarded:false});
 assert.throws(()=>sameSaved(saved,c));
 assert.throws(()=>sameSaved(saved,{...c,newlyAwarded:false,answer:REPLAY_ANSWER}));
 assert.throws(()=>requireSaved({...c,award:{xp:40,base:10,bonus:30}}));
 assert.throws(()=>challengeReply(200,{'cache-control':'public'},{challenge:c},scenario));
});
test('new award requires exact counters and receipt; replay preserves the sample',()=>{
 const newAward={xp:13,base:10,bonus:3};
 const next={progress:{xp:23,completed:2,weekly:0},awards:[{...a,day,...newAward},a]};
 verifyTransition(baseline,next,scenario,newAward);
 verifyTransition(next,next,scenario,null);
 assert.throws(()=>verifyTransition(baseline,{...next,progress:{...next.progress,xp:36}},scenario,newAward));
 assert.throws(()=>verifyTransition(baseline,{...next,awards:[next.awards[0],{...a,evaluation:{status:'graded'}}]},scenario,newAward));
 assert.throws(()=>verifyTransition(next,{...next,progress:{...next.progress,completed:3}},scenario,null));
 assert.throws(()=>verifyTransition(next,{...next,awards:[next.awards[0]]},scenario,null));
});
test('entry read is only exact owner daily path; fresh mode requires separate write confirmation',()=>{
 assert.equal(entryUrl({localId:uid,idToken:auth.slice(7)},fixture,scenario),'https://firestore.googleapis.com/v1/projects/lleva-tus-cuentas/databases/(default)/documents/users/'+uid+'/plannerHabitChallenges/'+id+'/entries/daily-'+day);
 assert.throws(()=>entryUrl({localId:'other',idToken:auth.slice(7)},fixture,scenario));
 const env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REPOSITORY:'franciscofunes/lleva-tus-cuentas',GITHUB_REF:'refs/heads/main',GITHUB_SHA:'a'.repeat(40),NUBY_QA_LTC_SHA:'a'.repeat(40),NUBY_QA_LITA_SHA:'b'.repeat(40),NUBY_QA_CONFIRM_ISOLATED:'true',NUBY_QA_RELEASE_VERIFIED:'true',NUBY_QA_MODE:'challenge_fresh',NUBY_QA_EMAIL:'synthetic@example.invalid',NUBY_QA_PASSWORD:'synthetic-only'};
 assert.throws(()=>requireCiGate(env));
 requireCiGate({...env,NUBY_QA_CONFIRM_CHALLENGE_WRITE:'true'});
 requireCiGate({...env,NUBY_QA_MODE:'challenge_replay'});
});

test('day blockers are distinct and never switch modes',()=>{
 assert.equal(today(new Date('2026-12-28T02:59:59Z')),'2026-12-27');
 assert.equal(today(new Date('2026-12-28T03:00:00Z')),'2026-12-28');
 assert.throws(()=>selectScenario(baseline,day,'challenge_replay'),/CHALLENGE_REPLAY_RECEIPT_MISSING/);
 assert.throws(()=>selectScenario({...baseline,awards:[{...a,day}]},day,'challenge_fresh'),/CHALLENGE_ALREADY_REWARDED/);
 assert.throws(()=>selectScenario({...baseline,awards:[{...a,day,frequency:'weekly'}]},day,'challenge_replay'),/CHALLENGE_REPLAY_NOT_DAILY/);
 assert.throws(()=>selectScenario({...baseline,awards:[{...a,day:'2026-12-28'}]},day,'challenge_fresh'),/CHALLENGE_FUTURE_RECEIPT/);
 assert.throws(()=>selectScenario({...baseline,awards:[a,a]},day,'challenge_fresh'),/CHALLENGE_BASELINE_INVALID/);
});

test('fresh grading gate distinguishes genuine zero score, participation and invalid/inconsistent rubrics',()=>{
 const base={mode:'quiz',award:{xp:10,base:10,bonus:0}};
 const zero={...base,evaluation:{status:'graded',version:1,rubric:{relevance:0,clarity:0,application:0}}};
 const complete={...base,award:{xp:20,base:10,bonus:10},evaluation:{status:'graded',version:1,rubric:{relevance:2,clarity:2,application:2}}};
 const receipt=c=>({...c.award,evaluation:c.evaluation});
 assert.equal(assessmentKey(zero),'graded:0:0:0');
 requireGradedQuiz(zero,zero,zero,receipt(zero));
 requireGradedQuiz(complete,complete,complete,receipt(complete));
 assert.throws(()=>requireGradedQuiz({...base,evaluation:{status:'ungraded',version:1}},zero,zero,receipt(zero)),/CHALLENGE_EVALUATION_UNGRADED/);
 assert.throws(()=>requireGradedQuiz(base,zero,zero,receipt(zero)),/CHALLENGE_EVALUATION_UNKNOWN/);
 assert.throws(()=>requireGradedQuiz({...zero,mode:'reflection'},zero,zero,receipt(zero)),/CHALLENGE_QUIZ_MODE_REQUIRED/);
 assert.throws(()=>requireGradedQuiz({...zero,award:complete.award},zero,zero,receipt(zero)),/CHALLENGE_EVALUATION_UNKNOWN/);
 assert.throws(()=>requireGradedQuiz(complete,zero,complete,receipt(complete)),/CHALLENGE_EVALUATION_MISMATCH/);
 assert.throws(()=>requireGradedQuiz(complete,complete,complete,receipt(zero)),/CHALLENGE_EVALUATION_MISMATCH/);
 const packed=challengeReply(200,{'cache-control':'no-store'},{challenge:{habitId:id,title:HABIT,day,period:day,frequency:'daily',question:'synthetic',...zero},evaluation:zero.evaluation},scenario);
 assert.equal(assessmentKey(packed),'graded:0:0:0');
});
