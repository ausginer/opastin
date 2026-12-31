// The binding layer: connects sources to parts through a signal engine chosen once with setEngine.
// An engine is { signal(v), computed(fn), effect(fn) -> dispose, untracked(fn), batch(fn), isSignal(x) };
// signal() and computed() return objects with .value, the shape a component's runtime sees.
// Sources in compiled code are plain functions, so the parts never see the engine.
import { instantiate, walks, Mismatch, AttributePart, PropertyPart, NodePart, ChildNodePart, ListPart, BlockPart } from './dom.js';
export { instantiate };

let E = null;
export const setEngine = (engine) => { E = engine; };
export const batch = (fn) => E.batch(fn);
export const computed = (fn) => E.computed(fn);
export const signal = (v) => E.signal(v);
export const effect = (fn) => E.effect(fn);
// Effects alive, effect runs, and components the server rendered differently, for the tests.
export const stats = { live: 0, runs: 0, mismatches: 0 };

// Ownership: every effect belongs to the scope that created it; disposing a scope disposes them.
let OWNER = null, HYDRATING = false, LIVE = null, PENDING = null;
const disposeAll = (own) => { for (let i = 0; i < own.length; i++) own[i](); };
export function scope(fn) {
  const own = [], outer = OWNER;
  OWNER = own;
  try { fn(); } catch (e) { disposeAll(own); throw e; } finally { OWNER = outer; }
  return () => disposeAll(own);
}
const onDispose = (d) => { OWNER?.push(d); };

// One effect per part. While hydrating, its first run adopts what the server wrote.
// A source that is not a function is a value that never changes: written once, with no effect.
function bind(part, src) {
  if (typeof src !== 'function') { if (HYDRATING) { if (part.adopt(src)) LIVE.push(part.el); } else part.commit(src); return; }
  let adopting = HYDRATING;
  const d = E.effect(() => {
    stats.runs++;
    const v = src();
    if (adopting) { adopting = false; if (part.adopt(v)) LIVE.push(part.el); }
    else part.commit(v);
  });
  stats.live++;
  onDispose(() => { d(); stats.live--; });
}
export const attr = (el, name, src) => bind(new AttributePart(el, name), src);
export const prop = (el, name, src, live) => bind(new PropertyPart(el, name, live), src);
export const text = (el, src) => bind(new NodePart(el), src);
export const child = (at, src) => bind(new ChildNodePart(at), src);

// A keyed list: row(item, node) runs once per key, with item as a signal the list updates in place.
export function list(at, src, key, row) {
  const part = new ListPart(at, key, (value, node) => {
    const item = E.signal(value);
    let out;
    const dispose = E.untracked(() => scope(() => { out = row(item, node); }));
    out.update = (v) => { if (item.peek() !== v) item.value = v; };
    out.dispose = dispose;
    return out;
  });
  bind({ adopt: (v) => { E.untracked(() => part.adopt(v)); }, commit: (v) => E.untracked(() => part.commit(v)) }, src);
  onDispose(() => part.dispose());
  return part;
}

// Children a parent passes to a component: a template whose holes the parent binds, to its own signals,
// and which the component places where its view says. Its effects live as long as the place does.
export function fragment(t, bindParts) {
  const start = (r) => { const dispose = E.untracked(() => scope(() => bindParts(r))); onDispose(dispose); return dispose; };
  return {
    mount(parent, before) {
      const [root, r] = instantiate(t), nodes = [...root.childNodes], dispose = start(r);
      parent.insertBefore(root, before);
      return { nodes, remove() { dispose(); for (const n of nodes) n.remove(); } };
    },
    adopt(slot) {
      const before = slot.next ? slot.next.previousSibling : slot.parent.lastChild; // an empty part may put a node before next
      const [, r] = instantiate(t, slot), dispose = start(r), after = r.end(), nodes = [];
      for (let n = before ? before.nextSibling : slot.parent.firstChild; n !== after; n = n.nextSibling) nodes.push(n);
      return { nodes, after, remove() { dispose(); for (const n of nodes) n.remove(); } };
    },
  };
}

// A condition: src gives the index of the branch to show, or -1; branches[i](node) builds it.
export function when(at, src, branches) {
  const part = new BlockPart(at, (i, node) => {
    let out;
    const dispose = E.untracked(() => scope(() => { out = branches[i](node); }));
    out.dispose = dispose;
    return out;
  });
  bind({ adopt: (v) => { E.untracked(() => part.adopt(v)); }, commit: (v) => E.untracked(() => part.commit(v)) }, src);
  onDispose(() => part.dispose());
  return part;
}
// A ref inside a branch: a signal of the element, null while the branch is not shown. A ref to rows
// inside a branch is the rows' Map, empty while the branch is not shown.
export function branchRef(part, name, rows = false) {
  const version = E.signal(0);
  part.changed.push(() => { version.value++; });
  return E.computed(() => {
    version.value;
    const x = part.current?.[name];
    return x == null ? (rows ? new Map() : null) : rows ? x.value : x;
  });
}

