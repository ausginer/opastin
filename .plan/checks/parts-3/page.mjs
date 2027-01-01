// The browser's side of probe.mjs.
import { ContentPart, FreshNodes, ListPart, ServerCursor, ServerNodes, renderToString } from '../../../packages/parts/src/index.ts';
import { Instance } from '../../../packages/parts/tests/support/instance.ts';
import { models, served } from './models.mjs';

const result = (window.result = {});
const content = { kind: 'content' }, place = { kind: 'place' };
const attribute = (name) => ({ kind: 'attribute', name });
const property = (name, server, editable) => ({ kind: 'property', name, server, editable });
const attempt = (run) => { try { return run() ?? 'no error'; } catch (error) { return error.constructor.name + ': ' + error.message; } };
const host = (html = '') => { const host = document.createElement('div'); host.innerHTML = html; document.body.append(host); return host; };
const log = () => ({ disposed: [], changed: [] });
const fresh = (item) => { const at = host(), instance = new Instance(item, log()); at.append(instance.nodes.root); return { at, instance }; };
const hydrate = (at, item) => { const told = log(), cursor = new ServerCursor(at), instance = new Instance(item, told, cursor); cursor.finish(); return { at, instance, told }; };
const hydrateServer = (item) => hydrate(host(renderToString(item)), item);
const clean = (at) => at.innerHTML.replaceAll('<!---->', '');

