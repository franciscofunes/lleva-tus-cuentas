const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startNubyFixture}=require('../scripts/qa/nuby-fixture.cjs');
let server,browser;
before(async()=>{
 server=await startNubyFixture();
 browser=await chromium.launch({headless:true,...(process.env.NUBY_CHROMIUM_PATH?{executablePath:process.env.NUBY_CHROMIUM_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
});
after(async()=>{try{await browser?.close();}finally{await server?.close();}});
const response=(share=false)=>({source:'ai',mood:'curious',bubbles:['Una pausa también es avanzar.','¿Qué descubriste hoy?'],context:share?{status:'verified',progress:{xp:9999,completed:999}}:{status:'not_shared'}});
const visible=locator=>locator.waitFor({state:'visible',timeout:15000});
const absent=locator=>locator.waitFor({state:'detached',timeout:10000});
const waitFor=async(fn,timeout=10000)=>{const deadline=Date.now()+timeout;while(Date.now()<deadline){if(await fn())return;await new Promise(r=>setTimeout(r,50));}assert.fail('Timed out waiting for browser condition');};
async function fixture(t,{width=390,height=844,theme='dark',touch=true,reducedMotion='reduce',webgl=true,roam=false,deviceScaleFactor=1,fixtureServer=server}={}){
 const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor,reducedMotion,serviceWorkers:'block'});
 const page=await context.newPage();
 const state={calls:[],settled:0,blocked:[],errors:[],reply:async body=>({status:200,body:response(body.shareProgress)})};
 page.on('pageerror',e=>state.errors.push(e.message));
 // Record attempts, allow only three fixture assets and intercept the single AI endpoint.
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin===fixtureServer.origin&&req.method()==='GET'&&['/','/fixture.js','/fixture.css'].includes(url.pathname)){await route.continue();return;}
  if(url.origin===fixtureServer.origin&&req.method()==='POST'&&url.pathname==='/api/ltc/nuby-reflection'){
   const body=req.postDataJSON();
   state.calls.push({body,auth:req.headers().authorization});
   const reply=await state.reply(body);
   try{await route.fulfill({status:reply.status,contentType:'application/json',body:JSON.stringify(reply.body)});}catch(e){if(!page.isClosed()&&!/cancel|abort|invalid interception|closed/i.test(e.message))state.errors.push(e.message);}finally{state.settled++;}
   return;
  }
  // Chromium may request an implicit local favicon; no external network or writes.
  if(url.origin===fixtureServer.origin&&url.pathname==='/favicon.ico'&&req.method()==='GET'){await route.fulfill({status:204,body:''});return;}
  state.blocked.push(req.method()+' '+url.origin+url.pathname);await route.abort();
 });
 t.after(async()=>{await context.close();assert.deepEqual(state.blocked,[],'Unexpected network attempt');assert.deepEqual(state.errors,[],'Uncaught browser errors');});
 await page.goto(fixtureServer.origin+'/?theme='+theme+'&webgl='+(webgl?'on':'off')+'&roam='+(roam?'on':'off'));
 await visible(page.getByRole('button',{name:'Reflexionar'}));
 return {page,context,state,dialog:page.getByRole('dialog',{name:'Universo de Nuby'})};
}
async function assertPrivacy(page,state,companionAllowed=false){
 assert.equal(await page.getByTestId('fixture-xp').textContent(),'343 XP');
 assert.equal(await page.getByTestId('fixture-completed').textContent(),'34 desafíos');
 assert.deepEqual(await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,databases:(await indexedDB.databases()).length})),{local:0,session:0,databases:0});
 for(const call of state.calls){
  assert.equal(call.auth,'Bearer synthetic-nuby-token');
  assert.deepEqual(Object.keys(call.body).sort(),[...(companionAllowed&&call.body.companion?['companion']:[]),'consent','messages','shareProgress','topic']);
  assert.equal(call.body.consent,true);
  assert.ok(call.body.messages.length<=7);
  assert.ok(call.body.messages.reduce((sum,m)=>sum+m.content.length,0)<=6000);
  assert.ok(Buffer.byteLength(JSON.stringify(call.body),'utf8')<=10000);
 }
}
async function openAi(page,dialog){
 await page.getByRole('button',{name:'Reflexionar'}).click();
 await visible(dialog);
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 assert.equal(await dialog.getByRole('checkbox').isChecked(),false);
 await dialog.getByRole('button',{name:'Acepto conversar con IA'}).click();
}
async function send(dialog,text){
 await dialog.getByLabel('Tu mensaje').fill(text);
 await dialog.getByRole('button',{name:'Enviar',exact:true}).click();
}

