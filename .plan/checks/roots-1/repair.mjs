// A component whose view is a condition or has several roots: where does the repair of a mismatch happen?
// node repair.mjs, from a checkout with node_modules. The code that stands for `runtime` is the least that this needs.
import { chromium } from 'playwright';
import { rolldown } from 'rolldown';

const ENTRY = 'virtual:entry';
const code = `
import { ContentPart, FreshNodes, Mismatch, ServerCursor, ServerNodes, renderToString } from 'parts';
const content = { kind: 'content' }, place = { kind: 'place' };
const T = {
  parent: { chunks: ['<main><input>', '', '</main>'], holes: [place, place] },
  section: { chunks: ['<section>', '', '</section>'], holes: [place, place] },
  alone: { chunks: ['', ''], holes: [place] },
  two: { chunks: ['<dt>', '</dt><dd>', '</dd>'], holes: [content, content] },
  one: { chunks: ['<p>', '</p>'], holes: [content] },
};
let repaired = [];
// A description is { name, t, v }; one with a name is a component.
const server = (d) => d && typeof d === 'object' ? { template: T[d.t], values: d.v.map(server) } : d;
const make = (d, cursor) => {
  const nodes = cursor ? new ServerNodes(T[d.t], cursor) : new FreshNodes(T[d.t]);
  for (const value of d.v) {
    const part = new ContentPart(nodes.place());
    const next = value && typeof value === 'object' ? (cursor) => component(value, cursor) : value;
    cursor ? part.hydrate(next, cursor) : part.write(next);
  }
  if (cursor) nodes.end();
  return { nodes, dispose() {} };
};
// Only a template with one root element says which of the server's nodes the component has.
const component = (d, cursor) => {
  if (!cursor || !d.name || T[d.t].chunks[0] === '' || d.t === 'two') return make(d, cursor);
  const start = cursor.next;
  try { return make(d, cursor); } catch (error) {
    if (!(error instanceof Mismatch) || !(start instanceof Element)) throw error;
    const group = make(d); start.replaceWith(group.nodes.root); repaired.push(d.name); return group;
  }
};
const page = (status, second) => ({ name: 'page', t: 'parent', v: [{ name: 'box', t: 'section', v: [{ name: 'status', ...status }, 'after'] }, { name: 'second', ...second }] });
const text = (value) => ({ t: 'alone', v: [value] });
const one = (value) => ({ t: 'one', v: [value] }), two = (a, b) => ({ t: 'two', v: [a, b] });
window.result = {};
for (const [name, before, after] of [
  ['the same', page({ t: 'alone', v: [one('a')] }, two('b', 'c')), page({ t: 'alone', v: [one('a')] }, two('b', 'c'))],
  ['a condition is the view, another branch', page({ t: 'alone', v: [one('a')] }, one('b')), page({ t: 'alone', v: [two('x', 'y')] }, one('b'))],
  ['a condition is the view, nothing on the server', page(text(null), one('b')), page({ t: 'alone', v: [one('a')] }, one('b'))],
  ['two roots, another text in the second', page(one('a'), two('b', 'c')), page(one('a'), two('b', 'z'))],
]) {
  repaired = [];
  const host = document.createElement('div');
  host.innerHTML = renderToString(server(before));
  const old = [...host.querySelectorAll('*')];
  // At the root, the whole host is rendered again, and nothing is left to walk.
  const cursor = new ServerCursor(host);
  const group = component(after, cursor);
  if (!repaired.includes(after.name)) cursor.finish();
  const html = host.innerHTML.replaceAll('<!---->', '');
  window.result[name] = { right: html === renderToString(server(after)), repaired, kept: old.filter((element) => host.contains(element)).map((element) => element.localName).join() };
}
`;
const bundle = await rolldown({
  input: ENTRY,
  resolve: { alias: { parts: new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname } },
  plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? code : null) }],
});
const { output } = await bundle.generate({ format: 'iife' });
const browser = await chromium.launch();
const tab = await browser.newPage();
tab.on('pageerror', (error) => console.error(error));
await tab.addScriptTag({ content: output[0].code });
for (const [name, result] of Object.entries(await tab.evaluate(() => window.result))) console.log(name.padEnd(48), JSON.stringify(result));
await browser.close();
