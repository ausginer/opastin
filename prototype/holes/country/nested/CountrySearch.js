// Compiled from CountrySearch.tsx by compiler/compile.mjs
import { Translate } from "../translate.js";
import * as CountryRow from "./CountryRow.js";
import * as Status from "./Status.js";
import * as Panel from "./Panel.js";
import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '../../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '../../parts/reactive.js';
const T0 = template(["<main","><label>"," <input type=\"search\"","","></label>","","</main>"], [[REF, "main"], [CHILD], [REF, "query"], [PROP, "value", true], [CHILD], [CHILD]]);
const T1 = template(["","<ul",">","</ul>",""], [[CHILD], [REF, "results"], [CHILD], [CHILD]], true);
const T2 = template(["<p",">","</p>"], [[REF, "empty"], [TEXT]]);
const T3 = template(["<ul","",">","</ul>"], [[REF, "chips"], [ATTR, "aria-label"], [CHILD]]);
const T4 = template(["<li><button",">","</button></li>"], [[REF, "chip"], [TEXT]]);
const T5 = template(["<p>","</p>"], [[TEXT]]);

export const init = ({ query = "", trip = [] }, use) => ({
	query,
	trip,
	translate: use(Translate)
});
export function CountrySearch({ countries }, { query, trip, translate }, refs) {
	const q = query.trim().toLowerCase();
	const match = countries.filter((c) => c.name.toLowerCase().includes(q));
	const byCode = new Map(countries.map((c) => [c.code, c]));
	return h(T0, [translate("Country"), query, hc(Panel, { "children": h(T1, [hc(Status, { "count": match.length }), match.map((c) => hc(CountryRow, { "country": c, "checked": trip.includes(c.code) }, c.code)), (!match.length ? h(T2, [translate("Nothing found")]) : null)]), "heading": translate("Results") }), (trip.length ? h(T3, [translate("Your trip"), trip.map((code) => h(T4, [byCode.get(code).name], code))]) : h(T5, [translate("No trip yet")]))]);
}

// Client: the same view as a graph.
export function client({ countries }, { query, trip, translate }, node, use) {
  const q = computed(() => query.value.trim().toLowerCase());
  const match = computed(() => countries.value.filter((c) => c.name.toLowerCase().includes(q.value)));
  const byCode = computed(() => new Map(countries.value.map((c) => [c.code, c])));
  const [root, n] = instantiate(T0, node);
  child(n[1], () => translate.value("Country"));
  prop(n[3], "value", () => query.value, true);
  const fragmentRefs0 = {};
  const fragment0 = fragment(T1, (f0) => {
    const c1 = component(f0[0], Status, { "count": () => match.value.length }, use);
    const list0 = list(f0[2], () => match.value, (c) => c.code, (item0, node) => {
      const r0 = instance(CountryRow, { "country": () => item0.value, "checked": () => trip.value.includes(item0.value.code) }, node, use);
      return { root: r0.root, row: r0.root };
    });
    const when0 = when(f0[3], () => (!match.value.length ? 0 : -1), [
      (node) => {
        const [broot0_0, b0_0] = instantiate(T2, node);
        text(b0_0[1], () => translate.value("Nothing found"));
        return { root: broot0_0, empty: b0_0[0] };
      },
    ]);
    Object.assign(fragmentRefs0, { results: f0[1], row: rowRefs(list0, "row"), empty: branchRef(when0, "empty") });
  });
  const c0 = component(n[4], Panel, { "children": () => fragment0, "heading": () => translate.value("Results") }, use);
  const when1 = when(n[5], () => (trip.value.length ? 0 : 1), [
    (node) => {
      const [broot1_0, b1_0] = instantiate(T3, node);
      attr(b1_0[1], "aria-label", () => translate.value("Your trip"));
      const list1 = list(b1_0[2], () => trip.value, (code) => code, (item1, node) => {
        const [root1, r1] = instantiate(T4, node);
        text(r1[1], () => byCode.value.get(item1.value).name);
        return { root: root1, chip: r1[0] };
      });
      return { root: broot1_0, chips: b1_0[0], chip: rowRefs(list1, "chip") };
    },
    (node) => {
      const [broot1_1, b1_1] = instantiate(T5, node);
      text(b1_1[0], () => translate.value("No trip yet"));
      return { root: broot1_1 };
    },
  ]);
  return { root, refs: { main: n[0], query: n[2], ...fragmentRefs0, chips: branchRef(when1, "chips"), chip: branchRef(when1, "chip", true) } };
}

export const meta = { view: CountrySearch };
const rowOf = (rows, event) => {
	for (const [key, el] of rows) if (el.contains(event.target)) return key;
};
// The checkbox lives in CountryRow; its change event bubbles to the list as it always does.
export function runtime(props, { query, trip }, refs) {
	refs.query.addEventListener("input", () => query.value = refs.query.value);
	refs.results.addEventListener("change", (event) => {
		const code = rowOf(refs.row.value, event);
		if (code) trip.value = trip.value.includes(code) ? trip.value.filter((c) => c !== code) : [...trip.value, code];
	});
	// The chips come and go with the trip, so their clicks are caught where they always are.
	refs.main.addEventListener("click", (event) => {
		const code = rowOf(refs.chip.value, event);
		if (code) trip.value = trip.value.filter((c) => c !== code);
	});
}
