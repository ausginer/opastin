// Compiled from Status.tsx by compiler/compile.mjs
import { Translate } from "../translate.js";
import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '../../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '../../parts/reactive.js';
const T0 = template(["<p role=\"status\">"," ","</p>"], [[CHILD], [CHILD]]);

export const init = (props, use) => ({ translate: use(Translate) });
export function Status({ count }, { translate }) {
	return h(T0, [count, translate("found")]);
}

// Client: the same view as a graph.
export function client({ count }, { translate }, node, use) {
  const [root, n] = instantiate(T0, node);
  child(n[0], () => count.value);
  child(n[1], () => translate.value("found"));
  return { root, refs: {  } };
}

export const meta = { view: Status };
