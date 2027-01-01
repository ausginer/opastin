// When does a reload, or the way back, put a typed value into a form again, and which events come with it?
// node restore.mjs, with playwright installed where Node finds it.
import { createServer } from 'node:http';
import { chromium, firefox, webkit } from 'playwright';

const page = `<!doctype html><title>form</title>
<form><input id="text" value="server"><input id="box" type="checkbox">
<select id="select"><option>one<option>two</select><textarea id="area">server</textarea>
<input id="off" value="server" autocomplete="off"></form>
<script>
  const read = () => [text.value, box.checked, select.value, area.value, off.value].join();
  const log = (window.log = ['parsed ' + read()]);
  for (const type of ['input', 'change']) document.addEventListener(type, (event) => log.push(type + ' of ' + event.target.id));
  document.addEventListener('DOMContentLoaded', () => log.push('DOMContentLoaded ' + read()));
  addEventListener('load', () => log.push('load ' + read()));
  addEventListener('pageshow', (event) => { log.push('pageshow ' + read() + (event.persisted ? ' from the cache' : '')); setTimeout(() => log.push('later ' + read()), 100); });
</script>
<script type="module">window.log.push('module ' + read());</script>`;
// The same form, made by a script as a fresh render makes it.
const fresh = page.replace(/<form>[\s\S]*<\/form>/, (form) => `<main></main><script>document.querySelector('main').innerHTML = ${JSON.stringify(form)};</script>`);
const server = createServer((request, response) => {
  const pages = { '/server': page, '/fresh': fresh };
  response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-cache' });
  response.end(pages[request.url] ?? '<title>other</title>');
});
await new Promise((done) => server.listen(0, done));
const address = `http://localhost:${server.address().port}/`;

for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch();
  const tab = await browser.newPage();
  for (const form of ['server', 'fresh']) {
    const edit = async () => {
      await tab.goto(address + form);
      await tab.fill('#text', 'typed');
      await tab.check('#box');
      await tab.selectOption('#select', 'two');
      await tab.fill('#area', 'typed');
      await tab.fill('#off', 'typed');
    };
    const print = async (way) => {
      await tab.waitForTimeout(300);
      const log = await tab.evaluate(() => window.log);
      // Only the lines where something changed.
      const changes = log.filter((line, index) => index === 0 || line.split(' ')[1] !== log[index - 1].split(' ')[1]);
      console.log(`${name} ${form} ${way}`.padEnd(26), changes.join(' | '));
    };
    await edit();
    await tab.evaluate(() => location.reload()).catch(() => {});
    await tab.waitForLoadState('load');
    await print('reload');
    await edit();
    await tab.goto(address + 'other');
    await tab.evaluate(() => history.back()).catch(() => {});
    await tab.waitForURL(address + form);
    await print('back');
  }
  await browser.close();
}
server.close();
