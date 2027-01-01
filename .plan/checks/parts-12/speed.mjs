// Times `parts` and `runtime` before the new interface and now, in Chromium, with the
// operations of parts-1/speed.mjs and runtime-4/speed.mjs, and the hydration of a list.
// Run it from the repository's root:
//   node .plan/checks/parts-12/speed.mjs [samples] [parts | runtime | hydration]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { loadavg } from 'node:os';
import { chromium } from 'playwright';
import { withoutRowRule } from './repair.mjs';
import { bundle, getRoots } from './sources.mjs';

const samples = Number(process.argv[2] ?? 40);
const only = process.argv[3];
const roots = getRoots();
const from = (root, name) => JSON.stringify(`${root}packages/${name}.ts`);
const getHarness = (name) => readFileSync(new URL(`../${name}/speed.mjs`, import.meta.url), 'utf8').match(/harness: `([\s\S]*?)`,\n\};/u)[1];
const data = execFileSync('git', ['show', 'c355c9501e7c2c74a50858cd1760c9223d98864c:prototype/holes/bench/data.js'], { encoding: 'utf8' });

const ROW = ['<tr', '><td class="col-md-1">', '</td><td class="col-md-4"><a>', '</a></td><td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>'];
const TABLE = ['<table class="table table-hover table-striped test-data"><tbody>', '</tbody></table>'];
const SENTENCE = ['<li', '><p lang="fi">', '</p><p>', '</p></li>'];
const TEXT = ['<ol>', '</ol>'];
const constant = (chunks, ...kinds) => `{ chunks: ${JSON.stringify(chunks)}, holes: [${kinds.join(', ')}] }`;
const literal = (chunks, ...holes) => `html\`${chunks.reduce((html, chunk, index) => `${html}\${${holes[index - 1]}}${chunk}`)}\``;
const CONTENT = "{ kind: 'content' }";
const attribute = (name) => `{ kind: 'attribute', name: '${name}' }`;

const partsBefore = `
  import { AttributePart, ContentPart, FreshNodes, ListPart } from ${from(roots.before, 'parts/src/index')};
  const ROW = ${constant(ROW, attribute('class'), CONTENT, CONTENT)};
  const TABLE = ${constant(TABLE, CONTENT)};
  export function createList(host) {
    const table = new FreshNodes(TABLE);
    const list = new ListPart(table.place(), (item) => item.id, (item) => {
      const nodes = new FreshNodes(ROW);
      const name = new AttributePart(nodes.element(), 'class'), id = new ContentPart(nodes.place()), label = new ContentPart(nodes.place());
      const update = (item) => { name.write(item.selected ? 'danger' : ''); id.write(item.id); label.write(item.label); };
      update(item);
      return { nodes, update, dispose() {} };
    });
    host.append(table.root);
    return (items) => list.write(items);
  }`;
const partsAfter = `
  import { attribute, content, create, html, keyed, list } from ${from(roots.after, 'parts/src/index')};
  const row = (item) => ${literal(ROW, "attribute('class', item.selected ? 'danger' : '')", 'content(item.id)', 'content(item.label)')};
  export function createList(host) {
    const group = create(${literal(TABLE, 'list([])')});
    group.insert(host);
    return (items) => group.parts[0].write(items.map((item) => keyed(item.id, row(item))));
  }`;

const views = (table, text) => `
  export const createTable = define(${table}, 'class', (is) => (is ? 'danger' : ''), (item) => item.id, (item) => item.label);
  export const createText = define(${text}, 'aria-current', (is) => is && 'true', (item) => item.finnish, (item) => item.translation);`;
const runtimeBefore = `
  import { mount } from ${from(roots.before, 'runtime/src/index')};
  import { attribute, content, fragment, list } from ${from(roots.before, 'runtime/src/generated')};
  const define = (template, row, name, mark, first, second) => (host) => {
    let model;
    const end = mount({
      template,
      init: () => ({ rows: [], current: 0 }),
      connect(block, props, { rows, current }) {
        list(block, () => rows.value, (item) => item.id, (item) => fragment(row, (inner) => {
          attribute(inner, name, () => mark(item.value.id === current.value));
          content(inner, () => first(item.value));
          content(inner, () => second(item.value));
        }));
      },
      runtime: (props, given) => { model = given; },
    }, {}, host);
    return { model, end };
  };
  ${views(`${constant(TABLE, CONTENT)}, ${constant(ROW, attribute('class'), CONTENT, CONTENT)}`, `${constant(TEXT, CONTENT)}, ${constant(SENTENCE, attribute('aria-current'), CONTENT, CONTENT)}`)}`;
