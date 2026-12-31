// The benchmark driven through the compiled Bench.tsx.
import { mount } from '../parts/reactive.js';
import * as Bench from './Bench.compiled.js';
import { labels } from './data.js';

let model;
const mod = { ...Bench, runtime: (props, m) => { model = m; } };

let nextId = 1;
const build = (n) => labels(n).map((label) => ({ id: nextId++, label }));
export function setup(host) {
  mount(mod, {}, host);
  const m = model;
  return {
    run: (n) => { m.rows.value = build(n); },
    add: (n) => { m.rows.value = [...m.rows.value, ...build(n)]; },
    update: () => { m.rows.value = m.rows.value.map((r, i) => (i % 10 ? r : { ...r, label: r.label + ' !!!' })); },
    clear: () => { m.rows.value = []; },
    swap: () => { const l = m.rows.value.slice(); if (l.length > 998) { const x = l[1]; l[1] = l[998]; l[998] = x; m.rows.value = l; } },
    select: (id) => { m.selected.value = id; },
    remove: (id) => { const l = m.rows.value; m.rows.value = l.toSpliced(l.findIndex((r) => r.id === id), 1); },
    idAt: (i) => m.rows.value[i].id,
  };
}
