// Compiled from Bench.tsx by compiler/compile.mjs
import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '../parts/reactive.js';
const T0 = template(["<table class=\"table table-hover table-striped test-data\"><tbody>","</tbody></table>"], [[CHILD]]);
const T1 = template(["<tr","><td class=\"col-md-1\">","</td><td class=\"col-md-4\"><a>","</a></td><td class=\"col-md-1\"><a><span class=\"glyphicon glyphicon-remove\" aria-hidden=\"true\"></span></a></td><td class=\"col-md-6\"></td></tr>"], [[ATTR, "class"], [TEXT], [TEXT]]);

export const init = () => ({
	rows: [],
	selected: 0
});
export function Bench({}, { rows, selected }) {
	return h(T0, [rows.map(({ id, label }) => h(T1, [id === selected ? "danger" : "", id, label], id))]);
}

// Client: the same view as a graph.
export function client({}, { rows, selected }, node, use) {
  const [root, n] = instantiate(T0, node);
  const isSelected0 = selector(() => selected.value);
  const list0 = list(n[0], () => rows.value, ({ id, label }) => id, (item0, node) => {
    const id$0 = item0.value.id;
    const label$0 = computed(() => item0.value.label);
    const [root0, r0] = instantiate(T1, node);
    attr(r0[0], "class", () => isSelected0(id$0) ? "danger" : "");
    text(r0[1], id$0);
    text(r0[2], () => label$0.value);
    return { root: root0 };
  });
  return { root, refs: {  } };
}

export const meta = { view: Bench };
