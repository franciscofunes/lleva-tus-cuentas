'use strict';
const {expect}=require('@playwright/test');
const {HABIT}=require('./nuby-ci-guard.cjs');
const {LTC_ORIGIN,PROGRESS_ENDPOINT,validateProgressRequest}=require('./nuby-live.cjs');
const {ENDPOINT,ANSWER,REPLAY_ANSWER,today,sameAward,selectScenario,validateChallengeRequest,challengeReply,requireSaved,sameSaved,verifyTransition,entryUrl,requireGradedQuiz}=require('./nuby-ci-challenge-guard.cjs');
const check=(x,m)=>{if(!x)throw Error(m);};
const stage=s=>console.log('NUBY_QA_STAGE:'+s);

async function runChallengeJourney(page,fixture,baseline,login,mode,outsideSafe){
 const day=today(),fresh=mode==='challenge_fresh';
 let scenario;
 try{scenario=selectScenario(baseline,day,mode);}catch(error){stage(['CHALLENGE_BASELINE_INVALID','CHALLENGE_FUTURE_RECEIPT','CHALLENGE_ALREADY_REWARDED','CHALLENGE_REPLAY_RECEIPT_MISSING','CHALLENGE_REPLAY_NOT_DAILY'].includes(error.message)?error.message:'CHALLENGE_DAY_NOT_READY');throw Error('Synthetic award state does not match requested scenario.');}
 const habit=page.locator('[data-nuby-target="habit"]');
 if(await habit.count()!==1||await habit.getAttribute('data-nuby-done')!=='true'){
  stage('CHALLENGE_HABIT_NOT_COMPLETED');throw Error('Complete only the synthetic habit today before dispatch.');
 }
 // Explicit owner-token GET, no admin or rule bypass. A fresh run must find no
 // daily entry; replay must find a saved completion before any POST is armed.
 const authorization='Bearer '+login.idToken;
 const savedResponse=await fetch(entryUrl(login,fixture,scenario),{headers:{Authorization:authorization},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 let saved;
 if(fresh){
  if(savedResponse.status!==404){stage('CHALLENGE_ENTRY_NOT_READY');throw Error('Fresh daily entry must not already exist and owner read must be permitted.');}
 }else{
  if(savedResponse.status!==200){stage('CHALLENGE_ENTRY_NOT_READY');throw Error('Owner daily entry read not available.');}
  const fields=(await savedResponse.json()).fields||{};
  const record=Object.fromEntries(Object.entries(fields).map(([key,v])=>[key,v.stringValue]));
  saved=requireSaved(challengeReply(200,{'cache-control':'no-store'},{challenge:{...record,award:scenario.receipt}},scenario));
 }
 stage('CHALLENGE_ENTRY_VERIFIED');
 let armed=null,sent=0,violation=false;
 await page.route(url=>url.pathname==='/api/ltc/habit-challenges',async route=>{
  try {
   const req=route.request();
   if(req.method()==='OPTIONS'&&req.url()===ENDPOINT&&armed){await route.continue();return;}
   check(outsideSafe()&&armed&&sent<(fresh?4:2)&&new URL(page.url()).origin===LTC_ORIGIN,'Unarmed challenge request.');
   const headers=await req.allHeaders();
   validateChallengeRequest({url:req.url(),method:req.method(),authorization:headers.authorization,body:req.postDataJSON()},fixture,scenario,armed);
   sent++;armed=null;await route.continue();
  }catch{violation=true;await route.abort().catch(()=>{});}
 });
 const dialog=page.getByRole('dialog',{name:'Desafío de hábito'});
 const noUnsolicited=async n=>{await page.waitForTimeout(350);check(outsideSafe()&&!violation&&sent===n,'Unexpected outbound challenge request.');};
 const trigger=async(expected,act)=>{
  check(outsideSafe()&&today()===day,'Local day changed during QA.');
  armed=expected;
  const responsePromise=page.waitForResponse(r=>r.url()===ENDPOINT&&r.request().method()==='POST',{timeout:55000});
  await act();
  const response=await responsePromise;
  const c=challengeReply(response.status(),await response.allHeaders(),await response.json(),scenario);
  check(outsideSafe()&&!violation&&!armed,'Challenge guard rejected request.');
  return c;
 };
 const open=async(n)=>{
  await habit.getByRole('button',{name:'Desafíos de '+HABIT,exact:true}).click();
  await expect(dialog.getByText('Hábito completado',{exact:true})).toBeVisible();
  const consent=dialog.getByRole('checkbox');
  const button=dialog.getByRole('button',{name:'Abrir desafío'});
  await expect(consent).not.toBeChecked();await expect(button).toBeDisabled();
  await noUnsolicited(n);
  await consent.check();await expect(button).toBeEnabled();
  await noUnsolicited(n);
  return trigger({action:'open'},()=>button.click());
 };
 let completed=await open(0),newAward=null;
 if(fresh){
  check(!completed.answer&&!completed.feedback&&!completed.award&&completed.newlyAwarded!==true,'Expected a newly opened unevaluated challenge.');
  await expect(dialog.getByRole('heading',{name:completed.question,exact:true})).toBeVisible();
  stage('CHALLENGE_OPENED');
  await dialog.getByLabel('Tu respuesta').fill(ANSWER);
  const opened=completed;
  const evaluated=await trigger({action:'evaluate',mode:completed.mode,answer:ANSWER},()=>dialog.getByRole('button',{name:'Recibir devolución'}).click());
  completed=requireSaved(evaluated,ANSWER);
  check(completed.question===opened.question&&completed.mode===opened.mode,'Evaluation changed opened challenge.');
  check(completed.newlyAwarded===true,'Exactly one new award required.');
  newAward=completed.award;
  await expect(dialog.getByText('Recompensa obtenida',{exact:true})).toBeVisible();
  stage('CHALLENGE_AWARD_CONFIRMED');
 }else{
  sameSaved(saved,completed);check(sameAward(completed.award,scenario.receipt),'Existing receipt mismatch.');
 }
 await expect(dialog.getByRole('region',{name:'Resultado del desafío'})).toBeVisible();
 await expect(dialog.getByText((fresh?'+':'')+completed.award.xp+' XP',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Listo',exact:true}).click();
 const readProgress=async()=>{
  const body={includeHistory:true};
  validateProgressRequest({url:PROGRESS_ENDPOINT,method:'POST',authorization,body},fixture);
  const r=await fetch(PROGRESS_ENDPOINT,{method:'POST',headers:{Authorization:authorization,Origin:LTC_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
  check(r.status===200&&/\bno-store\b/i.test(r.headers.get('cache-control')||''),'Verified progress read failed.');
  return r.json();
 };
 const afterAward=await readProgress();
 verifyTransition(baseline,afterAward,scenario,newAward);
 // Fresh: reopen through UI and prove the saved response is unchanged.
 let reopened;
 if(fresh){
  reopened=await open(2);
  sameSaved(completed,reopened);
  await expect(dialog.getByText('Recompensa acreditada',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Listo',exact:true}).click();
 }
 // Evaluation replay uses exactly the same existing owner/period with a
 // different fixed synthetic answer. Browser interception still applies.
 const replayBody={action:'evaluate',useHistory:true,gamify:true,habitId:scenario.habitId,title:HABIT,day,mode:completed.mode,frequency:'daily',consent:true,answer:REPLAY_ANSWER};
 const replay=await trigger({action:'evaluate',mode:completed.mode,answer:REPLAY_ANSWER},()=>page.evaluate(async({url,authorization,body})=>{
  const r=await fetch(url,{method:'POST',headers:{Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error'});
  await r.arrayBuffer();
 },{url:ENDPOINT,authorization,body:replayBody}));
 sameSaved(completed,replay);
 await noUnsolicited(fresh?4:2);
 const final=await readProgress();
 verifyTransition(afterAward,final,scenario,null);
 await page.reload({waitUntil:'domcontentloaded'});
 const progress=page.getByRole('region',{name:'Lita · Evolución'}).locator('div[data-nuby-target="progress"]').first();
 await expect(progress.getByText(final.progress.xp+' XP',{exact:true})).toBeVisible({timeout:30000});
 await expect(progress.getByText(final.progress.completed+' '+(final.progress.completed===1?'desafío':'desafíos'),{exact:true})).toBeVisible();
 await noUnsolicited(fresh?4:2);
 stage('CHALLENGE_REPLAY_PASSED');
 // An award/replay pass does not prove a successful educational evaluation.
 // Check after the ledger invariance assertions, so an ungraded result cannot
 // turn this run into a false success or trigger an automatic reward retry.
 if(fresh){
  const receipt=final.awards.find(a=>a.habitId===scenario.habitId&&a.day===scenario.day&&a.frequency==='daily');
  try{requireGradedQuiz(completed,reopened,replay,receipt);}catch(error){
   stage(['CHALLENGE_QUIZ_MODE_REQUIRED','CHALLENGE_EVALUATION_UNGRADED','CHALLENGE_EVALUATION_UNKNOWN','CHALLENGE_EVALUATION_MISMATCH'].includes(error.message)?error.message:'CHALLENGE_EVALUATION_UNKNOWN');
   throw Error('Fresh educational evaluation acceptance did not pass. Do not reset the reward.');
  }
  stage('CHALLENGE_EVALUATION_GRADED');
 }
}
module.exports={runChallengeJourney};
