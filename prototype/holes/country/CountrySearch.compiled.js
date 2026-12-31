// Compiled from CountrySearch.tsx by compiler/compile.mjs
import { Translate } from "./translate.js";
import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '../parts/reactive.js';
const T0 = template(["<main><label>"," <input type=\"search\"","","></label><p role=\"status\">"," ","</p><ul",">","</ul><ul","",">","</ul></main>"], [[CHILD], [REF, "query"], [PROP, "value", true], [CHILD], [CHILD], [REF, "results"], [CHILD], [REF, "chips"], [ATTR, "aria-label"], [CHILD]]);
const T1 = template(["<li><span>","</span><span slot=\"support\">","</span><input type=\"checkbox\"","","","></li>"], [[TEXT], [TEXT], [REF, "match"], [ATTR, "aria-label"], [PROP, "checked", true]]);
const T2 = template(["<li><button",">","</button></li>"], [[REF, "chip"], [TEXT]]);

export const init = ({ query = "", trip = [] }, use) => ({
	query,
	trip,
	translate: use(Translate)
});
export function CountrySearch({ countries }, { query, trip, translate }, refs) {
	const q = query.trim().toLowerCase();
	const match = countries.filter((c) => c.name.toLowerCase().includes(q));
	const byCode = new Map(countries.map((c) => [c.code, c]));
	return h(T0, [translate("Country"), query, match.length, translate("found"), match.map(({ code, name, currencies }) => h(T1, [name, currencies.join(", "), name, trip.includes(code)], code)), translate("Your trip"), trip.map((code) => h(T2, [byCode.get(code).name], code))]);
}

// Client: the same view as a graph.
export function client({ countries }, { query, trip, translate }, node, use) {
  const q = computed(() => query.value.trim().toLowerCase());
  const match = computed(() => countries.value.filter((c) => c.name.toLowerCase().includes(q.value)));
  const byCode = computed(() => new Map(countries.value.map((c) => [c.code, c])));
  const [root, n] = instantiate(T0, node);
  child(n[0], () => translate.value("Country"));
  prop(n[2], "value", () => query.value, true);
  child(n[3], () => match.value.length);
  child(n[4], () => translate.value("found"));
  const list0 = list(n[6], () => match.value, ({ code, name, currencies }) => code, (item0, node) => {
    const code$0 = item0.value.code;
    const name$0 = computed(() => item0.value.name);
    const currencies$0 = computed(() => item0.value.currencies);
    const [root0, r0] = instantiate(T1, node);
    text(r0[0], () => name$0.value);
    text(r0[1], () => currencies$0.value.join(", "));
    attr(r0[3], "aria-label", () => name$0.value);
    prop(r0[4], "checked", () => trip.value.includes(code$0), true);
    return { root: root0, match: r0[2] };
  });
  attr(n[8], "aria-label", () => translate.value("Your trip"));
  const list1 = list(n[9], () => trip.value, (code) => code, (item1, node) => {
    const [root1, r1] = instantiate(T2, node);
    text(r1[1], () => byCode.value.get(item1.value).name);
    return { root: root1, chip: r1[0] };
  });
  return { root, refs: { query: n[1], results: n[5], match: rowRefs(list0, "match"), chips: n[7], chip: rowRefs(list1, "chip") } };
}

export const meta = { view: CountrySearch };
// Which row an event came from: the key whose element contains the target.
const rowOf = (rows, event) => {
	for (const [key, el] of rows) if (el.contains(event.target)) return key;
};
export function runtime(props, { query, trip }, refs) {
	refs.query.addEventListener("input", () => query.value = refs.query.value);
	refs.results.addEventListener("change", (event) => {
		const code = rowOf(refs.match.value, event);
		if (code) trip.value = trip.value.includes(code) ? trip.value.filter((c) => c !== code) : [...trip.value, code];
	});
	refs.chips.addEventListener("click", (event) => {
		const code = rowOf(refs.chip.value, event);
		if (code) trip.value = trip.value.filter((c) => c !== code);
	});
}
