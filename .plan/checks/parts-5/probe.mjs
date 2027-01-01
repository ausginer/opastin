// Probes of the recheck for #4, with parts at 50d2eea.
// node .plan/checks/parts-5/probe.mjs, in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';

const bundle = await rolldown({ input: new URL('page.mjs', import.meta.url).pathname });
const { output } = await bundle.generate({ format: 'iife' });
const server = createServer((_, response) => {
  // The two headers give performance.now() its finer resolution.
  response.writeHead(200, { 'content-type': 'text/html', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' });
  response.end('<!doctype html><body>');
});
await new Promise((resolve) => server.listen(0, resolve));
for (const name of ['chromium', 'firefox', 'webkit']) {
  const browser = await playwright[name].launch();
  const tab = await browser.newPage();
  tab.on('pageerror', (error) => console.error(name, error));
  await tab.goto('http://localhost:' + server.address().port);
  await tab.addScriptTag({ content: output[0].code });
  console.log(name, browser.version());
  for (const [key, value] of Object.entries(await tab.evaluate(() => window.result))) console.log('  ', key.padEnd(52), JSON.stringify(value));
  await browser.close();
}
server.close();