// A ref inside a list: a lazy signal of Map<key, element> in row order, new only when the rows change.
export function rowRefs(part, name) {
  const version = E.signal(0);
  part.changed.push(() => { version.value++; });
  return E.computed(() => {
    version.value;
    const out = new Map();
    for (const r of part.rows) out.set(r.key, r[name]);
    return out;
  });
}
// is(key) is true for the one key equal to the source; a change reruns only the two rows it concerns.
export function selector(src) {
  const map = new Map();
  let current;
  const d = E.effect(() => {
    const v = src();
    E.untracked(() => {
      const a = map.get(current), b = map.get(v);
      current = v;
      if (a) a.value = false;
      if (b) b.value = true;
    });
  });
  onDispose(d);
  return (key) => {
    let s = map.get(key);
    if (!s) { s = E.signal(key === current); map.set(key, s); onDispose(() => map.delete(key)); }
    return s.value;
  };
}

// Runs a component's client on the server's nodes. If they are not what the values say, everything the
// attempt made is undone and the component is rendered afresh; the server's element is replaced.
const toModel = (start) => { const model = {}; for (const k in start) model[k] = E.isSignal(start[k]) ? start[k] : E.signal(start[k]); return model; };
function hydrate(run, fresh) {
  const w = walks.length, pending = PENDING.length, live = LIVE.length;
  try {
    let out;
    const dispose = scope(() => { out = run(); for (const n of walks.splice(w)) n.end(); });
    onDispose(dispose);
    return out;
  } catch (e) {
    if (!(e instanceof Mismatch)) throw e;
    console.warn(e.message);
    stats.mismatches++;
    walks.length = w; PENDING.length = pending; LIVE.length = live;
    HYDRATING = false;
    try { return fresh(); } finally { HYDRATING = true; }
  }
}

// A nested component. Its props are read-only signals computed from the parent's sources; its model comes
// from init with the props' first values, as on the server. Its runtime runs once its node is in place:
// during a mount, after the whole graph, so that the replay of early input comes after every runtime.
export function instance(mod, sources, node, use) {
  const p = {}, first = {};
  for (const k in sources) p[k] = E.computed(sources[k]);
  E.untracked(() => { for (const k in p) first[k] = p[k].value; });
  const model = toModel(mod.init ? mod.init(first, use) : {});
  const out = node === undefined ? mod.client(p, model, undefined, use)
    : hydrate(() => mod.client(p, model, node, use), () => { const out = mod.client(p, model, undefined, use); node.replaceWith(out.root); return out; });
  if (mod.runtime) { const run = () => mod.runtime(p, model, out.refs); PENDING ? PENDING.push(run) : run(); }
  return out;
}
// A component in a CHILD hole: its root element takes the place of the empty text node.
export function component(at, mod, sources, use) {
  if (at.nodeType === 3) {
    const out = instance(mod, sources, undefined, use);
    at.parentNode.insertBefore(out.root, at);
    at.remove();
    return out;
  }
  if (!at.next || at.next.nodeType !== 1) throw new Mismatch('hydration: expected a component, found ' + (at.next?.nodeName ?? 'nothing'));
  const out = instance(mod, sources, at.next, use);
  at.after = out.root.nextSibling;
  return out;
}

// Component module: init(props, use), <View>(props, model, refs) for the server, client(props, model, node, use), runtime.
export function mount(mod, props, host, opts = {}) {
  const provide = opts.provide ?? new Map();
  const use = (c) => provide.get(c) ?? E.signal(c.fallback);
  const p = {};
  for (const k in props) p[k] = E.signal(props[k]);
  const model = toModel(opts.model ?? mod.init(props, use)); // a signal from use() stays itself
  const live = (LIVE = []), pending = (PENDING = []), own = [], outer = OWNER;
  let out;
  OWNER = own;
  try {
    if (opts.hydrate) {
      HYDRATING = true;
      out = hydrate(() => mod.client(p, model, host.firstElementChild, use), () => {
        const out = mod.client(p, model, undefined, use);
        host.replaceChildren(out.root);
        return out;
      });
    } else host.append((out = mod.client(p, model, undefined, use)).root);
  } finally { HYDRATING = false; LIVE = PENDING = null; OWNER = outer; }
  for (const run of pending) run();
  mod.runtime?.(p, model, out.refs);
  // Input typed before the script loaded reaches runtime() as an ordinary event.
  for (const el of live) el.dispatchEvent(new Event(el.type === 'checkbox' || el.type === 'radio' ? 'change' : 'input', { bubbles: true }));
  return { props: p, model, refs: out.refs, dispose: () => disposeAll(own) };
}