for(const theme of ['light','dark'])for(const width of [360,390,1440]){
 test('layout, keyboard focus and local privacy '+theme+' '+width+'px',{timeout:30000},async t=>{
  const {page,dialog,state}=await fixture(t,{width,theme,touch:width<500,webgl:false});
  const trigger=page.getByRole('button',{name:'Reflexionar'});
  const release=page.getByRole('button',{name:'Liberar a Nuby'});
  const handle=page.locator('.ltc-nuby-handle');
  const assertCompactDock=async()=>{
   const [a,b,h,dock]=await Promise.all([release.boundingBox(),trigger.boundingBox(),handle.boundingBox(),handle.locator('..').boundingBox()]);
   assert.ok(a.width>=44&&a.height>=44&&b.width>=44&&b.height>=44,'both dock actions retain 44px targets');
   assert.ok(Math.abs(a.y-b.y)<=1&&a.x+a.width<=b.x,'dock actions share one row');
   assert.ok(b.width>a.width,'longer reflection label gets more space');
   for(const action of [release,trigger]){
    assert.equal(await action.locator('svg[aria-hidden="true"]').count(),1);
    const metrics=await action.evaluate(el=>{
     const label=el.querySelector('span'),icon=el.querySelector('svg');
     const style=getComputedStyle(el),lineHeight=parseFloat(getComputedStyle(label).lineHeight);
     const chrome=['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth','rowGap'].reduce((sum,key)=>sum+parseFloat(style[key]),0);
     return {fits:el.scrollWidth<=el.clientWidth+1&&label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1,
      height:el.getBoundingClientRect().height,labelHeight:label.getBoundingClientRect().height,lineHeight,
      maxHeight:Math.max(44,icon.getBoundingClientRect().height+2*lineHeight+chrome)};
    });
    assert.ok(metrics.fits,'dock label fits without clipping: '+JSON.stringify(metrics));
    assert.ok(metrics.labelHeight<=2*metrics.lineHeight+1,'dock label uses at most two lines: '+JSON.stringify(metrics));
    assert.ok(metrics.height<=metrics.maxHeight+1,'dock action remains compact: '+JSON.stringify(metrics));
   }
   // Measure actual rows, not an absolute dock height that depends on browser font metrics.
   assert.ok(Math.abs(h.y-dock.y)<=1&&Math.abs(a.y-(h.y+h.height)-8)<=1,
    'dock starts at creature with only the 8px row gap: '+JSON.stringify({a,h,dock}));
   assert.ok(Math.abs(dock.y+dock.height-Math.max(a.y+a.height,b.y+b.height))<=1,
    'dock ends at the action row without extra whitespace: '+JSON.stringify({a,b,dock}));
  };
  await assertCompactDock();
  // Exercise a wider/larger font in the same real layout; wrapping is allowed, clipping is not.
  const fontOverride=await page.addStyleTag({content:'.ltc-nuby-handle ~ button {font-family:monospace;font-size:14px;}'});
  await assertCompactDock();
  await fontOverride.evaluate(el=>el.remove());
  await trigger.focus();await page.keyboard.press('Enter');await visible(dialog);
  assert.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Salir');
  assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  for(const button of await dialog.getByRole('button').all()){
   const rect=await button.boundingBox();assert.ok(rect.width>=44&&rect.height>=44,'44px action target: '+await button.textContent());
  }
  await dialog.getByRole('button',{name:'Mis metas'}).click();await dialog.getByRole('button',{name:'Otra pregunta'}).click();
  assert.equal(state.calls.length,0);
  // Native top layer keeps background out of the keyboard tab cycle.
  for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.querySelector('dialog').contains(document.activeElement)||document.activeElement===document.body),true);}
  await page.keyboard.press('Escape');await absent(dialog);
  assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
  await assertPrivacy(page,state);
 });
}

test('native touch hold, launch, drag, docking and double tap',{timeout:45000},async t=>{
 const {page,context,dialog,state}=await fixture(t,{webgl:false});
 const handle=page.locator('.ltc-nuby-handle');
 assert.equal(await handle.evaluate(el=>getComputedStyle(el).touchAction),'none');
 assert.equal(await handle.evaluate(el=>getComputedStyle(el).webkitTapHighlightColor),'rgba(0, 0, 0, 0)');
 const cdp=await context.newCDPSession(page);
 const point=async loc=>{const b=await loc.boundingBox();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};};
 const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
 await touch('touchStart',await point(handle));await page.waitForTimeout(700);await touch('touchEnd');
 assert.equal(await page.getByRole('region',{name:'Nuby flotante'}).count(),0);
 await page.waitForTimeout(400);
 await touch('touchStart',await point(handle));await page.waitForTimeout(2150);
 const floating=page.getByRole('region',{name:'Nuby flotante'});await visible(floating);await touch('touchEnd');
 const launch=await floating.boundingBox(),nav=await page.getByRole('navigation',{name:'Navegación sintética'}).boundingBox();
 assert.ok(Math.abs(launch.x-12)<=2&&launch.y>400&&launch.y+launch.height<=nav.y);
 await touch('touchStart',await point(handle));
 await touch('touchMove',{x:260,y:300});await touch('touchEnd');
 const moved=await floating.boundingBox();assert.ok(moved.x>launch.x&&moved.y<launch.y);
 await touch('touchStart',await point(handle));await touch('touchMove',await point(page.locator('[data-nuby-target="dock"]')));await touch('touchEnd');
 await absent(floating);
 const p=await point(handle);await page.touchscreen.tap(p.x,p.y);await page.touchscreen.tap(p.x,p.y);
 await visible(dialog);await dialog.getByRole('button',{name:'Salir'}).click();await absent(dialog);
 assert.equal(await page.getByTestId('fixture-clicks').textContent(),'0');
 assert.equal(state.calls.length,0);await assertPrivacy(page,state);
});