const runtimeAfter = `
  import { mount } from ${from(roots.after, 'runtime/src/index')};
  import { attribute, content, fragment, html, list } from ${from(roots.after, 'runtime/src/generated')};
  const define = (outer, row, name, mark, first, second) => (host) => {
    let model;
    const end = mount({
      init: () => ({ rows: [], current: 0 }),
      view: (block, props, { rows, current }) => outer(list(block, () => rows.value, (item) => item.id, (item) => fragment((inner) => row(
        attribute(inner, name, () => mark(item.value.id === current.value)),
        content(inner, () => first(item.value)),
        content(inner, () => second(item.value)),
      )))),
      runtime: (props, given) => { model = given; },
    }, {}, host);
    return { model, end };
  };
  ${views(`(a) => ${literal(TABLE, 'a')}, (a, b, c) => ${literal(ROW, 'a', 'b', 'c')}`, `(a) => ${literal(TEXT, 'a')}, (a, b, c) => ${literal(SENTENCE, 'a', 'b', 'c')}`)}`;

const FIELD = ['<li', '><b>', '</b><input', '></li>'];
const hydrateBefore = `
  import { AttributePart, ContentPart, ListPart, PropertyPart, ServerCursor, ServerNodes } from ${from(roots.before, 'parts/src/index')};
  const VALUE = { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true };
  const ROW = ${constant(FIELD, attribute('class'), CONTENT, 'VALUE')}, LIST = ${constant(['<ul>', '</ul>'], CONTENT)};
  const row = (item, cursor) => {
    const nodes = new ServerNodes(ROW, cursor);
    const name = new AttributePart(nodes.element(), 'class'); name.hydrate(item.state);
    const label = new ContentPart(nodes.place()); label.hydrate(item.label, cursor);
    const field = new PropertyPart(nodes.element(), VALUE); field.hydrate('');
    nodes.end();
    return { nodes, update() {}, dispose() {} };
  };
  export function hydrateRows(host, items) {
    const cursor = new ServerCursor(host), nodes = new ServerNodes(LIST, cursor);
    new ListPart(nodes.place(), (item) => item.id, row).hydrate(items, cursor);
    nodes.end(); cursor.finish();
  }`;
const hydrateAfter = `
  import { attribute, content, create, html, hydrate, keyed, list, property } from ${from(roots.after, 'parts/src/index')};
  const view = (items) => html\`<ul>\${list(items.map((item) => keyed(item.id, ${literal(FIELD, "attribute('class', item.state)", 'content(item.label)', "property('value', '', { attribute: 'value', editable: true })")})))}</ul>\`;
  export const hydrateRows = (host, items) => { hydrate(host, view(items)); };
  export const createRows = (host, items) => { const group = create(view(items)); host.replaceChildren(); group.insert(host); };`;
const hydration = `
  const quartile = (times) => times.sort((a, b) => a - b)[times.length >> 2];
  const build = (first, count) => Array.from({ length: count }, (_, i) => ({ id: first + i, state: 'item', label: 'entry ' + (first + i) }));
  const write = (items) => '<ul>' + items.map((item) => '<li class="item"><b>' + item.label + '</b><input value=""></li>').join('') + '</ul>';
  export function measureHydration(before, after, withoutRule, samples) {
    const host = document.createElement('div'); document.body.append(host);
    const items = build(0, 1000), later = build(1, 1000), same = write(items);
    const type = () => { host.querySelectorAll('input')[500].value = 'typed'; };
    const CASES = {
      'the same HTML': [() => {}, (side) => side.hydrateRows(host, items), [before, after, withoutRule]],
      'the same, with a typed text': [type, (side) => side.hydrateRows(host, items), [before, after, withoutRule]],
      'the first row missing, one too many': [() => {}, (side) => side.hydrateRows(host, later), [null, after, withoutRule]],
      'the same, with a typed text in it': [type, (side) => side.hydrateRows(host, later), [null, after, withoutRule]],
      'made new, for comparison': [() => {}, (side) => side.createRows(host, later), [null, after, null]],
    };
    const result = {};
    for (const [name, [prepare, run, sides]] of Object.entries(CASES)) {
      const times = sides.map(() => []), texts = [];
      for (let sample = -5; sample < samples; sample++) for (let i = 0; i < sides.length; i++) {
        const index = (i + sample + 5) % sides.length;
        if (!sides[index]) continue;
        host.innerHTML = same; prepare(); document.body.offsetHeight;
        const start = performance.now();
        run(sides[index]);
        const end = performance.now();
        if (sample >= 0) times[index].push(end - start);
        texts[index] = host.querySelectorAll('input')[500].value;
      }
      result[name] = times.map((list) => list.length ? quartile(list) : null);
      result[name].push(texts);
    }
    host.remove();
    return result;
  }`;

