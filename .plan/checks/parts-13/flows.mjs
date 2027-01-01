// Goes through both flows of the prototype, as a user does, in each engine. Build `parts`
// first. From the repository's root:
//   node .plan/checks/parts-13/flows.mjs [chromium firefox webkit]
import { spawn } from 'node:child_process';
import { chromium, firefox, webkit } from 'playwright';
const start = (path, port) => new Promise((resolve) => {
  const server = spawn(process.execPath, [new URL(`../../../packages/${path}`, import.meta.url).pathname], { env: { ...process.env, PORT: port } });
  process.on('exit', () => { server.kill(); });
  server.stdout.once('data', () => { resolve(server); });
});
const servers = [await start('parts/examples/shopping/server.ts', 18017), await start('runtime/examples/reader/server.ts', 18018)];
const engines = { chromium, firefox, webkit };
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(engines)) {
  const browser = await engines[name].launch(name === 'chromium' ? { channel: 'chromium' } : {});
  const errors = []; const open = async (url) => { const p = await browser.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('input'); return p; };
  const ready = (p) => p.waitForFunction(() => document.querySelector('#loading').textContent.includes('loaded'), null, { timeout: 30000 });
  const html = (p) => p.evaluate(() => document.querySelector('#app').innerHTML.replaceAll(' type="button"', '').replaceAll('<!---->', '·'));
  const log = (...a) => console.log(' ', ...a); console.log('== ' + name);
  for (const path of ['/', '/?different']) { console.log(' -- parts ' + path);
    const p = await open('http://localhost:18017' + path); await p.evaluate(() => { window.old = [...document.querySelectorAll('#app *')]; });
    await p.fill('input', 'Tea'); await ready(p);
    log('told:', await p.evaluate(() => [...document.querySelectorAll('#differences li')].map((l) => l.textContent)));
    log('new elements:', await p.evaluate(() => [...document.querySelectorAll('#app *')].filter((e) => !old.includes(e)).map((e) => e.localName)), 'field', await p.inputValue('input'));
    const row = (t) => p.locator('#app li', { hasText: t }); const status = () => p.evaluate(() => document.querySelector('[role=status]').innerHTML.replaceAll(' type="button"', ''));
    await p.getByRole('button', { name: 'Add' }).click(); log('add:', await row('Tea').innerHTML(), '| field', JSON.stringify(await p.inputValue('input')), '| status', await status());
    await p.evaluate(() => { window.rows = Object.fromEntries([...document.querySelectorAll('#app li')].map((l) => [l.querySelector('span,s').textContent, l])); });
    await row('Bread').getByRole('button', { name: 'One more' }).click(); log('one more:', await row('Bread').evaluate((e) => e.className + ' ' + e.querySelector('b').textContent));
    await p.getByRole('button', { name: 'Reverse' }).click(); log('reverse:', await p.evaluate(() => [...document.querySelectorAll('#app li')].map((l) => { const n = l.querySelector('span,s').textContent; return n + (rows[n] === l ? ' same' : ' NEW'); })), 'status', JSON.stringify(await status()));
    await row('Milk').getByRole('button', { name: 'Bought' }).click(); log('bought:', await row('Milk').evaluate((e) => e.className + ' ' + e.innerHTML));
    await row('Coffee').getByRole('button', { name: 'Not yet' }).click(); log('not yet:', await row('Coffee').evaluate((e) => e.className + ' ' + e.textContent));
    await row('Bread').getByRole('button', { name: 'Remove' }).click(); log('remove:', await p.locator('#app li').count(), await status());
    await p.getByRole('button', { name: 'Put it back' }).click(); log('put back:', await p.evaluate(() => [...document.querySelectorAll('#app li')].map((l) => l.textContent)), JSON.stringify(await status()));
    await row('Milk').getByRole('button', { name: 'Not yet' }).click(); await row('Milk').getByRole('button', { name: 'One more' }).click(); log('milk:', await row('Milk').textContent());
    await p.close(); }
  console.log(' -- runtime'); const p = await open('http://localhost:18018/'); await p.evaluate(() => { window.old = [...document.querySelectorAll('#app *')]; }); await p.fill('input', 'moi'); await ready(p);
  log('new elements', await p.evaluate(() => [...document.querySelectorAll('#app *')].filter((e) => !old.includes(e)).map((e) => e.localName)), 'heading', await p.textContent('h2')); log(await html(p));
  for (const b of ['next', 'reverse', 'translate', 'notes', 'failed', 'subtitles', 'end']) { await p.click('[name="' + b + '"]'); log(b + ':', await html(p)); }
  log('errors', errors); await browser.close(); }
for (const server of servers) server.kill();
