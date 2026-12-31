// Adapted from js-framework-benchmark frameworks/keyed/solid-next (Ryan Carniato), with the operations exposed.
import { createSignal, createStore, flush, For } from 'solid-js';
import { render } from '@solidjs/web';
import { labels } from './data.js';

let nextId = 1;
const build = (n) => labels(n).map((l) => { const [label, setLabel] = createSignal(l); return { id: nextId++, label, setLabel }; });
export function setup(host) {
  let api;
  render(() => {
    const [data, setData] = createSignal([]);
    const [selected, setSelected] = createStore({ selected: null });
    api = {
      run: (n) => setData(build(n)),
      add: (n) => setData((d) => [...d, ...build(n)]),
      update: () => { for (let i = 0, d = data(), len = d.length; i < len; i += 10) d[i].setLabel((l) => l + ' !!!'); },
      clear: () => setData([]),
      swap: () => { const list = data().slice(); if (list.length > 998) { const item = list[1]; list[1] = list[998]; list[998] = item; setData(list); } },
      select: (id) => setSelected((s) => { const prev = s.selected; if (prev != null && id !== prev) delete s[prev]; s[id] = true; s.selected = id; }),
      remove: (id) => setData((d) => d.toSpliced(d.findIndex((r) => r.id === id), 1)),
      idAt: (i) => data()[i].id,
      flush,
    };
    return (
      <table class="table table-hover table-striped test-data">
        <tbody>
          <For each={data()}>
            {(row) => {
              const { id: rowId, label } = row;
              return (
                <tr class={selected[rowId] ? 'danger' : ''}>
                  <td class="col-md-1" textContent={rowId} />
                  <td class="col-md-4"><a textContent={label()} /></td>
                  <td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true" /></a></td>
                  <td class="col-md-6" />
                </tr>
              );
            }}
          </For>
        </tbody>
      </table>
    );
  }, host);
  return api;
}
