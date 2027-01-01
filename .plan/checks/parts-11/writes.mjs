// What happens when a write starts inside another one, for a group and for a list that is closed? And which hosts hydrate? node .plan/checks/parts-11/writes.mjs
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';
const { output } = await (await rolldown({ input: new URL('writes-page.mjs', import.meta.url).pathname })).generate({ format: 'iife' });
const server = createServer((_, response) => { response.writeHead(200, { 'content-type': 'text/html' }); response.end('<!doctype html><meta charset="utf-8"><body>'); });
await new Promise((resolve) => server.listen(0, resolve));
for (const name of ['chromium', 'firefox', 'webkit']) {
  const browser = await playwright[name].launch(); const page = await browser.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto('http://localhost:' + server.address().port); await page.addScriptTag({ content: output[0].code }); console.log('##', name, browser.version());
  for (const [key, value] of Object.entries(await page.evaluate(() => window.result))) console.log('  ' + key + ': ' + JSON.stringify(value));
  await browser.close();
}
server.close();
