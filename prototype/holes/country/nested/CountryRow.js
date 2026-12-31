// Compiled from CountryRow.tsx by compiler/compile.mjs
import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '../../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '../../parts/reactive.js';
const T0 = template(["<li><span>","</span><span slot=\"support\">","</span><input type=\"checkbox\"","","></li>"], [[TEXT], [TEXT], [ATTR, "aria-label"], [PROP, "checked", true]]);

export function CountryRow({ country, checked }) {
	return h(T0, [country.name, country.currencies.join(", "), country.name, checked]);
}

// Client: the same view as a graph.
export function client({ country, checked }, _, node, use) {
  const [root, n] = instantiate(T0, node);
  text(n[0], () => country.value.name);
  text(n[1], () => country.value.currencies.join(", "));
  attr(n[2], "aria-label", () => country.value.name);
  prop(n[3], "checked", () => checked.value, true);
  return { root, refs: {  } };
}

export const meta = { view: CountryRow };
