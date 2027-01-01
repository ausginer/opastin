// What does `parts` at 36f804f do in the cases that its contract leaves open?
// node questions.mjs, from a checkout with node_modules.
import { createServer } from 'node:http';
import { chromium, firefox, webkit } from 'playwright';
import { rolldown } from 'rolldown';

const ENTRY = 'virtual:entry';
const code = `
import { ContentPart, FreshNodes, ListPart, PropertyPart, ServerCursor, ServerNodes, renderToString } from 'parts';
const result = (window.result = {});
const attempt = (run) => { try { return run() ?? 'no error'; } catch (error) { return error.constructor.name + ': ' + error.message; } };
const property = (name, server, editable) => ({ kind: 'property', name, server, editable });
const host = (html) => { const host = document.createElement('div'); host.innerHTML = html; document.body.append(host); return host; };
const hydrate = (host, template, value) => {
  const cursor = new ServerCursor(host), nodes = new ServerNodes(template, cursor);
  const part = new PropertyPart(nodes.element(), template.holes[0]);
  const changed = part.hydrate(value, cursor);
  nodes.end(); cursor.finish();
  return { part, changed };
};
// 2: the attribute that the server writes for a property, and a form's reset
{
  const INPUT = { chunks: ['<form><input', '></form>'], holes: [property('value', { attribute: 'value' }, true)] };
  const server = host(renderToString({ template: INPUT, values: ['a'] }));
  hydrate(server, INPUT, 'a');
  const nodes = new FreshNodes(INPUT); new PropertyPart(nodes.element(), INPUT.holes[0]).write('a');
  const fresh = host(''); fresh.append(nodes.root);
  const read = (host) => { const input = host.querySelector('input'), before = input.value; host.querySelector('form').reset(); return { attribute: input.getAttribute('value'), before, afterReset: input.value }; };
  result['a property of the server'] = { hydrated: read(server), fresh: read(fresh) };
}
// 2: would the attribute alone do in a fresh render?
{
  const video = document.importNode(Object.assign(document.createElement('template'), { innerHTML: '<video></video>' }).content, true).firstChild;
  video.setAttribute('muted', '');
  result['muted'] = { attributeAfterCreation: video.muted, fromTheParser: host('<video muted></video>').firstChild.muted };
}
// 3: an old value of the server, of a property that the user can't change and of one that he can
{
  const METER = { chunks: ['<progress max="9"', '></progress>'], holes: [property('value', { attribute: 'value' })] };
  const old = host(renderToString({ template: METER, values: [3] }));
  result['an old value'] = attempt(() => { const { part } = hydrate(old, METER, 5); const hydrated = old.firstChild.value; part.write(5); return { hydrated, afterWritingTheSame: old.firstChild.value }; });
  const DETAILS = { chunks: ['<details', '><summary>more</summary></details>'], holes: [property('open', { attribute: 'open' }, true)] };
  const opened = host(renderToString({ template: DETAILS, values: [false] }));
  opened.querySelector('summary').click();
  result['details that the user opened'] = { attribute: opened.firstChild.getAttribute('open'), changed: hydrate(opened, DETAILS, false).changed, open: opened.firstChild.open };
}
// 4: a row that throws after another new one
{
  const ROW = { chunks: ['<li>', '</li>'], holes: [{ kind: 'content' }] }, LIST = { chunks: ['<ul>', '</ul>'], holes: [{ kind: 'content' }] };
  const told = [], nodes = new FreshNodes(LIST);
  const list = new ListPart(nodes.place(), ({ key }) => key, (item) => {
    if (item.key === 'throws') throw new Error('row');
    const nodes = new FreshNodes(ROW), part = new ContentPart(nodes.place()); part.write(item.text);
    return { nodes, update(next) { part.write(next.text); }, dispose() { told.push(item.key); } };
  });
  list.write([{ key: 'a', text: 'old' }]);
  const error = attempt(() => list.write([{ key: 'a', text: 'new' }, { key: 'b', text: 'b' }, { key: 'throws' }]));
  result['a row that throws'] = { error, html: nodes.root.outerHTML, told };
}
// 6: a hole in a template element, and static elements that the parser reads in another way in a page
{
  const INSIDE = { chunks: ['<div><template><p>', '</p></template></div>'], holes: [{ kind: 'content' }] };
  result['a hole in a template'] = attempt(() => { new FreshNodes(INSIDE).place(); });
  for (const html of ['<div><noscript><p>no script</p></noscript></div>', '<div><template><p>inert</p></template></div>']) {
    const STATIC = { chunks: [html], holes: [] };
    result['static ' + html] = null;
    window.pages = [...(window.pages ?? []), STATIC];
  }
}
// The page itself parses these, because innerHTML isn't the page's parser.
window.hydrateStatic = (index) => attempt(() => { const cursor = new ServerCursor(document.querySelector('#s' + index)), nodes = new ServerNodes(window.pages[index], cursor); nodes.end(); cursor.finish(); });
`;
const bundle = await rolldown({
  input: ENTRY,
  resolve: { alias: { parts: new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname } },
  plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? code : null) }],
});
const { output } = await bundle.generate({ format: 'iife' });
const page = '<!doctype html><section id="s0"><div><noscript><p>no script</p></noscript></div></section><section id="s1"><div><template><p>inert</p></template></div></section>';
const server = createServer((_, response) => response.writeHead(200, { 'content-type': 'text/html' }).end(page));
await new Promise((resolve) => server.listen(0, resolve));
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch();
  const tab = await browser.newPage();
  tab.on('pageerror', (error) => console.error(error));
  await tab.goto(`http://localhost:${server.address().port}/`);
  await tab.addScriptTag({ content: output[0].code });
  const result = await tab.evaluate(() => {
    const names = Object.keys(window.result).filter((name) => name.startsWith('static'));
    names.forEach((name, index) => { window.result[name] = window.hydrateStatic(index); });
    return window.result;
  });
  console.log(name);
  for (const [key, value] of Object.entries(result)) console.log('  ', key.padEnd(62), JSON.stringify(value));
  await browser.close();
}
server.close();
