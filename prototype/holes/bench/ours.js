// What the compiler would emit for:
//   view: (_, { rows, selected }) => (
//     <table class="table table-hover table-striped test-data"><tbody>
//       {rows.map(({ id, label }) => (
//         <tr key={id} class={id === selected ? 'danger' : ''}>
//           <td class="col-md-1">{id}</td><td class="col-md-4"><a>{label}</a></td>
//           <td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true" /></a></td><td class="col-md-6" />
//         </tr>))}
//     </tbody></table>)
import { template, h, mount, ATTR, TEXT, CHILD } from '../rt.js';
import { labels } from './data.js';

const T_row = template(
  ['<tr', '><td class="col-md-1">', '</td><td class="col-md-4"><a>', '</a></td><td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>'],
  [[ATTR, 'class'], [TEXT], [TEXT]],
);
const T_app = template(['<table class="table table-hover table-striped test-data"><tbody>', '</tbody></table>'], [[CHILD]]);
const init = () => ({ rows: [], selected: 0 });
const Bench = ({}, { rows, selected }) => h(T_app, [rows.map(({ id, label }) => h(T_row, [id === selected ? 'danger' : '', id, label], id))]);
let model;
const runtime = (props, m) => { model = m; };
const mod = { init, runtime, meta: { view: Bench } };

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
