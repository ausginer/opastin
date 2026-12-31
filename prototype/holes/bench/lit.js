import { html, render } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { labels } from './data.js';

let nextId = 1;
const build = (n) => labels(n).map((label) => ({ id: nextId++, label }));
export function setup(host) {
  let rows = [], selected = 0;
  const draw = () => render(html`<table class="table table-hover table-striped test-data"><tbody>${repeat(rows, (r) => r.id, ({ id, label }) => html`<tr class=${id === selected ? 'danger' : ''}><td class="col-md-1">${id}</td><td class="col-md-4"><a>${label}</a></td><td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>`)}</tbody></table>`, host);
  draw();
  const set = (r) => { rows = r; draw(); };
  return {
    run: (n) => set(build(n)),
    add: (n) => set([...rows, ...build(n)]),
    update: () => set(rows.map((r, i) => (i % 10 ? r : { ...r, label: r.label + ' !!!' }))),
    clear: () => set([]),
    swap: () => { const l = rows.slice(); if (l.length > 998) { const x = l[1]; l[1] = l[998]; l[998] = x; set(l); } },
    select: (id) => { selected = id; draw(); },
    remove: (id) => set(rows.toSpliced(rows.findIndex((r) => r.id === id), 1)),
    idAt: (i) => rows[i].id,
  };
}
