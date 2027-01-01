// Times packages/runtime against the prototype's runtime on the same signal engine, in
// Chromium: the table of the prototype's benchmark, and the long text of
// runtime-1/reader.mjs. Run it from the repository's root:
//   node .plan/checks/runtime-4/speed.mjs [samples] [script]
//
// With `script`, the views aren't displayed, and the displayed run is left out.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { rolldown } from 'rolldown';

const PROTOTYPE = 'c355c9501e7c2c74a50858cd1760c9223d98864c';
const samples = Number(process.argv[2] ?? 40);
const isScriptOnly = process.argv[3] === 'script';
const show = (path) =>
  execFileSync('git', ['show', `${PROTOTYPE}:prototype/holes/${path}`], { encoding: 'utf8' });
const runtime = (name) => JSON.stringify(new URL(`../../../packages/runtime/src/${name}.ts`, import.meta.url).pathname);

const ROW = "['<tr', '><td class=\"col-md-1\">', '</td><td class=\"col-md-4\"><a>', '</a></td><td class=\"col-md-1\"><a><span class=\"glyphicon glyphicon-remove\" aria-hidden=\"true\"></span></a></td><td class=\"col-md-6\"></td></tr>']";
const TABLE = "['<table class=\"table table-hover table-striped test-data\"><tbody>', '</tbody></table>']";
const SENTENCE = "['<li', '><p lang=\"fi\">', '</p><p>', '</p></li>']";
const TEXT = "['<ol>', '</ol>']";