test('AI consent, bounded continuity, resized viewport, privacy, opt-out and no XP mutation',{timeout:45000},async t=>{
 const {page,dialog,state}=await fixture(t,{webgl:false,height:844});
 await openAi(page,dialog);assert.equal(state.calls.length,0);
 // Resize approximates keyboard-reduced viewport; not a real Android IME.
 await page.setViewportSize({width:390,height:470});
 const input=dialog.getByLabel('Tu mensaje');await input.fill('Reflexión sintética uno.');
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'listening');
 await input.scrollIntoViewIfNeeded();
 assert.equal(await input.evaluate(el=>el.getBoundingClientRect().bottom<=window.innerHeight+1),true);
 await dialog.getByRole('button',{name:'Enviar',exact:true}).click();
 await visible(dialog.getByText('Una pausa también es avanzar.'));
 assert.equal(state.calls.length,1);assert.equal(state.calls[0].body.shareProgress,false);
 assert.equal(await dialog.locator('[data-nuby-mood]').getAttribute('data-nuby-mood'),'curious');
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'curious');
 // Switch replies to unique text to avoid ambiguous locators.
 state.reply=async()=>({status:200,body:{...response(),bubbles:['Segunda viñeta sintética']}});
 await send(dialog,'Segundo turno');await visible(dialog.getByText('Segunda viñeta sintética'));
 assert.deepEqual(state.calls[1].body.messages.map(m=>m.role),['user','assistant','user']);
 await dialog.getByRole('checkbox').check();assert.equal(await dialog.getByText('Segunda viñeta sintética').count(),0);
 state.reply=async()=>({status:200,body:response(true)});
 await send(dialog,'Con progreso');await visible(dialog.getByText('Progreso verificado compartido.'));
 assert.equal(state.calls[2].body.shareProgress,true);assert.equal(state.calls[2].body.messages.length,1);
 await assertPrivacy(page,state);assert.equal(await dialog.getByText('343 XP',{exact:true}).count(),1);
 await dialog.getByRole('button',{name:'Volver sin IA'}).click();assert.equal(await dialog.getByText('Con progreso',{exact:true}).count(),0);
 await dialog.getByRole('button',{name:'Salir'}).click();await absent(dialog);
 await openAi(page,dialog);assert.equal(await dialog.getByLabel('Tu mensaje').inputValue(),'');
 assert.equal(await dialog.getByRole('checkbox').isChecked(),false);assert.equal(state.calls.length,3);
 await assertPrivacy(page,state);
});

test('provider failure, retry, cancel, account switch and stale response isolation',{timeout:45000},async t=>{
 const {page,dialog,state}=await fixture(t,{webgl:false});
 await openAi(page,dialog);
 state.reply=async()=>({status:503,body:{source:'unavailable'}});
 await send(dialog,'Borrador sintético');await visible(dialog.getByRole('alert'));
 assert.equal(await dialog.getByLabel('Tu mensaje').inputValue(),'Borrador sintético');
 let release;
 state.reply=()=>new Promise(resolve=>{release=resolve;});
 await dialog.getByRole('button',{name:'Reintentar'}).click();
 await waitFor(()=>state.calls.length===2&&!!release);
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'processing');
 assert.deepEqual(state.calls[0].body,state.calls[1].body);
 await dialog.getByRole('button',{name:'Cancelar respuesta'}).click();
 release({status:200,body:response()});
 await waitFor(()=>state.settled>=2);
 assert.equal(state.calls.length,2,'Cancel must not submit the form again');
 assert.equal(await dialog.getByLabel('Tu mensaje').inputValue(),'Borrador sintético');
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'listening');
 assert.equal(await dialog.getByText('Una pausa también es avanzar.').count(),0);
 release=null;await dialog.getByRole('button',{name:'Enviar',exact:true}).click();
 await waitFor(()=>state.calls.length===3&&!!release);
 await page.evaluate(()=>window.nubyFixture.switchOwner());await absent(dialog);
 release({status:200,body:response()});
 await waitFor(()=>state.settled>=3);
 await openAi(page,dialog);
 assert.equal(await dialog.getByLabel('Tu mensaje').inputValue(),'');
 assert.equal(await dialog.getByText('Una pausa también es avanzar.').count(),0);
 assert.equal(state.calls.length,3);await assertPrivacy(page,state);
});

