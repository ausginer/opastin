// Dissolved output for the same view as ours.js: one list part, three parts per row.
// The compiler rewrote 'id === selected' inside a row keyed by id into a selector: a change reruns two rows, not all.
import { template, ATTR, TEXT, CHILD } from '../rt.js';
import { mount, instantiate, list, attr, text, selector } from '../parts/reactive.js';
import { labels } from './data.js';

const T_row = template(
  ['<tr', '><td class="col-md-1">', '</td><td class="col-md-4"><a>', '</a></td><td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>'],
  [[ATTR, 'class'], [TEXT], [TEXT]],
);
const T_app = template(['<table class="table table-hover table-striped test-data"><tbody>', '</tbody></table>'], [[CHILD]]);
const init = () => ({ rows: [], selected: 0 });
function client(props, { rows, selected }, node) {
  const [root, n] = instantiate(T_app, node);
  const isSelected = selector(() => selected.value);
  list(n[0], () => rows.value, (r) => r.id, (item, node) => {
    const [root, r] = instantiate(T_row, node);
    attr(r[0], 'class', () => (isSelected(item.value.id) ? 'danger' : ''));
    text(r[1], () => item.value.id);
    text(r[2], () => item.value.label);
    return { root };
  });
  return { root, refs: {} };
}
let model;
const mod = { init, client, runtime: (props, m) => { model = m; } };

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
