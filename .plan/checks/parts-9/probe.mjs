// Is the form of repo:RD-18 property 5 enough, and is there a text in it on which the pattern
// of renderToString with "&lt;" for "<" is wrong?
// node .plan/checks/parts-9/probe.mjs [chromium|firefox|webkit], in a checkout with node_modules.
import { createServer } from 'node:http';
import * as playwright from 'playwright';
import { rolldown } from 'rolldown';

const START = '/<(?:pre';
/** The code of the page. "start" replaces the start of the pattern, in the bundle and not in the source. */
async function bundle(start) {
  const plugin = {
    name: 'mutation',
    transform(code, id) {
      if (!start || !id.endsWith('/render-to-string.ts')) return null;
      if (code.split(START).length !== 2) throw new Error('the pattern changed');
      return code.replace(START, () => start);
    },
  };
  const built = await rolldown({ input: new URL('page.mjs', import.meta.url).pathname, plugins: [plugin] });
  const { output } = await built.generate({ format: 'iife' });
  return output[0].code;
}
const runs = [['the code as it is', await bundle()], ['mutation: the pattern takes "&lt;" for "<", and not "&gt;" for ">"', await bundle('/(?:<|&lt;)(?:pre')]];
const server = createServer((_, response) => {
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end('<!doctype html><meta charset="utf-8"><body>');
});
await new Promise((resolve) => server.listen(0, resolve));
for (const name of process.argv[2] ? [process.argv[2]] : ['chromium', 'firefox', 'webkit']) {
  const browser = await playwright[name].launch();
  for (const [title, code] of runs) {
    const tab = await browser.newPage();
    tab.on('pageerror', (error) => console.error(name, error));
    await tab.goto('http://localhost:' + server.address().port);
    await tab.addScriptTag({ content: code });
    console.log(name, browser.version() + ',', title);
    for (const [key, values] of Object.entries(await tab.evaluate(() => window.read(20_000)))) {
      console.log('  ' + key);
      for (const value of values) console.log('    ', JSON.stringify(value));
    }
    await tab.close();
  }
  await browser.close();
}
server.close();