test('real WebGL renderer identity, pause/resume, disposal and reduced motion',{timeout:60000},async t=>{
 // Instrument the actual WebGL draw calls, not mocked Three.js.
 const {page,dialog,state}=await fixture(t,{width:1440,touch:false,reducedMotion:'no-preference'});
 const dock=page.locator('.ltc-nuby-handle canvas');await visible(dock);
 await dock.evaluate(el=>{window.qaDockCanvas=el;});
 await page.getByRole('button',{name:'Liberar a Nuby'}).click();
 assert.equal(await dock.evaluate(el=>el===window.qaDockCanvas),true);
 await page.getByRole('button',{name:'Volver a colocar a Nuby'}).click();
 await page.evaluate(()=>{
  const counts=new WeakMap();
  window.qaDraws=canvas=>counts.get(canvas)||0;
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const original=WebGL2RenderingContext.prototype[name];
   WebGL2RenderingContext.prototype[name]=function(...args){counts.set(this.canvas,(counts.get(this.canvas)||0)+1);return original.apply(this,args);};
  }
 });
 await waitFor(async()=>await dock.evaluate(el=>window.qaDraws(el))>0);
 const portrait=page.locator('.ltc-nuby-handle [data-nuby-portrait]');
 const bounds=await portrait.boundingBox();
 await page.mouse.move(bounds.x+8,bounds.y+15);
 await page.waitForTimeout(250);
 await page.mouse.move(bounds.x+bounds.width-8,bounds.y+15);
 assert.equal(await dock.evaluate(el=>el===window.qaDockCanvas),true);
 await page.mouse.move(0,0);
 await page.getByRole('button',{name:'Reflexionar'}).click();const scene=dialog.locator('canvas');await visible(scene);
 await waitFor(async()=>await scene.evaluate(el=>window.qaDraws(el))>0);
 await scene.evaluate(el=>{window.qaComicCanvas=el;});
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 await dialog.getByRole('button',{name:'Acepto conversar con IA'}).click();
 await dialog.getByLabel('Tu mensaje').fill('Estoy reflexionando.');
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'listening');
 assert.equal(await scene.evaluate(el=>el===window.qaComicCanvas),true);
 assert.equal(state.calls.length,0);
 await dialog.getByRole('button',{name:'Volver sin IA'}).click();
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'calm');
 const paused=await dock.evaluate(el=>window.qaDraws(el));
 await page.waitForTimeout(350);assert.equal(await dock.evaluate(el=>window.qaDraws(el)),paused);
 await dialog.getByRole('button',{name:'Salir'}).click();await absent(dialog);
 assert.equal(await dock.evaluate(el=>el===window.qaDockCanvas),true);
 await waitFor(async()=>await dock.evaluate(el=>window.qaDraws(el))>paused);
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(250);
 const still=await dock.evaluate(el=>window.qaDraws(el));await portrait.hover();await page.mouse.move(0,0);await page.waitForTimeout(350);
 assert.equal(await dock.evaluate(el=>window.qaDraws(el)),still);
 await page.getByRole('button',{name:'Reflexionar'}).click();await visible(dialog);await visible(dialog.locator('canvas'));
 assert.equal(await dialog.locator('[class*="animate-nuby-drift"]').evaluate(el=>getComputedStyle(el).animationName),'none');
 await dialog.getByRole('button',{name:'Salir'}).click();await absent(dialog);
 await page.evaluate(()=>window.nubyFixture.unmount());await absent(dock);
 assert.equal(await page.locator('canvas').count(),0);assert.equal(state.calls.length,0);
 await assertPrivacy(page,state);
});

test('guided mobile universe fills the scene; long chat scrolls inside without violet bars',{timeout:45000},async t=>{
 const {page,dialog,state}=await fixture(t,{width:360,height:844,webgl:false});
 await page.getByRole('button',{name:'Reflexionar'}).click();await visible(dialog);
 const scroll=dialog.locator('.ltc-nuby-scroll');
 const measure=()=>dialog.evaluate(el=>{
  const area=el.querySelector('.ltc-nuby-scroll'),panel=el.firstElementChild;
  return {outerX:el.scrollWidth-el.clientWidth,innerX:area.scrollWidth-area.clientWidth,
   outerY:el.scrollHeight-el.clientHeight,innerY:area.scrollHeight-area.clientHeight,
   bar:getComputedStyle(area).scrollbarWidth,panelHeight:panel.getBoundingClientRect().height,
   viewport:el.clientHeight,footerBottom:Array.from(el.querySelectorAll('p')).find(p=>p.textContent.startsWith('Reflexiones guiadas'))?.getBoundingClientRect().bottom,panelBottom:panel.getBoundingClientRect().bottom,rootLock:getComputedStyle(document.documentElement).overflowY,
   bodyLock:getComputedStyle(document.body).overflowY};
 });
 const short=await measure();
 assert.ok(short.outerX<=1&&short.innerX<=1&&short.outerY<=1);
 assert.ok(short.panelHeight>=short.viewport-20,'The mobile scene should use the available viewport');
 assert.ok(short.innerY<=1,'Guided content fits without needless scrolling');
 assert.ok(short.panelBottom-short.footerBottom<=24,'The bottom actions and disclosure use the available height');
 assert.equal(short.bar,'none');assert.equal(short.rootLock,'hidden');assert.equal(short.bodyLock,'hidden');
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 await dialog.getByRole('button',{name:'Acepto conversar con IA'}).click();
 state.reply=async()=>({status:200,body:{...response(),bubbles:['a'.repeat(300),'b'.repeat(300),'c'.repeat(300)]}});
 await send(dialog,'z'.repeat(1100));await waitFor(async()=> (await dialog.textContent()).includes('c'.repeat(300)));
 await page.setViewportSize({width:360,height:470});
 const long=await measure();
 assert.ok(long.outerX<=1&&long.innerX<=1&&long.outerY<=1);
 assert.ok(long.innerY>100);assert.equal(long.bar,'none');
 await scroll.evaluate(el=>{el.scrollTop=0;});
 const header=await dialog.getByRole('button',{name:'Salir'}).boundingBox();
 await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight;});
 assert.ok(await scroll.evaluate(el=>el.scrollTop)>0);
 assert.deepEqual(await dialog.getByRole('button',{name:'Salir'}).boundingBox(),header);
 await dialog.getByLabel('Tu mensaje').scrollIntoViewIfNeeded();
 assert.ok(await dialog.getByLabel('Tu mensaje').evaluate(el=>el.getBoundingClientRect().bottom<=window.innerHeight+1));
 await assertPrivacy(page,state);
 await dialog.getByRole('button',{name:'Salir'}).click();await absent(dialog);
 assert.notEqual(await page.evaluate(()=>document.documentElement.style.overflow),'hidden');
});

