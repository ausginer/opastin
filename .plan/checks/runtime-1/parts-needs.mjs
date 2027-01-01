// Does the package `parts` at 3de0038 have what `runtime` needs from it?
// node parts-needs.mjs, from a checkout with node_modules.
import { chromium } from 'playwright';
import { rolldown } from 'rolldown';

const ENTRY = 'virtual:entry';
const code = `
import { ContentPart, FreshNodes, ListPart, Mismatch, PropertyPart, ServerCursor, ServerNodes, renderToString } from 'parts';
const place = { kind: 'place' }, content = { kind: 'content' };
const ONLY_PLACE = { chunks: ['', ''], holes: [place] };
const HOST = { chunks: ['<main><p>before</p>', '<p>after</p></main>'], holes: [place] };
const TWO = { chunks: ['<main>', '', '</main>'], holes: [place, place] };
const ROW = { chunks: ['<li>', '</li>'], holes: [content] };
const LOADING = { chunks: ['<p>Loading</p>'], holes: [] };
const NODES = { chunks: ['<b', '>', '</b>'], holes: [{ kind: 'property', name: 'data', server: 'nothing' }, content] };
const result = {};
const nodesOf = (template, cursor) => cursor ? new ServerNodes(template, cursor) : new FreshNodes(template);
const fill = (part, value, cursor) => cursor ? part.hydrate(value, cursor) : part.write(value);
const row = (item, cursor) => {
  if (item === 'throws') throw new Error('row');
  const nodes = nodesOf(ROW, cursor), part = new ContentPart(nodes.place());
  fill(part, item, cursor); if (cursor) nodes.end();
  return { nodes, update(next) { part.write(next); }, dispose() { disposed.push(item); } };
};
let disposed = [], list;
const rows = (items) => (cursor) => {
  const nodes = nodesOf(ONLY_PLACE, cursor);
  list = new ListPart(nodes.place(), (item) => item, row);
  fill(list, items, cursor); if (cursor) nodes.end();
  return { nodes, dispose() { list.dispose(); } };
};
const loading = (cursor) => { const nodes = nodesOf(LOADING, cursor); if (cursor) nodes.end(); return { nodes, dispose() {} }; };
const host = document.querySelector('main').parentNode;
const html = () => host.innerHTML.replaceAll('<!---->', '');

// view: text ? text.sentences.map(...) : <p>Loading</p>, so a branch is a list alone
for (const way of ['fresh', 'hydrated']) for (const start of [['a', 'b'], []]) {
  const value = start.map((item) => ({ template: ROW, values: [item] }));
  host.innerHTML = way === 'hydrated' ? renderToString({ template: HOST, values: [{ template: ONLY_PLACE, values: [value] }] }) : '';
  const cursor = way === 'hydrated' ? new ServerCursor(host) : undefined;
  const nodes = nodesOf(HOST, cursor), part = new ContentPart(nodes.place());
  fill(part, rows(start), cursor);
  if (cursor) { nodes.end(); cursor.finish(); } else host.append(nodes.root);
  const seen = [html()];
  list.write(['b', 'c', 'a']); seen.push(html());
  part.write(loading); seen.push(html());
  part.write(rows(['z'])); seen.push(html());
  result['a branch that is a list, ' + way + ', ' + start.length] = seen.map((text) => text.replace('<main><p>before</p>', '').replace('<p>after</p></main>', ''));
}
// A row, or a template, that throws while it is made: does the place keep what it had?
{
  host.innerHTML = '';
  const nodes = new FreshNodes(HOST), part = new ContentPart(nodes.place());
  part.write(rows(['a', 'b'])); host.append(nodes.root); disposed = [];
  let thrown = []; const attempt = (run) => { try { run(); } catch (error) { thrown.push(error.message); } };
  attempt(() => list.write(['b', 'n', 'throws', 'a'])); const afterRow = html();
  attempt(() => part.write(() => { throw new Error('template'); })); const afterTemplate = html();
  list.write(['b']); const again = html();
  part.write(null);
  result['a creation that throws'] = { thrown, afterRow, afterTemplate, again, empty: html(), disposed };
}
// A component repairs its own mismatch. What happens to a write that its first attempt put off?
{
  host.innerHTML = '<main><b>server</b><b>two</b></main>';
  const cursor = new ServerCursor(host), nodes = new ServerNodes(TWO, cursor);
  const old = host.querySelector('b'), written = [];
  Object.defineProperty(old, 'data', { set(value) { written.push('dropped element gets ' + value); } });
  const component = (text) => (cursor) => {
    const make = (cursor) => {
      const nodes = nodesOf(NODES, cursor), data = new PropertyPart(nodes.element(), NODES.holes[0]), part = new ContentPart(nodes.place());
      fill(data, text, cursor); fill(part, text, cursor); if (cursor) nodes.end();
      return { nodes, dispose() {} };
    };
    const start = cursor.next;
    try { return make(cursor); } catch (error) {
      if (!(error instanceof Mismatch)) throw error;
      const group = make(); start.replaceWith(group.nodes.root); return group;
    }
  };
  new ContentPart(nodes.place()).hydrate(component('client'), cursor);
  new ContentPart(nodes.place()).hydrate(component('two'), cursor);
  nodes.end(); cursor.finish();
  result['a repaired component'] = { html: html(), data: [...host.querySelectorAll('b')].map((element) => element.data), written };
}
window.result = result;
`;
const bundle = await rolldown({
  input: ENTRY,
  resolve: { alias: { parts: new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname } },
  plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? code : null) }],
});
const { output } = await bundle.generate({ format: 'iife' });
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.setContent('<div><main></main></div>');
await tab.addScriptTag({ content: output[0].code });
console.log(JSON.stringify(await tab.evaluate(() => window.result), null, 1));
await browser.close();
