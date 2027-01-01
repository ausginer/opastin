// node .plan/checks/parts-10/probe.mjs defects|dom-parts, in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';

const build = await rolldown({ input: new URL(process.argv[2] + '-page.mjs', import.meta.url).pathname });
const { output } = await build.generate({ format: 'iife' });
const server = createServer((_, response) => {
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end('<!doctype html><meta charset="utf-8"><body>');
});
await new Promise((resolve) => server.listen(0, resolve));
const runs = [['chromium', []], ['firefox', []], ['webkit', []]];
// The proposal's flags from when Chromium had an implementation.
if (process.argv[2] === 'dom-parts') runs.push(['chromium', ['--enable-blink-features=DOMPartsAPI,DOMPartsAPIMinimal']], ['chromium', ['--enable-experimental-web-platform-features']]);
for (const [name, args] of runs) {
  const browser = await playwright[name].launch({ args });
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.log(name, 'pageerror', error.message));
  await page.goto('http://localhost:' + server.address().port);
  await page.addScriptTag({ content: output[0].code });
  console.log('##', name, browser.version(), args.join(' '));
  for (const [key, value] of Object.entries(await page.evaluate(() => window.result))) console.log('  ' + key + ': ' + JSON.stringify(value));
  await browser.close();
}
server.close();