test('confirmed stage evolution retains real canvas, never replays, and respects reduced motion',{timeout:45000},async t=>{
 const {page,state}=await fixture(t,{reducedMotion:'no-preference'});
 const dock=page.locator('.ltc-nuby-handle canvas');await visible(dock);
 await dock.evaluate(el=>{window.qaEvolutionCanvas=el;});
 await page.evaluate(()=>window.nubyFixture.setProgress(800));
 await waitFor(async()=>await dock.getAttribute('data-nuby-evolving')==='true');
 assert.equal(await dock.getAttribute('data-nuby-stage'),'3');
 assert.equal(await dock.evaluate(el=>el===window.qaEvolutionCanvas),true);
 await waitFor(async()=>await dock.getAttribute('data-nuby-evolving')==='false',15000);
 await page.evaluate(()=>window.nubyFixture.setProgress(343));
 await waitFor(async()=>await dock.getAttribute('data-nuby-stage')==='2');
 await page.evaluate(()=>window.nubyFixture.setProgress(800));
 await waitFor(async()=>await dock.getAttribute('data-nuby-stage')==='3');
 assert.equal(await dock.getAttribute('data-nuby-evolving'),'false');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>window.nubyFixture.setProgress(1800));
 await waitFor(async()=>await dock.getAttribute('data-nuby-stage')==='4');
 assert.equal(await dock.getAttribute('data-nuby-evolving'),'false');
 assert.equal(await dock.evaluate(el=>el===window.qaEvolutionCanvas),true);
 assert.equal(await page.getByTestId('fixture-xp').textContent(),'1800 XP');
 await page.evaluate(()=>window.nubyFixture.setProgress(343));
 await waitFor(async()=>await dock.getAttribute('data-nuby-stage')==='2');
 assert.equal(state.calls.length,0);await assertPrivacy(page,state);
});

test('opt-in exploration visits nearby planner surfaces only, stops on input, and cannot mutate XP',{timeout:45000},async t=>{
 const {page,state}=await fixture(t,{roam:true,reducedMotion:'no-preference'});
 await page.getByRole('button',{name:'Liberar a Nuby'}).click();
 const float=page.getByRole('region',{name:'Nuby flotante'});
 const start=await float.boundingBox();
 const explore=page.getByRole('button',{name:'Explorar con Nuby'});
 await explore.click();
 await visible(page.getByRole('status').filter({hasText:'Un paso ya cuenta'}));
 await waitFor(async()=>{const r=await float.boundingBox();return Math.hypot(r.x-start.x,r.y-start.y)>16;});
 assert.equal(await page.getByTestId('fixture-clicks').textContent(),'0');
 await page.getByRole('button',{name:'Hábito sintético',exact:true}).click();
 await visible(explore);
 assert.equal(await explore.getAttribute('aria-pressed'),'false');
 assert.equal(await page.getByTestId('fixture-clicks').textContent(),'1');
 await page.emulateMedia({reducedMotion:'reduce'});
 const before=await float.boundingBox();
 await explore.click();
 await visible(page.getByRole('status').filter({hasText:/Lo que hiciste hoy merece una pausa|La constancia también puede ser amable/}));
 await visible(explore);
 const after=await float.boundingBox();
 assert.equal(after.x,before.x);assert.equal(after.y,before.y);
 assert.equal(state.calls.length,0);await assertPrivacy(page,state);
});


test('native mobile hold with WebGL and finger drift survives pointer cancellation but not touch cancellation',{timeout:45000},async t=>{
 const {page,context,state}=await fixture(t,{width:360,webgl:true,reducedMotion:'no-preference'});
 const handle=page.locator('.ltc-nuby-handle');await visible(handle.locator('canvas'));
 const cdp=await context.newCDPSession(page);
 const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
 const point=async()=>{const b=await handle.boundingBox();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};};
 const floating=page.getByRole('region',{name:'Nuby flotante'});
 await handle.evaluate(el=>el.addEventListener('pointerdown',e=>{window.qaHoldPointerId=e.pointerId;}));
 let p=await point();await touch('touchStart',p);await page.waitForTimeout(600);await touch('touchCancel');
 await page.waitForTimeout(1650);assert.equal(await floating.count(),0);
 p=await point();await touch('touchStart',p);await page.waitForTimeout(600);
 await touch('touchMove',{x:p.x+15,y:p.y+8});
 // Reproduce a browser's competing pointer cancellation while the touch is still down.
 await handle.evaluate(el=>el.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:window.qaHoldPointerId,pointerType:'touch'})));
 await page.waitForTimeout(1500);await visible(floating);
 await touch('touchEnd');await page.waitForTimeout(600);
 assert.equal(await floating.count(),1);assert.equal(await floating.locator('canvas').count(),1);
 assert.equal(await page.getByTestId('fixture-clicks').textContent(),'0');
 assert.equal(state.calls.length,0);await assertPrivacy(page,state);
});


