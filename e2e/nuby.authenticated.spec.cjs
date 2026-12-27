// Optional local live QA only. Never run on a personal account or in CI.
// No credentials, traces, screenshots, video, or model text in test output.
const {test,expect}=require('@playwright/test');
const assert=require('node:assert/strict');
const {LTC_ORIGIN,NUBY_ENDPOINT,PROGRESS_ENDPOINT,MAX_CALLS,PROMPTS,digest,readFixture,requireLiveGate,validateRequest,validateProgressRequest,validateReply}=require('../scripts/qa/nuby-live.cjs');

test.use({serviceWorkers:'block',trace:'off',screenshot:'off',video:'off',viewport:{width:390,height:844},reducedMotion:'reduce'});

test('N5.3a isolated live Nuby: consent, continuity, verified sharing and unchanged XP/history',async({page,baseURL})=>{
 test.skip(process.env.LTC_QA_NUBY_LIVE!=='yes','Live model QA requires explicit opt-in; skipped is NOT acceptance.');
 test.setTimeout(180000);
 requireLiveGate(process.env,baseURL);
 const fixture=readFixture();
 let armed=null,sent=0,violation=false,historyOwnerVerified=false;
 // The owner check happens before route.continue, even if a wrong session
 // somehow contains the expected synthetic marker. Never print the token/body.
 await page.route(url=>url.pathname==='/api/ltc/nuby-reflection',async route=>{
  try{
   const req=route.request();
   if(req.method()==='OPTIONS'&&req.url()===NUBY_ENDPOINT&&armed){await route.continue();return;}
   if(!historyOwnerVerified||!armed||sent>=MAX_CALLS||new URL(page.url()).origin!==LTC_ORIGIN)throw Error('Unarmed live reflection.');
   const headers=await req.allHeaders();
   validateRequest({url:req.url(),method:req.method(),authorization:headers.authorization,body:req.postDataJSON()},fixture,armed);
   armed=null;sent++;
   await route.continue();
  }catch{violation=true;await route.abort().catch(()=>{});}
 });
 // The read-only history request proves the signed-in subject before any
 // real reflection POST is allowed. Do not inspect or log reward contents.
 await page.route(url=>url.pathname==='/api/ltc/habit-progress',async route=>{
  try{
   const req=route.request();
   if(req.method()==='OPTIONS'&&req.url()===PROGRESS_ENDPOINT){await route.continue();return;}
   const headers=await req.allHeaders(),body=req.postDataJSON();
   validateProgressRequest({url:req.url(),method:req.method(),authorization:headers.authorization,body},fixture);
   if(body.includeHistory)historyOwnerVerified=true;
   await route.continue();
  }catch{violation=true;await route.abort().catch(()=>{});}
 });
 // No challenge generation/evaluation can be triggered in this read-only
 // reflection journey. The existing progress endpoint is a read-only POST.
 await page.route(url=>url.pathname==='/api/ltc/habit-challenges',async route=>{violation=true;await route.abort();});

 const evolution=page.getByRole('region',{name:'Lita · Evolución'});
 const progress=evolution.locator('div[data-nuby-target="progress"]').first();
 const dialog=page.getByRole('dialog',{name:'Universo de Nuby'});
 const journal=dialog.getByLabel('Viñetas de la conversación');
 const marker=page.locator('[data-nuby-target="habit"]').getByText(fixture.habitTitle,{exact:true});
 const assertBaseline=async()=>{
  await expect(marker).toBeVisible({timeout:30000});
  await expect(progress.getByText(fixture.xp+' XP',{exact:true})).toBeVisible({timeout:30000});
  await expect(progress.getByText(fixture.completed+' '+(fixture.completed===1?'desafío':'desafíos'),{exact:true})).toBeVisible();
  assert.equal(await evolution.getByText(/No pudimos actualizar tu progreso|No se pudo cargar tu progreso/).count(),0,'Progress must be freshly available.');
 };
 const historyFingerprint=async()=>{
  const details=evolution.getByRole('button',{name:'Ver progreso'});
  if(await details.count())await details.click();
  const toggle=evolution.getByRole('button',{name:'Ver mis puntos'});
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const history=evolution.getByLabel('Historial de puntos');
  await expect(history.locator('strong')).toHaveCount(fixture.historyCount,{timeout:30000});
  const rows=await history.locator('strong').evaluateAll(nodes=>nodes.map(n=>n.parentElement.textContent.replace(/\s+/g,' ').trim()).sort());
  assert.equal(await history.getByText('No se pudo cargar el historial.').count(),0,'Recent reward history must load.');
  await evolution.getByRole('button',{name:'Ocultar progreso'}).click();
  return digest(JSON.stringify(rows));
 };
 const noUnsolicited=async expected=>{
  // Give an unintended request a chance to enter the guard. Counts only, no logs.
  await page.waitForTimeout(350);
  assert.ok(!violation&&sent===expected,'Unsolicited or rejected request detected.');
 };
 const send=async(index,share,previous=[])=>{
  const messages=[...previous,{role:'user',content:PROMPTS[index]}];
  armed={shareProgress:share,messages};
  const responsePromise=page.waitForResponse(r=>r.url()===NUBY_ENDPOINT&&r.request().method()==='POST',{timeout:35000});
  await dialog.getByLabel('Tu mensaje').fill(PROMPTS[index]);
  await dialog.getByRole('button',{name:'Enviar',exact:true}).click();
  const response=await responsePromise;
  const result=await response.json().catch(()=>null);
  const bubbles=validateReply(response.status(),(await response.allHeaders())['cache-control'],result,share,fixture);
  await expect(dialog.getByRole('button',{name:'Enviar',exact:true})).toBeVisible({timeout:25000});
  await expect(dialog.getByLabel('Tu mensaje')).toHaveValue('');
  // Avoid printing provider text on assertion failure.
  const rendered=await journal.textContent();
  assert.ok(bubbles.every(b=>rendered.includes(b)),'Live AI reply was not rendered.');
  assert.equal(await dialog.getByRole('alert').count(),0,'Unexpected conversation error.');
  await noUnsolicited(index+1);
  await expect(dialog.getByText(fixture.xp+' XP',{exact:true}).first()).toBeVisible();
  return bubbles;
 };

 await page.goto('/organizacion?tab=habits',{waitUntil:'domcontentloaded'});
 await assertBaseline();
 const initialHistory=await historyFingerprint();
 assert.ok(historyOwnerVerified&&!violation,'Isolated owner history preflight did not pass.');
 await evolution.getByRole('button',{name:'Reflexionar'}).click();
 await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Mis metas'}).click();
 await dialog.getByRole('button',{name:'Otra pregunta'}).click();
 await noUnsolicited(0);
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 await expect(dialog.getByRole('checkbox')).not.toBeChecked();
 await noUnsolicited(0);
 await dialog.getByRole('button',{name:'Acepto conversar con IA'}).click();
 await noUnsolicited(0);

 const first=await send(0,false);
 await send(1,false,[{role:'user',content:PROMPTS[0]},{role:'assistant',content:first.join('\n')}]);
 await dialog.getByRole('checkbox',{name:/Compartir progreso/}).check();
 assert.ok(!(await journal.textContent()).includes(PROMPTS[0]),'Changing sharing must discard prior conversation.');
 await noUnsolicited(2);
 await send(2,true);
 await expect(dialog.getByText('Progreso verificado compartido.',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Volver sin IA'}).click();
 await expect(dialog.getByRole('button',{name:'Conversar con IA'})).toBeVisible();
 await noUnsolicited(3);
 await dialog.getByRole('button',{name:'Salir'}).click();
 await expect(dialog).toHaveCount(0);
 await page.reload({waitUntil:'domcontentloaded'});
 await assertBaseline();
 assert.ok(await historyFingerprint()===initialHistory,'Recent reward history changed during reflection.');
 await evolution.getByRole('button',{name:'Reflexionar'}).click();
 await expect(dialog.getByRole('button',{name:'Conversar con IA'})).toBeVisible();
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 await expect(dialog.getByRole('checkbox')).not.toBeChecked();
 await dialog.getByRole('button',{name:'Seguir sin IA'}).click();
 await dialog.getByRole('button',{name:'Salir'}).click();
 await noUnsolicited(MAX_CALLS);
});
