// Hydration throws in the middle of the walk: who has to end the groups that it had finished before?
// node failed-walk.mjs, from a checkout with node_modules. PARTS is the path to the package's src/index.ts, and SIGNALS the one to
// the module of @preact/signals-core. The code that stands for `runtime` is the least that this needs, and no model for it.
import { chromium, firefox, webkit } from 'playwright';
import { rolldown } from 'rolldown';

const ENTRY = 'virtual:entry';
const code = `
import { ContentPart, FreshNodes, ListPart, Mismatch, ServerCursor, ServerNodes, renderToString } from 'parts';
import { effect, signal, untracked } from 'signals';
const place = { kind: 'place' }, content = { kind: 'content' };
const T = {
  page: { chunks: ['<main>', '<ul>', '</ul>', '</main>'], holes: [place, content, place] },
  box: { chunks: ['<section>', '</section>'], holes: [content] },
  row: { chunks: ['<li>', '</li>'], holes: [content] },
  nested: { chunks: ['<li>', '<ul>', '</ul></li>'], holes: [place, content] },
};
// A group is { name, t, v, repairs }. A value is a text, a signal of a text, a group, or a signal of rows.
// A signal has a field t of its own.
const isGroup = (value) => typeof value?.t === 'string';
const server = (value) => {
  const now = value?.peek ? value.peek() : value;
  if (Array.isArray(now)) return now.map(server);
  return isGroup(now) ? { template: T[now.t], values: now.v.map(server) } : now;
};
let way, live, ended, twice;
const make = (group, cursor, outer) => {
  const own = { groups: new Set(), stops: [], parts: [], over: false, end() {
    if (own.over) { twice.push(group.name); return; }
    own.over = true; ended.push(group.name);
    for (const stop of own.stops) stop();
    if (way === 'its own record') { outer?.groups.delete(own); for (const inner of [...own.groups]) inner.end(); }
    else for (const part of own.parts) part.dispose();
  } };
  if (way === 'its own record') outer?.groups.add(own);
  const bind = (run) => { const stop = effect(run), name = {}; live.add(name); own.stops.push(() => { stop(); live.delete(name); }); };
  try {
    const nodes = cursor ? new ServerNodes(T[group.t], cursor) : new FreshNodes(T[group.t]);
    for (const value of group.v) {
      let first = cursor;
      const fill = (part, next) => untracked(() => { const from = first; first = undefined; from ? part.hydrate(next, from) : part.write(next); });
      if (Array.isArray(value?.peek?.())) {
        const list = new ListPart(nodes.place(), (row) => row.name, (row, cursor) => component(row, cursor, own));
        own.parts.push(list);
        bind(() => fill(list, value.value));
      } else {
        const part = new ContentPart(nodes.place());
        own.parts.push(part);
        if (value === BROKEN) throw new TypeError('not a Mismatch');
        if (isGroup(value)) fill(part, (cursor) => component(value, cursor, own));
        else bind(() => fill(part, value.peek ? value.value : value));
      }
    }
    if (cursor) nodes.end();
    return { nodes, update() {}, dispose: own.end };
  } catch (error) { own.end(); throw error; }
};
const component = (group, cursor, outer) => {
  if (!cursor || !group.repairs) return make(group, cursor, outer);
  const start = cursor.next;
  try { return make(group, cursor, outer); } catch (error) {
    if (!(error instanceof Mismatch)) throw error;
    const fresh = make(group, undefined, outer); start.replaceWith(fresh.nodes.root); return fresh;
  }
};
const BROKEN = {};
const row = (name, text = name, repairs = false) => ({ name, t: 'row', v: [signal(text)], repairs });
const nested = (name, rows) => ({ name, t: 'nested', v: [signal(name), signal(rows)] });
const page = (rows, after = 'after') => ({ name: 'page', t: 'page', v: [{ name: 'box', t: 'box', v: [signal('box')] }, signal(rows), signal(after)], repairs: true });
const CASES = {
  'nothing differs': [page([row('a'), row('b'), row('c')]), page([row('a'), row('b'), row('c')])],
  'the third row differs': [page([row('a'), row('b'), row('c', 'old')]), page([row('a'), row('b'), row('c')])],
  'a text after the list differs': [page([row('a'), row('b')], 'old'), page([row('a'), row('b')])],
  'a row of a list in the second row differs': [page([row('a'), nested('b', [row('b1'), row('b2', 'old')])]), page([row('a'), nested('b', [row('b1'), row('b2')])])],
  'the third row repairs itself': [page([row('a'), row('b'), row('c', 'old')]), page([row('a'), row('b'), row('c', 'c', true)])],
  'the third row throws another error': [page([row('a'), row('b'), row('c')]), page([row('a'), row('b'), { name: 'c', t: 'row', v: [BROKEN] }])],
};
const host = document.createElement('div');
document.body.append(host);
const html = () => host.innerHTML.replaceAll('<!---->', '');
const reset = () => { live = new Set(); ended = []; twice = []; };
const result = {};
for (way of ['the parts', 'its own record']) {
  const lines = (result['the caller ends groups through ' + way] = {});
  for (const [name, [old, now]] of Object.entries(CASES)) {
    reset();
    let wanted = 0, same = '';
    try { host.replaceChildren(make(now).nodes.root); wanted = live.size; same = html(); } catch {}
    reset();
    host.innerHTML = renderToString(server(old));
    let error = 'none', top;
    try { const cursor = new ServerCursor(host); top = component(now, cursor); cursor.finish(); } catch (caught) { error = caught.constructor.name; }
    const line = { leaves: error, liveEffects: live.size, wanted, ended: ended.join(' '), twice: twice.join(' '), html: error === 'none' ? html() === same : html() };
    top?.dispose();
    line.liveAfterTheEnd = live.size;
    lines[name] = line;
  }
  // A later write, in which a new row throws after another new row, and then the end.
  reset();
  const now = page([row('a'), row('b')]);
  host.innerHTML = renderToString(server(now));
  const cursor = new ServerCursor(host), top = component(now, cursor); cursor.finish();
  const before = live.size;
  try { now.v[1].value = [...now.v[1].peek(), row('c'), { name: 'd', t: 'row', v: [BROKEN] }]; } catch {}
  const line = { before, liveEffects: live.size, ended: ended.join(' ') };
  top.dispose();
  lines['a later write fails'] = { ...line, twice: twice.join(' '), liveAfterTheEnd: live.size };
}
window.result = result;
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
  await tab.setContent('<!doctype html>');
  await tab.addScriptTag({ content: output[0].code });
  console.log(engine.name(), browser.version());
  for (const [way, lines] of Object.entries(await tab.evaluate(() => window.result))) {
    console.log(`  ${way}`);
    for (const [name, line] of Object.entries(lines)) console.log(`    ${name}: ${JSON.stringify(line)}`);
  }
  await browser.close();
}
