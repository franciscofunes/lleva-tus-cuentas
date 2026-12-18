const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const postcss = require('postcss');
const tailwind = require('tailwindcss');
const autoprefixer = require('autoprefixer');
const tailwindConfig = require('../tailwind.config');
const origin = 'http://ltc-fixture.invalid';
const fixture = path.resolve(__dirname, 'fixtures/lita-experience.jsx');
let js, css;
test.beforeAll(async () => {
 const bundle = await esbuild.build({
  entryPoints: [fixture], bundle: true, write: false, metafile: true, loader: { '.js': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{ name: 'synthetic-habit-service', setup(build) {
   build.onResolve({ filter: /^\.\.\/services\/habitChallengeService$/ }, () =>
    ({ path: path.resolve(__dirname, 'fixtures/lita-experience-service.js') }));
  } }],
 });
 const inputs = Object.keys(bundle.metafile.inputs);
 expect(inputs.some(file => /(?:^|\/)(?:firebase|@firebase)\/|\/src\/services\/habitChallengeService\.js$/.test('/' + file))).toBe(false);
 expect(inputs.some(file => file.endsWith('lita-experience-service.js'))).toBe(true);
 js = bundle.outputFiles[0].text;
 const source = readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8');
 const root = postcss.parse(source);
 // Remove external font imports, keeping actual application styles and Tailwind config.
 root.walkAtRules('import', rule => { if (/fonts\.googleapis\.com/.test(rule.params)) rule.remove(); });
 css = (await postcss([tailwind({ ...tailwindConfig, content: [...tailwindConfig.content, fixture] }), autoprefixer()])
  .process(root, { from: path.resolve(__dirname, '../src/index.css') })).css;
});
const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>';
async function mount(page, context, theme, viewport) {
 const unexpected = [], errors = [];
 await context.route('**/*', async route => {
  const url = route.request().url();
  const type = url === origin + '/' ? 'html' : url === origin + '/styles.css' ? 'css' : url === origin + '/fixture.js' ? 'js' : null;
  if (!type) { unexpected.push(url); await route.abort(); return; }
  await route.fulfill({ status: 200, contentType: { html: 'text/html', css: 'text/css', js: 'application/javascript' }[type],
   body: { html, css, js }[type],
   headers: { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src 'self' data:; base-uri 'none'; form-action 'none'" } });
 });
 page.on('pageerror', error => errors.push(error.message));
 await page.setViewportSize(viewport);
 await page.addInitScript(value => localStorage.setItem('theme', value), theme);
 await page.goto(origin + '/');
 await expect(page.getByRole('heading', { name: 'Lita · datos de prueba' })).toBeVisible();
 await expect(page.locator('html')).toHaveClass(theme);
 return () => { expect(unexpected).toEqual([]); expect(errors).toEqual([]); };
}
async function inspect(dialog, page, theme) {
 await expect(dialog).toBeVisible();
 await expect.poll(() => dialog.evaluate(el => Number(getComputedStyle(el).opacity))).toBe(1);
 const bounds = await dialog.boundingBox(), viewport = page.viewportSize();
 expect(bounds.x).toBeGreaterThanOrEqual(-1);
 expect(bounds.y).toBeGreaterThanOrEqual(-1);
 expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
 expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
 const target = await dialog.getByRole('button', { name: 'Cerrar', exact: true }).boundingBox();
 expect(target.width).toBeGreaterThanOrEqual(44);
 expect(target.height).toBeGreaterThanOrEqual(44);
 expect(await dialog.locator('.overflow-y-auto').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
 expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);
 const { fg, bg } = await dialog.evaluate(el => {
  const style = getComputedStyle(el);
  return { fg: style.color, bg: style.backgroundColor };
 });
 expect(bg).toBe(theme === 'dark' ? 'rgb(15, 23, 42)' : 'rgb(255, 255, 255)');
 const luminance = color => color.match(/\d+/g).slice(0, 3).map(Number).map(v => v / 255)
  .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
 const a = luminance(fg), b = luminance(bg);
 expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
}
for (const width of [320, 390, 1440, 1728]) for (const theme of ['light', 'dark']) {
 test('Lita challenge and learning: ' + width + 'px ' + theme, async ({ page, context }, info) => {
  const clean = await mount(page, context, theme, { width, height: width < 600 ? 844 : 900 });
  const trigger = page.getByRole('button', { name: 'Desafío de prueba' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Desafío de hábito' });
  const start = dialog.getByRole('button', { name: 'Abrir desafío' });
  await expect(start).toBeDisabled();
  expect(await page.evaluate(() => window.__fixtureCalls)).toEqual([]);
  await inspect(dialog, page, theme);
  const close = await dialog.getByRole('button', { name: 'Cerrar', exact: true }).boundingBox();
  const title = await dialog.getByRole('heading', { level: 2 }).boundingBox();
  expect(title.y).toBeGreaterThanOrEqual(close.y + close.height - 1);
  await page.screenshot({ path: info.outputPath('consent.png'), animations: 'disabled' });
  await dialog.getByRole('checkbox').check();
  await start.click();
  await dialog.getByRole('textbox', { name: 'Tu respuesta' }).fill('Una respuesta sintética de prueba.');
  await dialog.getByRole('button', { name: 'Recibir devolución' }).click();
  await expect(dialog.getByRole('heading', { name: 'Devolución de Lita' })).toBeFocused();
  await expect(dialog.getByText('+15 XP', { exact: true })).toBeVisible();
  const disclosure = dialog.getByRole('button', { name: 'Pregunta y respuesta' });
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await expect(dialog.getByText('Una respuesta sintética de prueba.')).toHaveCount(0);
  await inspect(dialog, page, theme);
  await page.screenshot({ path: info.outputPath('feedback.png'), animations: 'disabled' });
  await disclosure.click();
  await expect(dialog.getByText('Una respuesta sintética de prueba.')).toBeVisible();
  await disclosure.click();
  await dialog.getByRole('button', { name: 'Listo' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Abrir aprendizaje' }).click();
  const learning = page.getByRole('dialog', { name: 'Aprendizaje de prueba' });
  await learning.getByRole('button', { name: 'Mi aprendizaje' }).click();
  await learning.getByLabel('Elegí un hábito').selectOption('learn');
  await learning.getByRole('button', { name: 'Próximos repasos' }).click();
  await expect(learning.getByRole('region', { name: 'Para repasar' })).toContainText('Redis');
  const future = learning.getByRole('button', { name: /Más adelante/ });
  await expect(future).toHaveAttribute('aria-expanded', 'false');
  await expect(learning.getByText('SQL', { exact: true })).toHaveCount(0);
  await future.click();
  await expect(learning.getByText('SQL', { exact: true })).toBeVisible();
  await inspect(learning, page, theme);
  await page.screenshot({ path: info.outputPath('learning.png'), animations: 'disabled' });
  await future.click();
  expect(await page.evaluate(() => window.__fixtureCalls)).toEqual(['open', 'evaluate', 'history', 'reviews']);
  await page.keyboard.press('Escape');
  await expect(learning).toHaveCount(0);
  clean();
 });
}
test('nested native Tab cycle, Escape and scroll lock', async ({ page, context }) => {
 const clean = await mount(page, context, 'dark', { width: 390, height: 844 });
 const trigger = page.getByRole('button', { name: 'Abrir formulario de prueba' });
 await trigger.click();
 const parent = page.getByRole('dialog', { name: 'Formulario de prueba' });
 const close = parent.getByRole('button', { name: 'Cerrar', exact: true });
 await expect(close).toBeFocused();
 const nestedTrigger = parent.getByRole('button', { name: 'Abrir categoría' });
 await page.keyboard.press('Shift+Tab');
 await expect(nestedTrigger).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(close).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(parent.getByRole('textbox')).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(parent.locator('summary')).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(nestedTrigger).toBeFocused();
 await page.keyboard.press('Enter');
 const child = page.getByRole('dialog', { name: 'Categoría de prueba' });
 await expect(child.getByRole('button', { name: 'Cerrar', exact: true })).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(child).toHaveCount(0);
 await expect(nestedTrigger).toBeFocused();
 expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
 await page.keyboard.press('Escape');
 await expect(parent).toHaveCount(0);
 await expect(trigger).toBeFocused();
 expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
 clean();
});
test('simulated visualViewport contraction preserves text and focus', async ({ page, context }) => {
 await page.addInitScript(() => {
  const viewport = new EventTarget();
  Object.assign(viewport, { height: 844, width: 390, offsetLeft: 0, offsetTop: 0, pageLeft: 0, pageTop: 0, scale: 1 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
 });
 const clean = await mount(page, context, 'light', { width: 390, height: 844 });
 await page.getByRole('button', { name: 'Abrir formulario de prueba' }).click();
 const dialog = page.getByRole('dialog', { name: 'Formulario de prueba' });
 const input = dialog.getByRole('textbox');
 await input.fill('Borrador sintético');
 await input.evaluate(el => { window.__fixtureInput = el; });
 await page.evaluate(() => { Object.assign(visualViewport, { height: 420, offsetTop: 8 }); visualViewport.dispatchEvent(new Event('resize')); });
 await expect.poll(async () => { const b = await dialog.boundingBox(); return b.y >= 7 && b.y + b.height <= 429; }).toBe(true);
 await expect(input).toBeFocused();
 await expect(input).toHaveValue('Borrador sintético');
 expect(await input.evaluate(el => el === window.__fixtureInput)).toBe(true);
 await page.evaluate(() => { Object.assign(visualViewport, { height: 844, offsetTop: 0 }); visualViewport.dispatchEvent(new Event('resize')); });
 await expect.poll(() => dialog.evaluate(el => el.parentElement.parentElement.style.height)).toBe('');
 await expect(input).toHaveValue('Borrador sintético');
 clean();
});