const sources = {
  'rt.js': show('rt.js'),
  'dom.js': show('parts/dom.js'),
  'reactive.js': show('parts/reactive.js'),
  'preact.js': show('parts/preact.js'),
  'data.js': show('bench/data.js'),
  prototype: `
    import { template, ATTR, TEXT, CHILD } from 'rt.js';
    import { setEngine, mount, instantiate, list, attr, text } from 'reactive.js';
    import { preact } from 'preact.js';
    setEngine(preact);
    const ROW = template(${ROW}, [[ATTR, 'class'], [TEXT], [TEXT]]);
    const TABLE = template(${TABLE}, [[CHILD]]);
    const SENTENCE = template(${SENTENCE}, [[ATTR, 'aria-current'], [TEXT], [TEXT]]);
    const OL = template(${TEXT}, [[CHILD]]);
    const define = (outer, row, name, mark, first, second) => (host) => {
      let model;
      const { dispose } = mount({
        init: () => ({ rows: [], current: 0 }),
        client(props, { rows, current }, node) {
          const [root, holes] = instantiate(outer, node);
          list(holes[0], () => rows.value, (item) => item.id, (item, node) => {
            const [root, holes] = instantiate(row, node);
            attr(holes[0], name, () => mark(item.value.id === current.value));
            text(holes[1], () => first(item.value));
            text(holes[2], () => second(item.value));
            return { root };
          });
          return { root, refs: {} };
        },
        runtime: (props, given) => { model = given; },
      }, {}, host);
      return { model, end() { dispose(); host.replaceChildren(); } };
    };
    export const createTable = define(TABLE, ROW, 'class', (is) => (is ? 'danger' : ''), (item) => item.id, (item) => item.label);
    export const createText = define(OL, SENTENCE, 'aria-current', (is) => is && 'true', (item) => item.finnish, (item) => item.translation);`,
  runtime: `
    import { mount } from ${runtime('index')};
    import { attribute, content, fragment, list } from ${runtime('generated')};
    const holes = (name) => [{ kind: 'attribute', name }, { kind: 'content' }, { kind: 'content' }];
    const ROW = { chunks: ${ROW}, holes: holes('class') };
    const TABLE = { chunks: ${TABLE}, holes: [{ kind: 'content' }] };
    const SENTENCE = { chunks: ${SENTENCE}, holes: holes('aria-current') };
    const OL = { chunks: ${TEXT}, holes: [{ kind: 'content' }] };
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
    export const createTable = define(TABLE, ROW, 'class', (is) => (is ? 'danger' : ''), (item) => item.id, (item) => item.label);
    export const createText = define(OL, SENTENCE, 'aria-current', (is) => is && 'true', (item) => item.finnish, (item) => item.translation);`,
  harness: `
    import { labels } from 'data.js';
    const quartile = (times) => times.sort((a, b) => a - b)[times.length >> 2];
    let nextId = 1;
    const build = (count) => labels(count).map((label) => ({ id: nextId++, label }));
    const words = 'Hyvää huomenta kaikille jotka lukevat tätä pitkää tekstiä junassa'.split(' ');
    const write = (count) => Array.from({ length: count }, (_, id) => ({ id, finnish: words.map((word, index) => words[(id + index) % words.length]).join(' '), translation: null }));
    const edit = (view, change) => { view.model.rows.value = change(view.model.rows.value); };
    // name, the view, the share of the samples, the preparation, the action, its repeats
    const CASES = [
      ['create 1,000', 'table', 1, (view) => edit(view, () => []), (view) => edit(view, () => build(1000)), 1],
      ['create 10,000', 'table', 0.2, (view) => edit(view, () => []), (view) => edit(view, () => build(10000)), 1],
      ['replace 1,000', 'table', 1, (view) => edit(view, () => build(1000)), (view) => edit(view, () => build(1000)), 1],
      ['append 1,000', 'table', 1, (view) => edit(view, () => build(1000)), (view) => edit(view, (rows) => [...rows, ...build(1000)]), 1],
      ['change every tenth', 'table', 0.5, (view) => edit(view, () => build(1000)), (view) => edit(view, (rows) => rows.map((item, i) => (i % 10 ? item : { ...item, label: item.label + ' !!!' }))), 5],
      ['swap two', 'table', 0.5, (view) => edit(view, () => build(1000)), (view) => edit(view, (rows) => { const next = rows.slice(); [next[1], next[998]] = [next[998], next[1]]; return next; }), 10],
      ['remove one', 'table', 0.5, (view) => edit(view, () => build(1000)), (view, i) => edit(view, (rows) => rows.toSpliced(4 + i, 1)), 10],
      ['clear 1,000', 'table', 1, (view) => edit(view, () => build(1000)), (view) => edit(view, () => []), 1],
      ...[500, 5000].flatMap((count) => {
        const share = 250 / count + 0.1;
        const prepare = (view) => { edit(view, () => write(count)); view.model.current.value = 0; };
        return [
          ['text of ' + count, 'text', share, (view) => edit(view, () => []), (view) => edit(view, () => write(count)), 1],
          ['next sentence, ' + count, 'text', share, prepare, (view, i) => { view.model.current.value = i + 1; }, 10],
          ['a translation, ' + count, 'text', share, prepare, (view, i) => edit(view, (rows) => rows.with(i, { ...rows[i], translation: 'Good morning' })), 10],
          ['every translation, ' + count, 'text', share, prepare, (view) => edit(view, (rows) => rows.map((item) => ({ ...item, translation: 'Good morning' }))), 1],
          ['the end, ' + count, 'text', share, prepare, (view) => { view.end(); }, 1],
        ];
      }),
    ];
    export function measure(sides, samples, isDisplayed) {
      const hosts = sides.map(() => {
        const host = document.createElement('div');
        host.hidden = !isDisplayed;
        document.body.append(host);
        return host;
      });
      const create = { table: 'createTable', text: 'createText' };
      const result = {};
      for (const [name, view, share, prepare, action, repeats] of CASES) {
        const script = [[], []], total = [[], []];
        const isEnd = name.startsWith('the end');
        const start = (side) => sides[side][create[view]](hosts[side]);
        const views = sides.map((_, side) => start(side));
        for (let sample = -5; sample < Math.max(samples * share, 5); sample++) {
          // The order changes, so neither side always follows the other's garbage.
          for (const side of sample % 2 ? [0, 1] : [1, 0]) {
            prepare(views[side]); document.body.offsetHeight;
            let a = 0, b = 0;
            for (let i = 0; i < repeats; i++) {
              const begin = performance.now();
              action(views[side], i);
              const end = performance.now();
              document.body.offsetHeight;
              a += end - begin; b += performance.now() - begin;
            }
            if (sample >= 0) { script[side].push(a / repeats); total[side].push(b / repeats); }
            if (isEnd) views[side] = start(side);
          }
        }
        for (const view of views) view.end();
        result[name] = { script: script.map(quartile), total: total.map(quartile) };
      }
      const texts = sides.map((_, side) => {
        const view = sides[side].createText(hosts[side]);
        edit(view, () => write(100)); view.model.current.value = 5; edit(view, (rows) => rows.toSpliced(3, 1).toReversed().map((item) => ({ ...item, translation: 'a' })));
        const html = hosts[side].innerHTML.replace(/<!--.*?-->/g, '');
        view.end();
        return html;
      });
      result.same = texts[0] === texts[1] && texts[0].length > 1000;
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
          ? `import * as prototype from 'prototype'; import * as runtime from 'runtime'; import { measure } from 'harness'; window.measure = (samples, isDisplayed) => measure([prototype, runtime], samples, isDisplayed);`
          : (sources[id.slice(1)] ?? null),
    },
  ],
  // The prototype has no dependency of this repository.
  resolve: { alias: { '@preact/signals-core': new URL('../../../node_modules/@preact/signals-core/dist/signals-core.mjs', import.meta.url).pathname } },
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
  response.end(`<!doctype html><meta charset="utf-8"><body><script type="module">${output[0].code}</script>`);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: 'chromium' });
console.log(`Chromium ${browser.version()}, the lower quartile of ${samples} samples, in ms`);

for (const isDisplayed of isScriptOnly ? [false] : [false, true]) {
  const page = await browser.newPage();
  page.on('pageerror', (error) => { console.log(error); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction('window.measure');
  const { same, ...result } = await page.evaluate(`measure(${samples}, ${isDisplayed})`);
  console.log(isDisplayed ? 'script and layout, displayed' : 'script, not displayed');

  for (const [name, { script, total }] of Object.entries(result)) {
    const [before, after] = isDisplayed ? total : script;
    console.log(`  ${name.padEnd(24)} prototype ${before.toFixed(3).padStart(9)}  runtime ${after.toFixed(3).padStart(9)}  ${((after / before - 1) * 100).toFixed(1).padStart(6)} %`);
  }

  if (!same) {
    throw new Error('the two sides give different views');
  }

  await page.close();
}

await browser.close();
server.close();
