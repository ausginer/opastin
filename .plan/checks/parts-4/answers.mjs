// What the answers to the findings of the feature proof rest on.
// node answers.mjs, from a checkout with node_modules. PARTS is the path to packages/parts of the checkout that is asked, and
// SIGNALS the one to the module of @preact/signals-core.
import { chromium, firefox, webkit } from 'playwright';
import { rolldown } from 'rolldown';

const ENTRY = 'virtual:entry';
const code = `
import { AttributePart, ContentPart, FreshNodes, PropertyPart, ServerCursor, ServerNodes, renderToString } from 'parts/src/index.ts';
import { Instance } from 'parts/tests/support/instance.ts';
import { batch, effect, signal } from 'signals';
const place = { kind: 'place' };
const attribute = (name) => ({ kind: 'attribute', name });
const VALUE = { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true };
const LIMITS = ['min', 'max', 'step'].map(attribute);
const host = (html = '') => { const host = document.createElement('div'); host.innerHTML = html; document.body.append(host); return host; };
const log = () => ({ disposed: [], changed: [] });
const fresh = (item) => { const at = host(), instance = new Instance(item, log()); at.append(instance.nodes.root); return { at, instance }; };
const hydrate = (item) => { const at = host(renderToString(item)), cursor = new ServerCursor(at), instance = new Instance(item, log(), cursor); cursor.finish(); return { at, instance }; };
const result = (window.result = {});

// 1: a range with random limits and a value that fits them. Does the place of the value among the holes matter?
{
  let seed = 7;
  const random = (limit) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * limit); };
  const models = Array.from({ length: 300 }, () => {
    const step = 1 + random(20), min = (random(41) - 20) * 10, steps = 1 + random(30);
    return { min, max: min + step * steps, step, value: String(min + step * random(steps + 1)) };
  });
  const read = (at) => at.querySelector('input').value;
  for (const [name, holes] of [['first', [VALUE, ...LIMITS]], ['last', [...LIMITS, VALUE]]]) {
    const template = { chunks: ['<input type="range"', ...holes.slice(1).map(() => ''), '>'], holes };
    const item = (model) => ({ template, values: holes.map(({ name }) => model[name]) });
    const wrong = { server: 0, fresh: 0, updatedFresh: 0, updatedHydrated: 0 };
    const a = fresh(item(models[0])), b = hydrate(item(models[0]));
    for (const model of models) {
      wrong.server += read(host(renderToString(item(model)))) !== model.value;
      wrong.fresh += read(fresh(item(model)).at) !== model.value;
      a.instance.update(item(model)); wrong.updatedFresh += read(a.at) !== model.value;
      b.instance.update(item(model)); wrong.updatedHydrated += read(b.at) !== model.value;
    }
    result['range, the value is the ' + name + ' hole: wrong of ' + models.length] = wrong;
  }
}
// 2: one effect of the engine per hole, and a batch that changes the limit and the value
for (const waits of [false, true]) for (const holes of ['max value', 'value max']) for (const writes of ['max value', 'value max']) {
  const input = document.createElement('input'); input.type = 'range';
  const model = { max: signal('100'), value: signal('50') };
  const parts = { max: new AttributePart(input, 'max'), value: new PropertyPart(input, VALUE) };
  const waiting = [], after = signal(0);
  effect(() => { after.value; for (const write of waiting.splice(0)) write(); });
  for (const name of holes.split(' ')) effect(() => {
    const next = model[name].value;
    if (waits && name === 'value') { waiting.push(() => { parts.value.write(next); }); after.value = after.peek() + 1; } else parts[name].write(next);
  });
  batch(() => { for (const name of writes.split(' ')) model[name].value = name === 'max' ? '200' : '150'; });
  result['effects' + (waits ? ', the value waits' : '') + '; holes: ' + holes + '; the batch writes: ' + writes] = input.value;
}
// 3: a group that repairs itself, and the properties that the server couldn't write
{
  const writes = [];
  customElements.define('x-data', class extends HTMLElement { set data(value) { writes.push([value, this.isConnected ? 'in the document' : 'outside']); } });
  const ROW = { chunks: ['<p><x-data', '></x-data>', '</p>'], holes: [{ kind: 'property', name: 'data', server: 'nothing' }, place] };
  const TWO = { chunks: ['<main>', '', '</main>'], holes: [place, place] };
  for (const [name, attached] of [['', true], [', the host is not in the document', false]]) {
    writes.length = 0;
    const at = document.createElement('div'); at.innerHTML = '<main><p><x-data></x-data>old</p><p><x-data></x-data>same</p></main>';
    customElements.upgrade(at); if (attached) document.body.append(at);
    const cursor = new ServerCursor(at), nodes = new ServerNodes(TWO, cursor);
    for (const text of ['new', 'same']) new ContentPart(nodes.place()).hydrate((server) => {
      const item = { template: ROW, values: [text, text] }, start = server.next;
      try { return new Instance(item, log(), server); } catch { const group = new Instance(item, log()); start.replaceWith(group.nodes.root); return group; }
    }, cursor);
    nodes.end(); cursor.finish();
    result['a repaired group' + name] = writes.map((write) => write.join(' '));
  }
}
// 4: the attributes that the parser puts in a namespace, as a hole and as static HTML
{
  const svg = (chunks, holes, values) => ({ template: { chunks: ['<svg><defs><rect id="r" width="9" height="9"></rect></defs><use' + chunks[0], ...chunks.slice(1)], holes }, values });
  const width = ({ at }) => at.querySelector('use').getBBox().width;
  for (const [name, item] of [
    ['a hole xlink:href', svg(['', '></use></svg>'], [attribute('xlink:href')], ['#r'])],
    ['a static xlink:href', svg([' xlink:href="#r"></use></svg>'], [], [])],
    ['a hole href', svg(['', '></use></svg>'], [attribute('href')], ['#r'])],
  ]) result[name + ': width, server and fresh'] = [width(hydrate(item)), width(fresh(item))];
}
`;
const bundle = await rolldown({
  input: ENTRY,
  resolve: { alias: { parts: process.env.PARTS, signals: process.env.SIGNALS } },
  plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? code : null) }],
});
const { output } = await bundle.generate({ format: 'iife' });
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  const tab = await browser.newPage();
  tab.on('pageerror', (error) => console.error(engine.name(), error));
  await tab.setContent('<!doctype html>');
  await tab.addScriptTag({ content: output[0].code });
  console.log(engine.name(), browser.version());
  for (const [name, line] of Object.entries(await tab.evaluate(() => window.result))) console.log(`  ${name}: ${JSON.stringify(line)}`);
  await browser.close();
}
