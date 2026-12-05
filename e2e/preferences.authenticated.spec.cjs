const {test,expect}=require('@playwright/test');
for(const width of [320,390,430,1440,1728]){
 test('account and preferences targets '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.goto('/organizacion');
  await page.getByRole('button',{name:'Abrir menú de cuenta'}).click();
  const menu=page.getByRole('menu',{name:'Menú de cuenta'});
  await expect(menu).toBeVisible();
  for(const item of await menu.getByRole('menuitem').all()){
   const rect=await item.boundingBox();expect(rect.height).toBeGreaterThanOrEqual(48);expect(rect.x).toBeGreaterThanOrEqual(0);expect(rect.x+rect.width).toBeLessThanOrEqual(width+1);
  }
  await menu.getByRole('menuitem',{name:'Preferencias'}).click();
  await expect(page.getByRole('heading',{name:'Preferencias',exact:true})).toBeVisible();
  await expect(page.getByRole('switch',{name:'Sugerencias de movimientos'})).toBeVisible();
  await expect(page.getByRole('switch',{name:'Frase personalizada'})).toBeVisible();
  for(const label of await page.locator('#user-preferences label:has([role="switch"])').all())expect((await label.boundingBox()).height).toBeGreaterThanOrEqual(56);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await expect(page.getByRole('link',{name:/Frase por notificación/})).toHaveAttribute('href','/notificaciones#daily-quote');
 });
}
