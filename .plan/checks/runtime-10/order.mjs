// Does the order of the attributes decide the value of a range? node order.mjs, from a checkout with its dependencies.
import { createRequire } from 'node:module';
const { chromium, firefox, webkit } = createRequire(new URL('../../../package.json', import.meta.url))('playwright');
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch(); const page = await browser.newPage();
  const out = [];
  for (const html of ['<input type="range" value="150" max="200">', '<input type="range" max="200" value="150">', '<input value="150" max="200" type="range">', '<input type="range" value="0.5" step="0.1">', '<input type="range" value="-5" min="-10">']) {
    await page.setContent(html);
    out.push(html + ' parsed ' + await page.evaluate(() => document.querySelector('input').value) + ', in a template ' + await page.evaluate((h) => { const t = document.createElement('template'); t.innerHTML = h; return document.importNode(t.content, true).firstChild.value; }, html));
  }
  out.push('property value, then attribute max: ' + await page.evaluate(() => { const i = document.createElement('input'); i.type = 'range'; i.value = '150'; i.setAttribute('max', '200'); return i.value; }));
  console.log(name + '\n  ' + out.join('\n  '));
  await browser.close();
}
