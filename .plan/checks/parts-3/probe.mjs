// Probes of the feature proof for #4, with parts at 1a91008.
// node .plan/checks/parts-3/probe.mjs [chromium|firefox|webkit], in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';
import { renderToString } from '../../../packages/parts/src/index.ts';
import { served } from './models.mjs';

const bundle = await rolldown({ input: new URL('page.mjs', import.meta.url).pathname });
const { output } = await bundle.generate({ format: 'iife' });
const page = Buffer.from('<!doctype html><meta charset="utf-8"><body>' + served.map((item) => '<section>' + renderToString(item) + '</section>').join(''));
const server = createServer(async (request, response) => {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  if (request.url === '/page') {
    for (let at = 0; at < page.length; at += 7001) {
      response.write(page.subarray(at, at + 7001));
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
  }
  response.end('<!doctype html>');
});
await new Promise((resolve) => server.listen(0, resolve));
const only = process.argv.slice(2);
for (const name of only.length ? only : ['chromium', 'firefox', 'webkit']) {
  const browser = await playwright[name].launch();
  const tab = await browser.newPage();
  tab.on('pageerror', (error) => console.error(name, error));
  const origin = 'http://localhost:' + server.address().port;
  await tab.goto(origin + '/');
  await tab.addScriptTag({ content: output[0].code });
  const result = await tab.evaluate(() => window.result);
  await tab.goto(origin + '/page');
  await tab.evaluate(() => { window.sections = [...document.querySelectorAll('section')]; });
  await tab.addScriptTag({ content: output[0].code });
  result['served in chunks'] = await tab.evaluate(() => window.hydrateSections(window.sections));
  console.log(name, browser.version());
  for (const [key, value] of Object.entries(result)) console.log('  ', key.padEnd(58), JSON.stringify(value));
  await browser.close();
}
server.close();
