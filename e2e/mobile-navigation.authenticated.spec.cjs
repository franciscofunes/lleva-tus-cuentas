const {test,expect}=require('@playwright/test');
for(const width of [320,360,390,430]){
 test('mobile navigation '+width+'px: targets, routes and no overlaps',async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.goto('/organizacion');
  const dock=page.locator('.ltc-mobile-nav');
  await expect(dock).toBeVisible();
  await expect(dock.getByRole('link',{name:'Inicio'})).toHaveAttribute('aria-current','page');
  const quote=page.getByRole('heading',{name:'Frase del día'}),tabs=page.getByRole('navigation',{name:'Secciones de tu agenda'});
  await expect(quote).toBeVisible();await expect(tabs).toBeVisible();
  expect((await quote.boundingBox()).y).toBeLessThan((await tabs.boundingBox()).y);
  const more=tabs.getByRole('button',{name:'Más secciones'});
  await expect(more).toBeVisible();
  await expect(tabs.getByRole('button')).toHaveCount(4);
  const initial=await tabs.boundingBox();
  expect(initial.height).toBeLessThanOrEqual(60);
  for(const button of await tabs.getByRole('button').all()){
   const rect=await button.boundingBox();
   expect(rect.height).toBeGreaterThanOrEqual(44);expect(rect.width).toBeGreaterThanOrEqual(44);
   expect(await button.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await expect(button.locator('svg')).toBeVisible();
  }
  for(const name of ['Hábitos','Diario','Metas','Ideas']){
   await tabs.getByRole('button',{name:/Más secciones/}).click();
   await tabs.getByRole('button',{name,exact:true}).click();
   await expect(tabs.getByRole('button',{name:'Más secciones, actual: '+name})).toHaveAttribute('aria-expanded','false');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
  await tabs.getByRole('button',{name:'Recordatorios',exact:true}).click();
  await expect(tabs.getByRole('button',{name:'Recordatorios',exact:true})).toHaveAttribute('aria-pressed','true');
  await tabs.getByRole('button',{name:'Mi día',exact:true}).click();
  for(const link of await dock.getByRole('link').all()){
   const rect=await link.boundingBox();expect(rect.width).toBeGreaterThanOrEqual(44);expect(rect.height).toBeGreaterThanOrEqual(44);
   expect(await link.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  for(const [name,path] of [['Movimientos · Transacciones','/transacciones'],['Portfolio','/portfolio'],['Bancos','/bancos'],['Inicio','/organizacion']]){
   const link=dock.getByRole('link',{name});await link.click();await expect(page).toHaveURL(new RegExp(path+'$'));await expect(link).toHaveAttribute('aria-current','page');
   const fab=page.getByRole('button',{name:'Abrir acciones rápidas'});
   if(await fab.isVisible()){const a=await fab.boundingBox(),b=await dock.boundingBox();expect(a.y+a.height).toBeLessThanOrEqual(b.y);}
  }
  await page.getByRole('button',{name:'Abrir acciones rápidas'}).click();
  await page.locator('#ltc-floating-actions').getByRole('button',{name:/^Nueva tarea Algo por hacer$/}).click();
  await expect(page.getByRole('dialog',{name:'Nueva tarea'})).toBeVisible();await expect(dock).toBeHidden();
  await page.getByRole('dialog',{name:'Nueva tarea'}).getByRole('button',{name:'Cerrar',exact:true}).click();await expect(dock).toBeVisible();
 });
}
test('desktop retains top navigation and no mobile dock',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/organizacion');
 await expect(page.locator('.ltc-mobile-nav')).toBeHidden();
 const tabs=page.getByRole('navigation',{name:'Secciones de tu agenda'});
 await expect(tabs.getByRole('button')).toHaveCount(7);
 await expect(tabs.getByRole('button',{name:/Más secciones/})).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Módulos de LTC'}).getByRole('link',{name:'Inicio'})).toBeVisible();
});
