// How many text nodes does each parser make of one text of 200,000 characters?
// node .plan/checks/parts-3/text-nodes.mjs, in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';

const html = '<p>' + '0123456789'.repeat(20000) + '</p>';
const server = createServer((_, response) => response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><body>' + html));
await new Promise((resolve) => server.listen(0, resolve));
for (const name of ['chromium', 'firefox', 'webkit']) {
  const browser = await playwright[name].launch();
  const tab = await browser.newPage();
  await tab.goto('http://localhost:' + server.address().port);
  const counts = await tab.evaluate((html) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    return { page: document.querySelector('p').childNodes.length, innerHTML: host.firstChild.childNodes.length };
  }, html);
  console.log(name.padEnd(9), JSON.stringify(counts));
  await browser.close();
}
server.close();
