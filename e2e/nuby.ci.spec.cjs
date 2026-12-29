// Manually dispatched main-only remote QA, with a fresh ephemeral browser.
const {test,expect}=require('@playwright/test');
const {LTC_ORIGIN,PROGRESS_ENDPOINT,validateProgressRequest}=require('../scripts/qa/nuby-live.cjs');
const {HABIT,requireCiGate,isLoginUrl,validateLoginRequest,loginOwner,fixtureFromBaseline}=require('../scripts/qa/nuby-ci-guard.cjs');
const {runChallengeJourney}=require('../scripts/qa/nuby-ci-challenge-journey.cjs');
const {runMemoryRulesQA}=require('../scripts/qa/nuby-ci-memory-rules.cjs');
const {runNubyJourney}=require('../scripts/qa/nuby-journey.cjs');
const stage=value=>console.log('NUBY_QA_STAGE:'+value);

test('Nuby remote isolated production QA',async({page})=>{
 test.setTimeout(240000);
 requireCiGate(process.env);
 stage('GATE_PASSED');
 let ownerSha256=null,loginAttempts=0,violation=false,historyRequested=false;
 const email=process.env.NUBY_QA_EMAIL,password=process.env.NUBY_QA_PASSWORD;
 await page.route(url=>url.pathname.endsWith('/accounts:signInWithPassword'),async route=>{
  const req=route.request();
  try{
   if(req.method()==='OPTIONS'&&isLoginUrl(req.url())){await route.continue();return;}
   if(loginAttempts!==0||new URL(page.url()).origin!==LTC_ORIGIN)throw Error('Unexpected login.');
   validateLoginRequest({url:req.url(),method:req.method(),body:req.postDataJSON()},email,password);
   loginAttempts++;await route.continue();
  }catch{violation=true;await route.abort().catch(()=>{});}
 });
 // Default-deny all model and challenge requests; the shared journey installs
 // its stricter per-request handler only after the verified baseline.
 await page.route(url=>['/api/ltc/nuby-reflection','/api/ltc/habit-challenges'].includes(url.pathname),async route=>{violation=true;await route.abort();});
 await page.route(url=>url.pathname==='/api/ltc/habit-progress',async route=>{
  try{
   const req=route.request();
   if(!ownerSha256){await route.abort();return;}
   if(req.method()==='OPTIONS'&&req.url()===PROGRESS_ENDPOINT){await route.continue();return;}
   const body=req.postDataJSON(),headers=await req.allHeaders();
   validateProgressRequest({url:req.url(),method:req.method(),authorization:headers.authorization,body},{ownerSha256});
   if(body.includeHistory)historyRequested=true;
   await route.continue();
  }catch{violation=true;await route.abort().catch(()=>{});}
 });
 stage('LOGIN_STARTED');
 await page.goto('/ingresar',{waitUntil:'domcontentloaded'});
 if(new URL(page.url()).origin!==LTC_ORIGIN)throw Error('Unexpected LTC origin.');
 await page.locator('#email').fill(email);
 await page.locator('#password').fill(password);
 const loginResponse=page.waitForResponse(r=>isLoginUrl(r.url())&&r.request().method()==='POST',{timeout:35000});
 await page.getByRole('button',{name:'Ingresar',exact:true}).click();
 const response=await loginResponse;
 if(response.status()!==200||loginAttempts!==1||violation)throw Error('Dedicated login failed.');
 const login=await response.json();
 ownerSha256=loginOwner(login,email);
 await page.waitForURL(url=>url.origin===LTC_ORIGIN&&url.pathname!=='/ingresar',{timeout:30000});
 stage('ACCOUNT_AUTHENTICATED');
 await page.goto('/organizacion?tab=habits',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#personal-planner')).toBeVisible({timeout:30000});
 stage('SYNTHETIC_MARKER_CHECK');
 const habits=page.locator('[data-nuby-target="habit"]');
 const marker=habits.getByText(HABIT,{exact:true});
 // Require the exact marker and no other habits, fail closed instead of
 // modifying an account or manufacturing a fixture/reward.
 try{await expect(marker).toBeVisible({timeout:30000});}catch{stage('MARKER_NOT_READY');throw Error('Synthetic habit marker missing or not loaded.');}
 if(await habits.count()!==1){stage('MARKER_NOT_ISOLATED');throw Error('Expected exactly one synthetic habit.');}
 const evolution=page.getByRole('region',{name:'Lita · Evolución'});
 const details=evolution.getByRole('button',{name:'Ver progreso'});
 if(await details.count())await details.click();
 const toggle=evolution.getByRole('button',{name:'Ver mis puntos'});
 // A fresh same-owner read explicitly requesting recent history is mandatory.
 if(await toggle.getAttribute('aria-expanded')==='true')await toggle.click();
 const historyResponse=page.waitForResponse(r=>r.url()===PROGRESS_ENDPOINT&&r.request().method()==='POST'&&r.request().postDataJSON()?.includeHistory===true,{timeout:35000});
 await toggle.click();
 const result=await historyResponse;
 if(result.status()!==200||!historyRequested||violation)throw Error('Owner-matched progress history failed.');
 const baseline=await result.json();
 if(!Number.isSafeInteger(baseline?.progress?.xp)||baseline.progress.xp<=0||!Number.isSafeInteger(baseline?.progress?.completed)||baseline.progress.completed<=0||!Array.isArray(baseline.awards)||!baseline.awards.length){stage('SEED_REQUIRED');throw Error('Seed a legitimate synthetic challenge reward first.');}
 const history=evolution.getByLabel('Historial de puntos');
 await expect(history.locator('strong').first()).toBeVisible({timeout:30000});
 const fixture=fixtureFromBaseline(ownerSha256,baseline,await history.locator('strong').count(),process.env);
 const progress=evolution.locator('div[data-nuby-target="progress"]').first();
 await expect(progress.getByText(fixture.xp+' XP',{exact:true})).toBeVisible();
 await expect(progress.getByText(fixture.completed+' '+(fixture.completed===1?'desafío':'desafíos'),{exact:true})).toBeVisible();
 if(violation)throw Error('Unexpected request during preflight.');
 stage('PREFLIGHT_PASSED');
 if(process.env.NUBY_QA_MODE==='preflight')return;
 if(process.env.NUBY_QA_MODE==='memory_rules'){
  await runMemoryRulesQA({login,loginUrl:response.url(),env:process.env,stage});
  if(violation)throw Error('Unexpected request during memory rules QA.');
  return;
 }
 if(process.env.NUBY_QA_MODE.startsWith('challenge_')){
  await runChallengeJourney(page,fixture,baseline,login,process.env.NUBY_QA_MODE,()=>!violation);
  if(violation)throw Error('Unexpected request outside challenge guard.');
  return;
 }
 stage('LIVE_JOURNEY_STARTED');
 // Existing journey rechecks owner, UI baseline, consent, exact scripted
 // messages and recent reward history. No auth state ever serialized.
 await runNubyJourney(page,fixture);
 stage('LIVE_JOURNEY_PASSED');
});
