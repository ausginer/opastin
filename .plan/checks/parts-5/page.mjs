// The browser's side of probe.mjs.
import { AttributePart, ContentPart, FreshNodes, ListPart, PropertyPart, ServerCursor, ServerNodes, renderToString } from '../../../packages/parts/src/index.ts';
import { Instance } from '../../../packages/parts/tests/support/instance.ts';

const result = (window.result = {});
const content = { kind: 'content' }, place = { kind: 'place' };
const attribute = (name) => ({ kind: 'attribute', name });
const data = { kind: 'property', name: 'data', server: 'nothing' };
const log = () => ({ disposed: [], changed: [] });
const host = (html = '') => { const host = document.createElement('div'); host.innerHTML = html; document.body.append(host); return host; };
const fresh = (item) => { const at = host(); at.append(new Instance(item, log()).nodes.root); return at; };
const attempt = (run) => { try { return run() ?? 'no error'; } catch (error) { return error.constructor.name + ': ' + error.message; } };
const hydrate = (at, item, told = log()) => { const cursor = new ServerCursor(at); new Instance(item, told, cursor); cursor.finish(); };

// 1: the first line feed after each kind of start tag: fresh nodes, which don't read the string, against the server's
{
  const starts = ['<pre>', '<pre/>', '<pre />', '<pre\n>', '<pre\tclass=a>', '<pre title="a<b">', "<pre title='>'>", '<PRE>', '<pre title=a/b>', '<pre a="1"b="2">', '<listing/>', '<textarea>', '<textarea/>', '<textarea rows=2 >', '<pre><!--x-->', '<!--<pre>-->', '<pre-x>', '<i title="<pre>">', '<i title="<pre ">', '<pre><b>', '<pre></pre>', '<div><pre>',
    'static text in RCDATA: ', '<textarea><pre>', '<title>the <pre>', 'parse errors: ', '<pre title=a<b>', "<pre title=it's>", '<pre a<b>'];
  const wrong = [];
  for (const start of starts) for (const value of ['\nx', '\n\nx', 'x']) {
    const item = { template: { chunks: [start, ''], holes: [place] }, values: [value] };
    const made = fresh(item).textContent, read = host(renderToString(item)).textContent;
    if (made !== read) wrong.push([start, value, 'server: ' + read, attempt(() => { hydrate(host(renderToString(item)), item); }).split(':')[0]]);
  }
  result['line feeds: wrong of ' + starts.length * 3] = wrong;
}
// 2: repairs: a row, a row in a repaired row, and a host that isn't in the document
customElements.define('x-data', class extends HTMLElement { set data(value) { window.writes.push(value + (this.old ? ' old' : '')); } });
{
  const ROW = { chunks: ['<p><x-data', '></x-data>', '</p>'], holes: [data, place] };
  const repaired = (item) => (server) => {
    const start = server?.next;
    if (!server) return new Instance(item, log());
    try { return new Instance(item, log(), server); } catch { const group = new Instance(item, log()); start.replaceWith(group.nodes.root); return group; }
  };
  const run = (isConnected, html, items) => {
    window.writes = [];
    const at = host(html); if (!isConnected) at.remove();
    for (const element of at.querySelectorAll('x-data')) element.old = true;
    const cursor = new ServerCursor(at), nodes = new ServerNodes({ chunks: items.map(() => '').concat(''), holes: items.map(() => place) }, cursor);
    for (const item of items) new ContentPart(nodes.place()).hydrate(repaired(item), cursor);
    nodes.end(); cursor.finish();
    return [...window.writes].join(', ');
  };
  const html = '<p><x-data></x-data>a</p><p><x-data></x-data>wrong</p><p><x-data></x-data>c</p>';
  const items = ['a', 'b', 'c'].map((text) => ({ template: ROW, values: [text, text] }));
  result['a repaired group between two others'] = run(true, html, items);
  result['the same, the host is not in the document'] = run(false, html, items);
  const nested = (text) => ({ template: ROW, values: ['outer', { template: ROW, values: ['inner', text] }] });
  result['the inner group differs, the outer one is repaired'] = run(true, '<p><x-data></x-data></p><x-data></x-data>'.replace('</p><x-data></x-data>', 'wrong</p>'), [nested('x')]);
}
// 3: what a failed hydration tells
{
  const ROW = { chunks: ['<li>', '</li>'], holes: [content] }, told = log();
  const item = { template: { chunks: ['<ul>', '</ul>'], holes: [content] }, values: [[1, 2, 3].map((key) => ({ key, template: ROW, values: [key] }))] };
  result['a failed hydration: error and told'] = [attempt(() => { hydrate(host('<ul><li>1</li><li>2</li><li>9</li></ul>'), item, told); }), told.disposed.length];
}
// 4: conditions of property 5: nesting that the examples don't show, and other attributes that the parser gives a namespace
for (const [name, outer, inner] of [['li in div in li', ['<li>a<div>', '</div></li>'], '<li>b</li>'], ['li in span in li', ['<li>a<span>', '</span></li>'], '<li>b</li>'], ['li in ul in li', ['<li>a<ul>', '</ul></li>'], '<li>b</li>'], ['div in span in p', ['<p>a<span>', '</span></p>'], '<div>b</div>']]) {
  const item = { template: { chunks: outer, holes: [place] }, values: [{ template: { chunks: [inner], holes: [] }, values: [] }] };
  result['nesting: ' + name] = { same: fresh(item).innerHTML === host(renderToString(item)).innerHTML, hydration: attempt(() => { hydrate(host(renderToString(item)), item); }) };
}
for (const [tag, name, value] of [['svg', 'xmlns', 'http://www.w3.org/2000/svg'], ['svg', 'xmlns:xlink', 'http://www.w3.org/1999/xlink'], ['svg', 'xml:lang', 'en'], ['svg', 'lang', 'en'], ['svg', 'viewBox', '0 0 9 9']]) {
  const item = { template: { chunks: ['<' + tag, '></' + tag + '>'], holes: [attribute(name)] }, values: [value] };
  const read = (at) => { const text = new XMLSerializer().serializeToString(at.firstChild); return { namespace: at.firstChild.attributes[0].namespaceURI, xml: text, valid: !new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('parsererror') }; };
  const made = read(fresh(item)), server = read(host(renderToString(item)));
  result['a hole ' + name] = { sameNamespace: made.namespace === server.namespace, sameXml: made.xml === server.xml, validXml: [server.valid, made.valid] };
}
// 5: a range whose limits and value change at random, the value last and always valid
{
  let seed = 5; const random = (limit) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * limit); };
  const template = { chunks: ['<input type="range"', '', '', '', '>'], holes: [attribute('min'), attribute('max'), attribute('step'), { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true }] };
  const items = Array.from({ length: 300 }, () => { const step = 1 + random(9), min = random(400) - 200, count = 1 + random(50); return { template, values: [min, min + step * count, step, String(min + step * random(count + 1))] }; });
  const a = host(), instance = new Instance(items[0], log()); a.append(instance.nodes.root);
  const b = host(renderToString(items[0])), cursor = new ServerCursor(b), other = new Instance(items[0], log(), cursor); cursor.finish();
  const wrong = { fresh: 0, updated: 0, hydratedAndUpdated: 0 };
  for (const item of items) {
    const expected = host(renderToString(item)).firstChild.value;
    instance.update(item); other.update(item);
    wrong.fresh += fresh(item).firstChild.value !== expected; wrong.updated += a.firstChild.value !== expected; wrong.hydratedAndUpdated += b.firstChild.value !== expected;
  }
  result['ranges, the value last: wrong of 300'] = wrong;
}
// 6: the time of finish() for 20,000 properties, with the check of the host and as it was before
{
  document.body.replaceChildren();
  const at = host('<section><div><ul>' + '<li><i></i></li>'.repeat(20000) + '</ul></div></section>'), elements = [...at.querySelectorAll('i')];
  const time = (run) => { const times = []; for (let i = 0; i < 9; i++) { const start = performance.now(); run(); times.push(performance.now() - start); } return Number(Math.min(...times).toFixed(2)); };
  result['20,000 properties, in ms'] = {
    check: time(() => { for (const element of elements) if (!at.contains(element)) throw new Error('outside'); }),
    write: time(() => { for (const element of elements) element.data = {}; }),
  };
}
document.body.replaceChildren();
