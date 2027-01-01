// Do the conditions of repo:RD-17 property 5 cover every template? The reviewer's own cases.
// node .plan/checks/parts-7/probe.mjs, in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';

const bundle = await rolldown({ input: new URL('page.mjs', import.meta.url).pathname });
const { output } = await bundle.generate({ format: 'iife' });
const server = createServer((_, response) => {
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end('<!doctype html><meta charset="utf-8"><body>');
});
await new Promise((resolve) => server.listen(0, resolve));
for (const name of ['chromium', 'firefox', 'webkit']) {
  const browser = await playwright[name].launch();
  const tab = await browser.newPage();
  tab.on('pageerror', (error) => console.error(name, error));
  await tab.goto('http://localhost:' + server.address().port);
  await tab.addScriptTag({ content: output[0].code });
  console.log(name, browser.version());
  for (const [key, values] of Object.entries(await tab.evaluate(() => window.read(20_000)))) {
    console.log('  ' + key);
    for (const value of values) console.log('    ', JSON.stringify(value));
  }
  await browser.close();
}
server.close();