const scripts = await Promise.all([
  bundle({ entry: `import { createList as a } from 'before'; import { createList as b } from 'after'; import { measure } from 'harness'; window.measure = (samples, shown) => measure([a, b], samples, shown);`, before: partsBefore, after: partsAfter, harness: getHarness('parts-1'), 'data.js': data }, 'entry'),
  bundle({ entry: `import * as a from 'before'; import * as b from 'after'; import { measure } from 'harness'; window.measure = (samples, shown) => measure([a, b], samples, shown);`, before: runtimeBefore, after: runtimeAfter, harness: getHarness('runtime-4'), 'data.js': data }, 'entry'),
  (async () => {
    const withoutRule = await bundle({ entry: hydrateAfter }, 'entry', { format: 'iife', change: withoutRowRule });
    const code = await bundle({ entry: `import * as a from 'before'; import * as b from 'after'; import { measureHydration } from 'harness'; window.measure = (samples) => measureHydration(a, b, window.withoutRule, samples);`, before: hydrateBefore, after: hydrateAfter, harness: hydration }, 'entry');
    return `window.withoutRule = (() => { ${withoutRule}; return bundle; })();${code}`;
  })(),
]);
const server = createServer((request, response) => {
  // The two headers give `performance.now()` its finer resolution.
  response.writeHead(200, { 'content-type': 'text/html', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' });
  response.end(`<!doctype html><meta charset="utf-8"><body><script type="module">${scripts[Number(request.url.slice(1))]}</script>`);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: 'chromium' });
const evaluate = async (script, code) => {
  const page = await browser.newPage();
  page.on('pageerror', (error) => { console.log(error); });
  await page.goto(`http://127.0.0.1:${server.address().port}/${script}`);
  await page.waitForFunction('window.measure');
  const result = await page.evaluate(code);
  await page.close();
  return result;
};
console.log(`Chromium ${browser.version()}, the lower quartile of ${samples} samples, in ms. Load ${loadavg().map((load) => load.toFixed(0)).join(' ')}`);

for (const [script, name] of [[0, 'parts'], [1, 'runtime']].filter(([, name]) => (only ?? name) === name)) {
  for (const isDisplayed of [false, true]) {
    const { same, ...result } = await evaluate(script, `measure(${samples}, ${isDisplayed})`);
    console.log(`${name}, ${isDisplayed ? 'script and layout, displayed' : 'script, not displayed'}`);
    for (const [operation, { script: times, total }] of Object.entries(result)) {
      const [before, after] = isDisplayed ? total : times;
      console.log(`  ${operation.padEnd(24)} before ${before.toFixed(3).padStart(9)}  now ${after.toFixed(3).padStart(9)}  ${((after / before - 1) * 100).toFixed(1).padStart(6)} %`);
    }
    if (!same) throw new Error('the two sides give different views');
  }
}

if ((only ?? 'hydration') === 'hydration') {
console.log('parts, hydration of 1,000 rows: before, now, now without the rule for typed text in a row');
for (const [name, times] of Object.entries(await evaluate(2, `measure(${samples})`))) {
  const typed = times.pop();
  console.log(`  ${name.padEnd(38)} ${times.map((time) => (time === null ? '-' : time.toFixed(2)).padStart(8)).join('')}  field 500 then: ${JSON.stringify(typed)}`);
}
}
console.log(`Load at the end ${loadavg().map((load) => load.toFixed(0)).join(' ')}`);
await browser.close();
server.close();