for(const theme of ['light','dark'])test('guided universe viewport composition '+theme,{timeout:30000},async t=>{
 const {page,dialog,state}=await fixture(t,{width:390,height:800,theme,webgl:false});
 await page.getByRole('button',{name:'Reflexionar'}).click();await visible(dialog);
 const measure=()=>dialog.evaluate(el=>{
  const panel=el.firstElementChild,area=el.querySelector('.ltc-nuby-scroll'),hero=el.querySelector('.ltc-nuby-hero');
  const rect=n=>n.getBoundingClientRect();
  return {top:rect(panel).top,bottom:rect(panel).bottom,viewport:rect(el).height,height:rect(panel).height,
   flow:getComputedStyle(hero).flexDirection,scrollY:area.scrollHeight-area.clientHeight,scrollX:area.scrollWidth-area.clientWidth};
 });
 let m=await measure();assert.ok(m.viewport-m.bottom<=12);assert.equal(m.flow,'column');assert.ok(m.scrollY<=1&&m.scrollX<=1);
 await page.setViewportSize({width:360,height:640});
 m=await measure();assert.equal(m.flow,'row');assert.ok(m.viewport-m.bottom<=12&&m.scrollX<=1);
 await page.setViewportSize({width:1440,height:900});
 m=await measure();assert.ok(Math.abs(m.top-(m.viewport-m.bottom))<=2);assert.ok(m.height<m.viewport-80&&m.scrollY<=1&&m.scrollX<=1);
 assert.equal(state.calls.length,0);await assertPrivacy(page,state);
});

test('adaptive WebGL budget lowers drawing resolution and particles without replacing Nuby, then idles offscreen',{timeout:45000},async t=>{
 const {page,state}=await fixture(t,{width:390,touch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
 const dock=page.locator('.ltc-nuby-handle canvas');await visible(dock);
 const getBudget=()=>dock.evaluate(el=>({quality:el.dataset.nubyQuality,particles:Number(el.dataset.nubyParticles),width:el.width,height:el.height,stage:el.dataset.nubyStage,css:el.getBoundingClientRect().width}));
 const initial=await getBudget();
 assert.equal(initial.quality,'balanced');assert.equal(initial.width,140);assert.equal(initial.particles,6);
 assert.equal(initial.css,112);assert.equal(initial.stage,'2');
 await dock.evaluate(el=>{
  window.qaBudgetCanvas=el;window.qaBudgetDraws=0;window.qaBudgetSlow=true;
  const original=WebGL2RenderingContext.prototype.clear;
  WebGL2RenderingContext.prototype.clear=function(...args){
   if(this.canvas===window.qaBudgetCanvas){
    window.qaBudgetDraws++;
    if(window.qaBudgetSlow){const until=performance.now()+15;while(performance.now()<until){}}
   }
   return original.apply(this,args);
  };
 });
 await page.emulateMedia({reducedMotion:'no-preference'});
 await waitFor(async()=> (await getBudget()).quality==='economy',15000);
 const economy=await getBudget();
 assert.equal(economy.width,112);assert.equal(economy.height,125);assert.equal(economy.particles,4);
 assert.equal(economy.stage,initial.stage);assert.equal(economy.css,initial.css);
 assert.equal(await dock.evaluate(el=>el===window.qaBudgetCanvas),true);
 await page.evaluate(()=>{window.qaBudgetSlow=false;});
 const before=await page.evaluate(()=>window.qaBudgetDraws);
 await page.waitForTimeout(1000);
 const draws=await page.evaluate(()=>window.qaBudgetDraws)-before;
 assert.ok(draws>0&&draws<=25,'economy draw count over one second: '+draws);
 const handle=page.locator('.ltc-nuby-handle');
 await handle.evaluate(el=>{el.style.transform='translateY(3000px)';});
 await page.waitForTimeout(300);
 const off=await page.evaluate(()=>window.qaBudgetDraws);
 await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.qaBudgetDraws),off);
 await handle.evaluate(el=>{el.style.transform='';});
 await waitFor(async()=>await page.evaluate(()=>window.qaBudgetDraws)>off);
 assert.equal(await dock.evaluate(el=>el===window.qaBudgetCanvas),true);
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(250);
 const still=await page.evaluate(()=>window.qaBudgetDraws);
 await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>window.qaBudgetDraws),still);
 await page.evaluate(()=>window.nubyFixture.unmount());await absent(dock);
 assert.equal(await page.locator('canvas').count(),0);
 assert.equal(state.calls.length,0);await assertPrivacy(page,state);
});

