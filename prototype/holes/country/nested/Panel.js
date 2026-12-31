// Compiled from Panel.tsx by compiler/compile.mjs
import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '../../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '../../parts/reactive.js';
const T0 = template(["<section><h2>","</h2>","</section>"], [[TEXT], [CHILD]]);

export function Panel({ heading, children }) {
	return h(T0, [heading, children]);
}

// Client: the same view as a graph.
export function client({ heading, children }, _, node, use) {
  const [root, n] = instantiate(T0, node);
  text(n[0], () => heading.value);
  child(n[1], () => children.value);
  return { root, refs: {  } };
}

export const meta = { view: Panel };
