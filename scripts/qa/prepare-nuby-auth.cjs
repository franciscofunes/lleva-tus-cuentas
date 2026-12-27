'use strict';
// Fresh, local-only browser. No reuse of generic QA or personal browser profile.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const readline=require('node:readline/promises');
const {LTC_ORIGIN,PROGRESS_ENDPOINT,readFixture,requireLiveGate,validateProgressRequest}=require('./nuby-live.cjs');

(async()=>{
 requireLiveGate(process.env,LTC_ORIGIN);
 const fixture=readFixture();
 const stateFile=process.env.LTC_QA_AUTH_STATE;
 if(fs.existsSync(stateFile))throw Error('Remove the old dedicated Nuby auth state intentionally before preparing a new one.');
 const browser=await chromium.launch({headless:false});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:850}});
  const page=await context.newPage();
  let historyOwnerVerified=false,violation=false;
  // Authentication setup must not invoke a model or a challenge.
  await page.route(url=>['/api/ltc/nuby-reflection','/api/ltc/habit-challenges'].includes(url.pathname),route=>route.abort());
  await page.route(url=>url.pathname==='/api/ltc/habit-progress',async route=>{
   try{
    const req=route.request();
    if(req.method()==='OPTIONS'&&req.url()===PROGRESS_ENDPOINT){await route.continue();return;}
    const body=req.postDataJSON(),headers=await req.allHeaders();
    validateProgressRequest({url:req.url(),method:req.method(),authorization:headers.authorization,body},fixture);
    if(body.includeHistory)historyOwnerVerified=true;
    await route.continue();
   }catch{violation=true;await route.abort().catch(()=>{});}
  });
  await page.goto(LTC_ORIGIN+'/ingresar',{waitUntil:'domcontentloaded'});
  const rl=readline.createInterface({input:process.stdin,output:process.stdout});
  try{await rl.question('Sign in ONLY with the authorized, separate synthetic QA account. Press Enter when signed in: ');}
  finally{rl.close();}
  await page.goto(LTC_ORIGIN+'/organizacion?tab=habits',{waitUntil:'domcontentloaded'});
  await page.locator('[data-nuby-target="habit"]').getByText(fixture.habitTitle,{exact:true}).waitFor({state:'visible',timeout:30000});
  const progress=page.locator('section[aria-label="Lita · Evolución"] div[data-nuby-target="progress"]').first();
  await progress.getByText(fixture.xp+' XP',{exact:true}).waitFor({state:'visible',timeout:30000});
  await progress.getByText(fixture.completed+' '+(fixture.completed===1?'desafío':'desafíos'),{exact:true}).waitFor({state:'visible',timeout:30000});
  const evolution=page.getByRole('region',{name:'Lita · Evolución'});
  const details=evolution.getByRole('button',{name:'Ver progreso'});
  if(await details.count())await details.click();
  const history=evolution.getByRole('button',{name:'Ver mis puntos'});
  if(await history.getAttribute('aria-expanded')!=='true')await history.click();
  await page.waitForFunction(count=>document.querySelectorAll('[aria-label="Historial de puntos"] strong').length===count,fixture.historyCount,{timeout:30000});
  if(!historyOwnerVerified||violation)throw Error('Isolated owner history preflight failed.');
  const state=await context.storageState({indexedDB:true});
  fs.mkdirSync('.qa-auth',{recursive:true,mode:0o700});
  fs.writeFileSync(stateFile,JSON.stringify(state),{flag:'wx',mode:0o600});
  console.log('Dedicated local Nuby QA session saved. Never share or commit it. The live request guard still verifies the exact owner.');
 }finally{await browser.close();}
})().catch(()=>{console.error('Nuby QA auth setup failed; check the opt-in, isolated login, fixture, and dedicated state path. No model calls were authorized.');process.exitCode=1;});