test('consented private memories CRUD, reopen, owner switch and no AI or XP writes',{timeout:45000},async t=>{
 const {page,dialog,state}=await fixture(t,{webgl:false});
 await page.getByRole('button',{name:'Reflexionar'}).click();
 await dialog.getByRole('button',{name:'Mis recuerdos',exact:true}).click();
 assert.equal(await dialog.getByLabel('Recuerdo',{exact:true}).count(),0);
 await dialog.getByRole('button',{name:'Acepto abrir mis recuerdos'}).click();
 await visible(dialog.getByText('Todavía no guardaste recuerdos.'));
 await dialog.getByLabel('Recuerdo',{exact:true}).fill('Aprendizaje de prueba');
 await dialog.getByRole('button',{name:'Guardar recuerdo'}).click();
 await visible(dialog.locator('article').getByText('Aprendizaje de prueba',{exact:true}));
 await dialog.getByRole('button',{name:'Editar recuerdo'}).click();
 await dialog.getByLabel('Recuerdo',{exact:true}).fill('Meta de prueba');
 await dialog.getByRole('button',{name:'Guardar recuerdo'}).click();
 await visible(dialog.locator('article').getByText('Meta de prueba',{exact:true}));
 await dialog.getByRole('button',{name:'Cerrar cuaderno'}).click();
 assert.equal(await dialog.locator('article').getByText('Meta de prueba',{exact:true}).count(),0);
 await dialog.getByRole('button',{name:'Acepto abrir mis recuerdos'}).click();
 await visible(dialog.locator('article').getByText('Meta de prueba',{exact:true}));
 await dialog.getByRole('button',{name:'Eliminar recuerdo',exact:true}).click();
 await dialog.getByRole('button',{name:'Confirmar eliminación'}).click();
 await visible(dialog.getByText('Todavía no guardaste recuerdos.'));
 await dialog.getByLabel('Recuerdo',{exact:true}).fill('Solo cuenta A');
 await dialog.getByRole('button',{name:'Guardar recuerdo'}).click();
 await visible(dialog.locator('article').getByText('Solo cuenta A',{exact:true}));
 await page.evaluate(()=>window.nubyFixture.switchOwner());
 await absent(dialog);
 await page.getByRole('button',{name:'Reflexionar'}).click();
 await dialog.getByRole('button',{name:'Mis recuerdos',exact:true}).click();
 await dialog.getByRole('button',{name:'Acepto abrir mis recuerdos'}).click();
 await visible(dialog.getByText('Todavía no guardaste recuerdos.'));
 assert.equal(await dialog.locator('article').getByText('Solo cuenta A',{exact:true}).count(),0);
 assert.equal(state.calls.length,0);
 await assertPrivacy(page,state);
});

test('contextual memory consent, selected refs only, revoke and clean next conversation',{timeout:45000},async t=>{
 const contextual=await startNubyFixture({contextualMemory:true});t.after(()=>contextual.close());
 const {page,dialog,state}=await fixture(t,{width:390,webgl:false,fixtureServer:contextual});
 await page.getByRole('button',{name:'Reflexionar'}).click();
 await dialog.getByRole('button',{name:'Mis recuerdos',exact:true}).click();
 await dialog.getByRole('button',{name:'Acepto abrir mis recuerdos'}).click();
 await visible(dialog.getByText('Todavía no guardaste recuerdos.'));
 await dialog.getByLabel('Recuerdo',{exact:true}).fill('Nota sintética elegida');
 await dialog.getByRole('button',{name:'Guardar recuerdo'}).click();
 await visible(dialog.locator('article').getByText('Nota sintética elegida',{exact:true}));
 await dialog.getByRole('button',{name:'Volver a Nuby'}).click();
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 await dialog.getByRole('button',{name:'Acepto conversar con IA'}).click();
 await dialog.getByRole('button',{name:'Elegir recuerdos para la IA'}).click();
 assert.equal(await dialog.getByText('Nota sintética elegida').count(),0);
 await dialog.getByRole('button',{name:'Acepto revisar mis recuerdos'}).click();
 await dialog.getByRole('checkbox',{name:/Nota sintética elegida/}).check();
 assert.equal(state.calls.length,0);
 await dialog.getByRole('button',{name:'Compartir selección (1/3)'}).click();
 assert.equal(await dialog.getByText('Nota sintética elegida').count(),0);
 state.reply=async body=>({status:200,body:{...response(body.shareProgress),...(body.memorySelection?{memoryContext:'shared'}:{})}});
 await send(dialog,'¿Cómo sigo?');await waitFor(()=>state.calls.length===1);await visible(dialog.getByText(response().bubbles[0]));
 assert.equal(state.calls.length,1);const first=state.calls[0].body;
 assert.equal(first.memorySelection.consent,true);assert.equal(first.memorySelection.records.length,1);
 assert.deepEqual(Object.keys(first.memorySelection.records[0]).sort(),['revision','slot']);
 assert.ok(!JSON.stringify(first).includes('Nota sintética elegida'));
 await dialog.getByRole('button',{name:'Dejar de compartir recuerdos'}).click();
 assert.equal(await dialog.getByText(response().bubbles[0]).count(),0);
 await send(dialog,'Sin recuerdos');await waitFor(()=>state.calls.length===2);await visible(dialog.getByText(response().bubbles[0]));
 assert.equal(state.calls.length,2);assert.equal(state.calls[1].body.memorySelection,undefined);
 assert.deepEqual(state.calls[1].body.messages,[{role:'user',content:'Sin recuerdos'}]);
 assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
 assert.equal(await page.getByTestId('fixture-xp').textContent(),'343 XP');
 assert.equal(await page.getByTestId('fixture-completed').textContent(),'34 desafíos');
 assert.deepEqual(await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,databases:(await indexedDB.databases()).length})),{local:0,session:0,databases:0});
});

