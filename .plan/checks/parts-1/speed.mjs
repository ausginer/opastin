// Times the keyed list of packages/parts against the prototype's `ListPart`, with
// the same rows and plain values, in Chromium. Run it from the repository's root:
//   node .plan/checks/parts-1/speed.mjs [samples] [script]
//
// With `script`, the table isn't displayed, and the displayed run is left out.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { rolldown } from 'rolldown';

const PROTOTYPE = 'c355c9501e7c2c74a50858cd1760c9223d98864c';
const samples = Number(process.argv[2] ?? 40);
const isScriptOnly = process.argv[3] === 'script';
const show = (path) =>
  execFileSync('git', ['show', `${PROTOTYPE}:prototype/holes/${path}`], { encoding: 'utf8' });

const CHUNKS = "['<tr', '><td class=\"col-md-1\">', '</td><td class=\"col-md-4\"><a>', '</a></td><td class=\"col-md-1\"><a><span class=\"glyphicon glyphicon-remove\" aria-hidden=\"true\"></span></a></td><td class=\"col-md-6\"></td></tr>']";
const TABLE = "['<table class=\"table table-hover table-striped test-data\"><tbody>', '</tbody></table>']";

const sources = {
  'rt.js': show('rt.js'),
  'parts/dom.js': show('parts/dom.js'),
  'data.js': show('bench/data.js'),
  // The prototype's runtime imports it, and its parts don't use it.
  '@preact/signals-core': 'export const signal = 0, computed = 0, effect = 0, batch = 0; export class Signal {}',
  prototype: `
    import { template, ATTR, TEXT, CHILD } from 'rt.js';
    import { instantiate, AttributePart, NodePart, ListPart } from 'parts/dom.js';
    const ROW = template(${CHUNKS}, [[ATTR, 'class'], [TEXT], [TEXT]]);
    const TABLE = template(${TABLE}, [[CHILD]]);
    export function createList(host) {
      const [root, holes] = instantiate(TABLE);
      const list = new ListPart(holes[0], (item) => item.id, (item) => {
        const [root, holes] = instantiate(ROW);
        const name = new AttributePart(holes[0], 'class'), id = new NodePart(holes[1]), label = new NodePart(holes[2]);
        const update = (item) => { name.commit(item.selected ? 'danger' : ''); id.commit(item.id); label.commit(item.label); };
        update(item);
        return { root, update, dispose() {} };
      });
      host.append(root);
      return (items) => list.commit(items);
    }`,
  parts: `
    import { AttributePart, ContentPart, FreshNodes, ListPart } from ${JSON.stringify(new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname)};
    const ROW = { chunks: ${CHUNKS}, holes: [{ kind: 'attribute', name: 'class' }, { kind: 'content' }, { kind: 'content' }] };
    const TABLE = { chunks: ${TABLE}, holes: [{ kind: 'content' }] };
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
    }`,
  harness: `
    import { labels } from 'data.js';
    const quartile = (times) => times.sort((a, b) => a - b)[times.length >> 2];
    function createTable(createList, host) {
      const write = createList(host);
      let items = [], nextId = 1;
      const set = (next) => { items = next; write(items); };
      const build = (count) => labels(count).map((label) => ({ id: nextId++, label }));
      const run = (count) => set(build(count));
      return {
        host, run,
        clear: () => set([]),
        append: () => set([...items, ...build(1000)]),
        change: () => set(items.map((item, i) => (i % 10 ? item : { ...item, label: item.label + ' !!!' }))),
        swap: () => { const next = items.slice(); [next[1], next[998]] = [next[998], next[1]]; set(next); },
        remove: (i) => set(items.toSpliced(4 + i, 1)),
      };
    }
    const CASES = [
      ['create 1,000', 1, (table) => table.clear(), (table) => table.run(1000), 1],
      ['create 10,000', 0.2, (table) => table.clear(), (table) => table.run(10000), 1],
      ['replace 1,000', 1, (table) => table.run(1000), (table) => table.run(1000), 1],
      ['append 1,000', 1, (table) => table.run(1000), (table) => table.append(), 1],
      ['change every tenth', 0.5, (table) => table.run(1000), (table) => table.change(), 5],
      ['swap two', 0.5, (table) => table.run(1000), (table) => table.swap(), 10],
      ['remove one', 0.5, (table) => table.run(1000), (table, i) => table.remove(i), 10],
      ['clear 1,000', 1, (table) => table.run(1000), (table) => table.clear(), 1],
    ];
    export function measure(factories, samples, isDisplayed) {
      const tables = factories.map((createList) => {
        const host = document.createElement('div');
        host.hidden = !isDisplayed;
        document.body.append(host);
        return createTable(createList, host);
      });
      const result = {};
      for (const [name, share, prepare, action, repeats] of CASES) {
        const script = [[], []], total = [[], []];
        for (let sample = -5; sample < samples * share; sample++) {
          // The order changes, so neither side always follows the other's garbage.
          for (const side of sample % 2 ? [0, 1] : [1, 0]) {
            const table = tables[side];
            prepare(table); document.body.offsetHeight;
            let a = 0, b = 0;
            for (let i = 0; i < repeats; i++) {
              const start = performance.now();
              action(table, i);
              const end = performance.now();
              document.body.offsetHeight;
              a += end - start; b += performance.now() - start;
            }
            if (sample >= 0) { script[side].push(a / repeats); total[side].push(b / repeats); }
          }
        }
        for (const table of tables) table.clear();
        result[name] = { script: script.map(quartile), total: total.map(quartile) };
      }
      const texts = tables.map((table) => {
        table.run(1000); table.swap(); table.change(); table.remove(0);
        return [...table.host.querySelectorAll('tr')].map((row) => row.children.length).join('|');
      });
      result.same = texts[0] === texts[1];
      return result;
    }`,
};

const build = await rolldown({
  input: 'entry',
  plugins: [
    {
      name: 'sources',
      resolveId: (id) => {
        const key = id.replace(/^(?:\.\.?\/)+/, '');
        return key === 'entry' || key in sources ? `\0${key}` : null;
      },
      load: (id) =>
        id === '\0entry'
          ? `import { createList as prototype } from 'prototype'; import { createList as parts } from 'parts'; import { measure } from 'harness'; window.measure = (samples, isDisplayed) => measure([prototype, parts], samples, isDisplayed);`
          : (sources[id.slice(1)] ?? null),
    },
  ],
});
const { output } = await build.generate({ format: 'esm', minify: true });
await build.close();
const server = createServer((request, response) => {
  // The two headers give `performance.now()` its finer resolution.
  response.writeHead(200, {
    'content-type': 'text/html',
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-embedder-policy': 'require-corp',
  });
  response.end(`<!doctype html><body><script type="module">${output[0].code}</script>`);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: 'chromium' });
console.log(`Chromium ${browser.version()}, the lower quartile of ${samples} samples, in ms`);

for (const isDisplayed of isScriptOnly ? [false] : [false, true]) {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction('window.measure');
  const { same, ...result } = await page.evaluate(`measure(${samples}, ${isDisplayed})`);
  console.log(isDisplayed ? 'script and layout, displayed' : 'script, not displayed');

  for (const [name, { script, total }] of Object.entries(result)) {
    const [before, after] = isDisplayed ? total : script;
    console.log(`  ${name.padEnd(20)} prototype ${before.toFixed(3).padStart(9)}  parts ${after.toFixed(3).padStart(9)}  ${((after / before - 1) * 100).toFixed(1).padStart(6)} %`);
  }

  if (!same) {
    throw new Error('the two sides give different tables');
  }

  await page.close();
}

await browser.close();
server.close();
