// What does a long text cost, and what does each way to mark the current sentence?
// node reader.mjs, from a checkout with node_modules, with @preact/signals-core where SIGNALS points.
import { chromium } from 'playwright';
import { rolldown } from 'rolldown';

const ENTRY = 'virtual:entry';
const code = `
import { AttributePart, ContentPart, FreshNodes, ListPart } from 'parts';
import { computed, effect, signal, untracked } from 'signals';
const LIST = { chunks: ['<ol>', '</ol>'], holes: [{ kind: 'content' }] };
const ROW = { chunks: ['<li', '><p lang="fi">', '</p><p>', '</p></li>'], holes: [{ kind: 'attribute', name: 'aria-current' }, { kind: 'content' }, { kind: 'content' }] };
const words = 'Hyvää huomenta kaikille jotka lukevat tätä pitkää tekstiä junassa'.split(' ');
const text = (count) => Array.from({ length: count }, (_, id) => ({ id, finnish: words.map((word, index) => words[(id + index) % words.length]).join(' '), translation: null }));
let runs = 0;
function mount(count, selects) {
  const sentences = signal(text(count)), current = signal(0), ends = [];
  const marks = new Map();
  let marked;
  if (selects) ends.push(effect(() => {
    const next = current.value;
    untracked(() => { const before = marks.get(marked), after = marks.get(next); marked = next; if (before) before.value = false; if (after) after.value = true; });
  }));
  const nodes = new FreshNodes(LIST);
  const list = new ListPart(nodes.place(), (item) => item.id, (first) => {
    const item = signal(first), nodes = new FreshNodes(ROW), own = [];
    const bind = (part, source) => own.push(effect(() => { runs++; part.write(source()); }));
    let mark;
    if (selects) marks.set(first.id, (mark = signal(first.id === marked)));
    bind(new AttributePart(nodes.element(), 'aria-current'), selects ? () => mark.value && 'true' : () => item.value.id === current.value && 'true');
    bind(new ContentPart(nodes.place()), () => item.value.finnish);
    bind(new ContentPart(nodes.place()), () => item.value.translation);
    return { nodes, update(next) { item.value = next; }, dispose() { for (const end of own) end(); marks.delete(first.id); } };
  });
  ends.push(effect(() => { const items = sentences.value; untracked(() => list.write(items)); }));
  document.body.replaceChildren(nodes.root);
  return { sentences, current, end() { for (const end of ends) end(); list.dispose(); } };
}
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
function measure(times, run) {
  const script = [], withLayout = [];
  runs = 0;
  for (let i = 0; i < times; i++) {
    const start = performance.now(); run(i); script.push(performance.now() - start);
    document.body.offsetHeight; withLayout.push(performance.now() - start);
  }
  return { script: +median(script).toFixed(3), withLayout: +median(withLayout).toFixed(2), effects: runs / times };
}
window.measure = (count) => {
  const result = {};
  for (const selects of [false, true]) {
    const name = selects ? 'selector' : 'comparison';
    let app;
    result['mount, ' + name] = measure(5, () => { app?.end(); app = mount(count, selects); });
    result['next sentence, ' + name] = measure(41, (i) => { app.current.value = i + 1; });
    if (selects) {
      result['one translation'] = measure(41, (i) => { app.sentences.value = app.sentences.value.with(i, { ...app.sentences.value[i], translation: 'Good morning' }); });
      result['all translations at once'] = measure(3, (i) => { app.sentences.value = app.sentences.value.map((item) => ({ ...item, translation: 'Good morning ' + i })); });
    }
    app.end();
  }
  return result;
};
`;
const bundle = await rolldown({
  input: ENTRY,
  resolve: { alias: { parts: new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname, signals: process.env.SIGNALS } },
  plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? code : null) }],
});
const { output } = await bundle.generate({ format: 'iife' });
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.setContent('<p>');
await tab.addScriptTag({ content: output[0].code });
for (const count of [500, 5000]) console.log(count, 'sentences, median ms', await tab.evaluate((count) => window.measure(count), count));
await browser.close();
