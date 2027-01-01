// Does a model learn what the browser puts back into a form, with the package itself on a real page?
// node restore-package.mjs <root of a built clone>, one engine after another.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const root = process.argv[2];
const need = createRequire(root + '/packages/runtime/package.json');
const load = async (name) => import(pathToFileURL(createRequire(root + '/package.json').resolve(name)).href);
const { rolldown } = await load('rolldown');
const { chromium, firefox, webkit } = createRequire(root + '/package.json')('playwright');
const { renderToString } = await import(pathToFileURL(root + '/packages/runtime/index.js').href);

const shared = `
const html = (chunks, ...holes) => ({ chunks, holes });
const editable = (name, server) => ({ kind: 'property', name, server, editable: true });
const VALUE = editable('value', { attribute: 'value' }), CHECKED = editable('checked', { attribute: 'checked' });
const AREA = editable('value', 'text'), SELECT = editable('value', 'nothing'), REF = { kind: 'ref' };
const init = () => ({ text: 'server', box: false, area: 'server', select: 'one', off: 'server' });
const template = html\`<form\${REF}><input name="text"\${VALUE}><input name="box" type="checkbox"\${CHECKED}><textarea name="area">\${AREA}</textarea><select name="select"\${SELECT}><option>one</option><option>two</option></select><input name="off" autocomplete="off"\${VALUE}></form>\`;
const view = (_, m) => ({ template, values: [undefined, m.text, m.box, m.area, undefined, m.off] });
`;
const client = (way) => `
import { hydrate, mount } from ${JSON.stringify(root + '/packages/runtime/index.js')};
import { elementRef, property } from ${JSON.stringify(root + '/packages/runtime/generated.js')};
${shared}
const log = (window.log = []);
const form = { template, init, connect(block, _, m) {
  const element = elementRef(block);
  property(block, VALUE, () => m.text.value); property(block, CHECKED, () => m.box.value); property(block, AREA, () => m.area.value);
  property(block, SELECT, () => m.select.value); property(block, VALUE, () => m.off.value);
  return element;
}, runtime(_, m, element) {
  window.model = () => Object.values(m).map((field) => field.value).join();
  for (const type of ['input', 'change']) element.addEventListener(type, ({ target, isTrusted }) => { log.push(type + ' of ' + target.name + (isTrusted ? '' : ' (package)')); m[target.name].value = target.type === 'checkbox' ? target.checked : target.value; });
} };
addEventListener('pageshow', ({ persisted }) => { log.push('pageshow' + (persisted ? ' from the cache' : '')); });
${way}(form, {}, document.querySelector('main'));
log.push('${way} done');
`;
const bundle = async (code) => {
  const build = await rolldown({ input: 'page', plugins: [{ name: 'page', resolveId: (id) => (id === 'page' ? id : id === '@preact/signals-core' ? need.resolve(id).replace(/\.js$/, '.mjs') : null), load: (id) => (id === 'page' ? code : null) }] });
  const { output } = await build.generate({ format: 'esm' });
  return output[0].code;
};
const server = new Function(shared + 'return { init, view };')();
const page = (body, way) => '<!doctype html><title>form</title><main>' + body + '</main><script type="module" src="/' + way + '.js"></script>';
const files = {
  '/hydrate': page(renderToString(server, {}), 'hydrate'), '/mount': page('', 'mount'), '/other': '<title>other</title>',
  '/hydrate.js': await bundle(client('hydrate')), '/mount.js': await bundle(client('mount')),
};
const http = createServer((request, response) => {
  response.writeHead(200, { 'content-type': request.url.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
  response.end(files[request.url] ?? '');
});
await new Promise((done) => http.listen(0, done));
const address = 'http://localhost:' + http.address().port;
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch();
  const tab = await browser.newPage();
  for (const way of ['hydrate', 'mount']) {
    const edit = async () => {
      await tab.goto(address + '/' + way);
      await tab.waitForFunction(() => window.model);
      await tab.fill('[name=text]', 'typed'); await tab.check('[name=box]'); await tab.fill('[name=area]', 'typed');
      await tab.selectOption('select', 'two'); await tab.fill('[name=off]', 'typed');
    };
    const print = async (move) => {
      await tab.waitForFunction(() => window.model);
      await tab.waitForTimeout(400);
      const [model, shown, log] = await tab.evaluate(() => { const [text, box, area, select, off] = document.querySelector('form').elements; return [window.model(), [text.value, box.checked, area.value, select.value, off.value].join(), window.log]; });
      console.log((name + ' ' + way + ' ' + move).padEnd(26), model === shown ? 'model = page:' : 'MODEL DIFFERS: page ' + shown + ' model', model, '|', log.join(', '));
    };
    await edit(); await tab.reload(); await print('reload');
    await edit(); await tab.goto(address + '/other'); await tab.goBack(); await print('back');
  }
  await browser.close();
}
http.close();