// 1: nesting that the parser changes, which no condition of property 5 names
for (const [name, outer, inner] of [
  ['div in p', ['<p>a', '</p>'], '<div>b</div>'],
  ['a in a', ['<a href="#">a', '</a>'], '<a href="#">b</a>'],
  ['li in li', ['<li>a', '</li>'], '<li>b</li>'],
  ['text in table', ['<table>', '<tbody></tbody></table>'], null],
]) {
  const item = { template: { chunks: outer, holes: [place] }, values: [inner ? { template: { chunks: [inner], holes: [] }, values: [] } : 'b'] };
  result['nesting: ' + name] = { fresh: clean(fresh(item).at), server: clean(host(renderToString(item))), hydration: attempt(() => { hydrateServer(item); }) };
}
// 2: an attribute with a namespace
{
  const item = { template: { chunks: ['<svg><defs><rect id="r" width="9" height="9"></rect></defs><use', '></use></svg>'], holes: [attribute('xlink:href')] }, values: ['#r'] };
  const read = (at) => { const use = at.querySelector('use'); return { namespace: use.attributes[0].namespaceURI, href: use.href.baseVal, width: use.getBBox().width }; };
  const none = { ...item, values: [null] };
  const updated = hydrateServer(none); updated.instance.update(item);
  result['xlink:href'] = { server: read(host(renderToString(item))), fresh: read(fresh(item).at), updated: read(updated.at) };
}
// 3: a property whose limit comes after it
{
  const holes = [property('value', { attribute: 'value' }, true), attribute('max')];
  const item = (value, max) => ({ template: { chunks: ['<input type="range"', '', '>'], holes }, values: [value, max] });
  const read = ({ at }) => at.querySelector('input').value;
  const updated = fresh(item('50', 100)); updated.instance.update(item('150', 200));
  result['range, value before max'] = { server: read(hydrateServer(item('150', 200))), fresh: read(fresh(item('150', 200))), updated: read(updated) };
}
// 4: a mismatch that a group repairs, and the properties of its old nodes
{
  const writes = [];
  customElements.define('x-data', class extends HTMLElement { set data(value) { writes.push([value, this.isConnected]); } });
  const ROW = { chunks: ['<p><x-data', '></x-data>', '</p>'], holes: [property('data', 'nothing'), place] };
  const cursor = new ServerCursor(host('<p><x-data></x-data>old</p>'));
  const nodes = new ServerNodes({ chunks: ['', ''], holes: [place] }, cursor), part = new ContentPart(nodes.place());
  part.hydrate((server) => {
    const item = { template: ROW, values: [1, 'new'] }, start = server.next;
    try { return new Instance(item, log(), server); } catch { const group = new Instance(item, log()); start.replaceWith(group.nodes.root); return group; }
  }, cursor);
  nodes.end(); cursor.finish();
  result['a repaired group: [value, connected] of each write'] = writes;
}
// 5: the properties of a select's options
{
  const OPTION = { chunks: ['<option', '>', '</option>'], holes: [property('selected', { attribute: 'selected' }, true), content] };
  const item = (chosen) => ({ template: { chunks: ['<select>', '</select>'], holes: [content] }, values: [[0, 1, 2].map((key) => ({ key, template: OPTION, values: [key === chosen, key] }))] });
  const read = ({ at }) => at.querySelector('select').selectedIndex;
  result['select: hydrated, fresh, reported, both updated to 2 - i'] = [0, 1, 2].map((chosen) => {
    const server = hydrateServer(item(chosen)), made = fresh(item(chosen));
    const first = [read(server), read(made), server.told.changed.length];
    for (const { instance } of [server, made]) instance.update(item(2 - chosen));
    return [...first, read(server), read(made)].join();
  });
  result['select without a selected option: reported as changed'] = hydrateServer(item(9)).told.changed.length;
}
// 6: errors while a kept row is updated, and while a key is read, after a new row was made
{
  const ROW = { chunks: ['<li>', '</li>'], holes: [content] }, told = [];
  const nodes = new FreshNodes({ chunks: ['<ul>', '</ul>'], holes: [content] });
  const list = new ListPart(nodes.place(), (item) => { if (item.noKey) throw new Error('key'); return item.key; }, (item) => {
    const nodes = new FreshNodes(ROW), part = new ContentPart(nodes.place()); part.write(item.key);
    return { nodes, update(next) { if (next.broken) throw new Error('update'); }, dispose() { told.push(item.key); } };
  });
  list.write([{ key: 'a' }, { key: 'b' }]);
  const errors = [attempt(() => { list.write([{ key: 'c' }, { key: 'a', broken: true }]); }), attempt(() => { list.write([{ key: 'd' }, { noKey: true }]); })];
  const kept = nodes.root.textContent; list.write([{ key: 'b' }, { key: 'c' }, { key: 'a' }]);
  result['errors in update and in the key'] = { errors, kept, told: [...told], next: nodes.root.textContent };
}
// 7: lists as the roots of rows, rendered, hydrated and written one after another
{
  const expected = models.map((model) => clean(host(renderToString(model))));
  const wrong = { fresh: 0, hydrated: 0, updatedFresh: 0, updatedHydrated: 0 };
  const a = fresh(models[0]), b = hydrateServer(models[0]);
  models.forEach((model, index) => {
    wrong.fresh += clean(fresh(model).at) !== expected[index];
    wrong.hydrated += clean(hydrateServer(model).at) !== expected[index];
    a.instance.update(model); wrong.updatedFresh += clean(a.at) !== expected[index];
    b.instance.update(model); wrong.updatedHydrated += clean(b.at) !== expected[index];
  });
  result['random lists in lists: wrong of ' + models.length] = wrong;
}
// 8: what the page's own parser made of the server's string, which came in small chunks
window.hydrateSections = (sections) => {
  const wrong = { mismatch: [], changedElements: 0, differentHtml: 0 };
  sections.forEach((section, index) => {
    const before = section.innerHTML, elements = [...section.querySelectorAll('*')];
    try { hydrate(section, served[index]); } catch (error) { wrong.mismatch.push(index + ': ' + error.message.slice(0, 90)); return; }
    const now = [...section.querySelectorAll('*')];
    wrong.changedElements += now.length !== elements.length || now.some((element, i) => element !== elements[i]);
    wrong.differentHtml += clean(section) !== before;
  });
  return { sections: sections.length, ...wrong };
};
