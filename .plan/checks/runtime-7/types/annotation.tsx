// When is an annotation of the props in `view` an error, after an `init` that takes them without one?
// It goes to packages/runtime/tests/types, and `just typecheck` is its run. At d5bd233, only D and the four of `wrong` are errors.
import { component, effect } from '@opastinjs/runtime';
type P = { id: string };
// A: view has the props alone
const A = component({ init: (_) => ({ count: 0 }), view: ({ id }: P) => <p>{id}</p> });
// B: the same, and init reads the props
const B = component({ init: (props) => ({ copied: props.id }), view: ({ id }: P) => <p>{id}</p> });
// C: every parameter of view has an annotation
const C = component({ init: (props) => ({ copied: props.id }), view: ({ id }: P, { copied }: { copied: string }) => <p lang={id}>{copied}</p> });
// D: the model has none
const D = component({ init: (_) => ({ count: 0 }), view: ({ id }: P, { count }) => <p lang={id}>{count}</p> });
// E: as A, with a runtime
const E = component({ init: (_) => ({ count: 0 }), view: (_: P) => <p />, runtime: ({ id }, { count }) => { effect(() => { const text: string = id.value; const n: number = count.value; void [text, n]; }); } });
export const right = [<A id="a" />, <B id="a" />, <C id="a" />, <E id="a" />];
export const wrong = [<A id={1} />, <B id={1} />, <C id={1} />, <E id={1} />];
void D;
