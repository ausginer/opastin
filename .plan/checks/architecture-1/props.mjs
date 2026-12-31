// What a child does when its parent changes a prop that init copied: copied alone, linked in runtime(), and given a new key.
// Copy into prototype/holes of proto/pure-view-1 after 'aube install' there, then: REPO=<a checkout with node_modules> node props.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { REPO } = process.env;
const { rolldown } = await import(REPO + '/node_modules/rolldown/dist/index.mjs');
const pw = createRequire(REPO + '/package.json')('playwright');
writeFileSync('probe-props-entry.js', `
import './parts/use-preact.js';
import { template, h, PROP, CHILD, REF } from './rt.js';
import { mount, instantiate, prop, component, list, instance, effect, signal, scope } from './parts/reactive.js';
const T = template(['<input', '', '>'], [[REF, 'q'], [PROP, 'value', true]]);
const child = (link) => ({
  init: ({ query }) => ({ query }),
  client: (p, { query }, node) => { const [root, n] = instantiate(T, node); prop(n[1], 'value', () => query.value, true); return { root, refs: { q: n[0] } }; },
  runtime: (props, { query }, refs) => { refs.q.addEventListener('input', () => (query.value = refs.q.value)); if (link) effect(() => { query.value = props.query.value; }); },
});
const P = template(['<main>', '</main>'], [[CHILD]]);
const parent = (c) => ({ init: ({ q }) => ({ q }), client: (_, { q }, node, use) => { const [root, n] = instantiate(P, node); component(n[0], c, { query: () => q.value }, use); return { root, refs: {} }; } });
const keyed = (c) => ({ init: ({ q }) => ({ q }), client: (_, { q }, node, use) => { const [root, n] = instantiate(P, node); list(n[0], () => [q.value], (x) => x, (item, node) => ({ root: instance(c, { query: () => item.value }, node, use).root })); return { root, refs: {} }; } });
const run = (mod, hydrate) => {
  const host = document.createElement('div'); document.body.append(host);
  if (hydrate) { host.innerHTML = '<main><input value="a"></main>'; host.querySelector('input').value = 'typed early'; }
  const { model } = mount(mod, { q: 'a' }, host, { hydrate });
  const input = () => host.querySelector('input'), first = input(), out = { start: first.value };
  model.q.value = 'b'; out.parentChanged = input().value;
  input().value = 'typed'; input().dispatchEvent(new Event('input', { bubbles: true }));
  model.q.value = 'b'; out.parentSetsTheSame = input().value;
  model.q.value = 'c'; out.parentChangedAgain = input().value; out.sameElement = input() === first;
  return out;
};
// When runtime() runs for a child that is made after the mount, and what is left of its effect once the child is gone.
const late = () => {
  const seen = [], outside = signal(0); let runs = 0;
  const c = { ...child(false), runtime: (props, model, refs) => { seen.push(refs.q.isConnected); effect(() => { outside.value; runs++; }); return () => seen.push('cleanup'); } };
  const host = document.createElement('div'); document.body.append(host);
  const { model, dispose } = mount(keyed(c), { q: 'a' }, host);
  model.q.value = 'b'; dispose(); runs = 0; outside.value++;
  return { connectedWhenRuntimeRuns: seen, effectRunsAfterDispose: runs };
};
window.result = { late: late(), copied: run(parent(child(false))), linked: run(parent(child(true))), linkedHydrated: run(parent(child(true)), true), keyed: run(keyed(child(false))) };
`);
const b = await rolldown({ input: 'probe-props-entry.js', platform: 'browser' });
const { output } = await b.generate({ format: 'iife' });
for (const e of ['chromium', 'firefox', 'webkit']) { const br = await pw[e].launch(), p = await br.newPage(); p.on('pageerror', (x) => console.log(x.message)); await p.setContent('<!doctype html><body>'); await p.addScriptTag({ content: output[0].code }); const r = await p.evaluate(() => window.result); console.log(e); for (const k in r) console.log('  ', k.padEnd(16), JSON.stringify(r[k])); await br.close(); }
