// Is the form of the static HTML in repo:RD-18 property 5 enough for every template?
// node .plan/checks/parts-8/probe.mjs, in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';

const bundle = await rolldown({ input: new URL('page.mjs', import.meta.url).pathname });
const { output } = await bundle.generate({ format: 'iife' });
const server = createServer((_, response) => {
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end('<!doctype html><body>');
});
await new Promise((resolve) => server.listen(0, resolve));
for (const name of process.argv[2] ? [process.argv[2]] : ['chromium', 'firefox', 'webkit']) {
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