test('N5.6 rotates original guided questions offline, then acknowledges a validated reply on the same canvas', {timeout:60000},async t=>{
 const {page,dialog,state}=await fixture(t,{width:1440,height:1050,touch:false,webgl:true,reducedMotion:'no-preference'});
 await page.getByRole('button',{name:'Reflexionar'}).click();await visible(dialog);
 const text=()=>dialog.locator('[aria-live="polite"]').first().textContent();
 const first=await text(),seen=new Set([first]);
 for(let i=0;i<3;i++){await dialog.getByRole('button',{name:'Otra pregunta'}).click();seen.add(await text());}
 assert.equal(seen.size,4);
 await dialog.getByRole('button',{name:'Otra pregunta'}).click();assert.equal(await text(),first);
 assert.equal(state.calls.length,0);
 const canvas=dialog.locator('canvas');await visible(canvas);
 await canvas.evaluate(el=>{
  window.qaN56Canvas=el;window.qaN56Reactions=[];
  new MutationObserver(records=>{for(const r of records)window.qaN56Reactions.push(r.oldValue);window.qaN56Reactions.push(el.dataset.nubyReacting);}).observe(el,{attributes:true,attributeFilter:['data-nuby-reacting'],attributeOldValue:true});
 });
 await dialog.getByRole('button',{name:'Conversar con IA'}).click();
 await dialog.getByRole('button',{name:'Acepto conversar con IA'}).click();
 let deliver;
 state.reply=()=>new Promise(resolve=>{deliver=resolve;});
 await send(dialog,'Un logro de prueba.');
 await waitFor(()=>state.calls.length===1&&!!deliver);
 // The live canvas drifts continuously; Playwright's stable-element action would time out.
 await canvas.evaluate(el=>el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'}));
 await waitFor(()=>canvas.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('.ltc-nuby-scroll').getBoundingClientRect();return r.bottom>Math.max(0,p.top)&&r.top<Math.min(innerHeight,p.bottom);}));
 deliver({status:200,body:{...response(),mood:'warm',bubbles:['Un paso pequeño también merece atención.']}});
 await visible(dialog.locator('[aria-label="Viñetas de la conversación"]').getByText('Un paso pequeño también merece atención.'));
 await waitFor(()=>page.evaluate(()=>window.qaN56Reactions.includes('true')),15000);
 await waitFor(async()=>await canvas.getAttribute('data-nuby-reacting')==='false',15000);
 assert.equal(await canvas.evaluate(el=>el===window.qaN56Canvas),true);
 assert.equal(await dialog.locator('[data-nuby-expression]').getAttribute('data-nuby-expression'),'warm');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>{window.qaN56Reactions.length=0;});
 state.reply=async()=>({status:200,body:{...response(),mood:'thoughtful',bubbles:['Otra reflexión de prueba.']}});
 await send(dialog,'Otra idea.');
 await visible(dialog.getByText('Otra reflexión de prueba.'));
 await waitFor(async()=>await canvas.getAttribute('data-nuby-reacting')==='false');
 assert.equal(await canvas.evaluate(el=>el===window.qaN56Canvas),true);
 assert.equal(await page.evaluate(()=>window.qaN56Reactions.includes('true')),false,'Reduced motion must not replay the response gesture');
 assert.equal(state.calls.length,2);await assertPrivacy(page,state);
});

test('N6a opt-in companion at mobile width previews exact local scope, revokes changed snapshot and preserves XP', {timeout:45000},async t=>{
 const {page,dialog,state}=await fixture(t,{width:390,webgl:false});
 await openAi(page,dialog);
 await dialog.getByRole('button',{name:'Acompañamiento',exact:true}).click();
 await dialog.getByRole('button',{name:'Hábitos de hoy',exact:true}).click();
 assert.equal(await dialog.getByText(/Estado a compartir/).count(),0);
 await dialog.getByRole('button',{name:'Incluir estado de hoy'}).click();
 await visible(dialog.getByText(/Estado a compartir: Hay hábitos realizados y otros pendientes/));
 assert.equal(state.calls.length,0);
 await dialog.getByRole('button',{name:'Autorizar acompañamiento'}).click();
 assert.equal(state.calls.length,0);
 await send(dialog,'Paso sintético');
 await visible(dialog.getByText(response().bubbles[0]));
 assert.deepEqual(state.calls[0].body.companion,{consent:true,focus:'habits',habitState:'partial'});
 assert.ok(!JSON.stringify(state.calls[0].body).includes('2027-01-02'));
 await page.evaluate(()=>window.nubyFixture.setHabitState('complete'));
 await visible(dialog.getByText(/El estado de tus hábitos cambió/));
 assert.equal(await dialog.getByText(response().bubbles[0]).count(),0);
 await send(dialog,'Sin estado');
 await visible(dialog.getByText(response().bubbles[0]));
 assert.equal(state.calls[1].body.companion,undefined);
 assert.deepEqual(state.calls[1].body.messages,[{role:'user',content:'Sin estado'}]);
 assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
 assert.equal(await page.getByTestId('fixture-clicks').textContent(),'0');
 assert.equal(state.calls.length,2);await assertPrivacy(page,state,true);
});
