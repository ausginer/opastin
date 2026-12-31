// Runtime for compiled views: a template is static HTML chunks and holes between them.
// A view returns descriptions h(template, values, key); the client writes only the values that changed.
import { signal, computed, effect, batch, Signal } from '@preact/signals-core';
export { batch };

export const ATTR = 0, PROP = 1, TEXT = 2, CHILD = 3, REF = 4;
// frag: several roots, as the children a parent passes to a component.
export const template = (chunks, holes, frag = false) => ({ chunks, holes, frag, root: null, paths: null });
export const h = (t, v, k) => ({ t, v, k });
// A nested component: its module, its props, and its key when it is a row.
export const hc = (m, p, k) => ({ m, p, k });
let USE = (c) => c.fallback; // the server's use(), set by renderToString
// The holes runtime needs <!--[--> markers around each CHILD hole; the parts runtime needs none.
let MARKERS = true;
export const setMarkers = (on) => { MARKERS = on; };

// ---- server: the same descriptions as a string ----
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);
const attrHTML = (name, v) => (v == null || v === false ? '' : v === true ? ' ' + name : ' ' + name + '="' + esc(v) + '"');
const childHTML = (v) =>
  v == null || typeof v === 'boolean' ? '' : Array.isArray(v) ? v.map(childHTML).join('') : typeof v === 'object' ? toHTML(v) : esc(v);
export function toHTML(d) {
  if (d.m) return toHTML(d.m.meta.view(d.p, d.m.init ? d.m.init(d.p, USE) : {}, NO_REFS));
  const { t, v } = d;
  let out = t.chunks[0], vi = 0;
  for (let i = 0; i < t.holes.length; i++) {
    const [kind, name] = t.holes[i];
    if (kind !== REF) {
      const x = v[vi++];
      out += kind === CHILD ? (MARKERS ? '<!--[-->' + childHTML(x) + '<!--]-->' : childHTML(x)) : kind === TEXT ? (x == null || typeof x === 'boolean' ? '' : typeof x === 'object' ? childHTML(x) : esc(x)) : attrHTML(name, x);
    }
    out += t.chunks[i + 1];
  }
  return out;
}

// ---- client ----
// The compiler would emit root and paths; the prototype derives them once per template.
function prepare(t) {
  let html = t.chunks[0];
  for (let i = 0; i < t.holes.length; i++) {
    const k = t.holes[i][0];
    html += (k === CHILD ? '<!--h' + i + '--><!--]-->' : k === TEXT ? '<!--h' + i + '-->' : ' h' + i) + t.chunks[i + 1];
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const root = t.frag ? tpl.content : tpl.content.firstElementChild, marks = [];
  const w = document.createTreeWalker(root, 129);
  for (let n = root; n; n = w.nextNode()) {
    if (n.nodeType === 8) { const m = /^h(\d+)$/.exec(n.data); if (m) marks[+m[1]] = n; }
    else if (n.nodeType === 1) for (const a of [...n.attributes]) { const m = /^h(\d+)$/.exec(a.name); if (m) { marks[+m[1]] = n; n.removeAttribute(a.name); } }
  }
  t.holes.forEach(([k], i) => {
    if (k === TEXT) { const c = marks[i]; marks[i] = c.parentNode; c.remove(); }
    else if (k === CHILD) marks[i].data = '[';
  });
  t.paths = marks.map((n) => { const p = []; for (; n !== root; n = n.parentNode) { let i = 0; for (let s = n.previousSibling; s; s = s.previousSibling) i++; p.unshift(i); } return p; });
  t.root = root;
}
const isOpen = (n) => n.nodeType === 8 && n.data === '[';
function close(n) { for (let d = 1; d; ) { n = n.nextSibling; if (n.nodeType === 8) { if (n.data === '[') d++; else if (n.data === ']') d--; } } return n; }
// A child range counts as its two markers, whatever the server put between them.
function walk(n, path) { for (let d = 0; d < path.length; d++) { n = n.firstChild; for (let j = path[d]; j > 0; j--) n = isOpen(n) ? close(n) : n.nextSibling; } return n; }

const NONE = {};
function bind(t, root) {
  const parts = [], refs = {};
  for (let i = 0; i < t.holes.length; i++) {
    const [k, name, live] = t.holes[i], n = walk(root, t.paths[i]);
    if (k === REF) refs[name] = n;
    else parts.push(k === CHILD ? { k, start: n, end: close(n), v: NONE, text: null, inst: null, list: null, map: null } : { k, el: n, name, live, v: NONE });
  }
  return { t, root, parts, refs };
}
function create(r) {
  if (!r.t.root) prepare(r.t);
  const inst = bind(r.t, r.t.root.cloneNode(true));
  update(inst, r.v);
  return inst;
}
function update(inst, vals) {
  const parts = inst.parts;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], v = vals[i];
    if (p.k === CHILD) { if (p.v !== v) setChild(p, v); }
    else if (p.live ? p.el[p.name] !== v : !Object.is(p.v, v)) set(p, v);
    p.v = v;
  }
}
function set(p, v) {
  if (p.k === TEXT) p.el.textContent = v == null || typeof v === 'boolean' ? '' : v;
  else if (p.k === PROP) p.el[p.name] = v;
  else if (v == null || v === false) p.el.removeAttribute(p.name);
  else p.el.setAttribute(p.name, v === true ? '' : v);
}
function clear(p) {
  for (let n = p.start.nextSibling; n !== p.end; n = p.start.nextSibling) n.remove();
  p.text = p.inst = p.list = p.map = null;
}
function setChild(p, v) {
  if (Array.isArray(v)) return setList(p, v);
  if (p.list) clear(p);
  if (v !== null && typeof v === 'object') {
    if (p.inst && p.inst.t === v.t) return update(p.inst, v.v);
    clear(p);
    p.inst = create(v);
    p.end.parentNode.insertBefore(p.inst.root, p.end);
    return;
  }
  const s = v == null || typeof v === 'boolean' ? '' : String(v);
  if (p.inst) clear(p);
  if (p.text) p.text.data = s;
  else if (s) p.end.parentNode.insertBefore((p.text = document.createTextNode(s)), p.end);
}
const KEYS = new WeakMap(), ROWREF = new WeakMap();
let SCOPE = null; // the component whose view is being applied: it learns which lists hold which refs
const rootOf = (i) => i.root;
function setList(p, rs) {
  if (!p.list) { clear(p); p.list = []; p.map = new Map(); }
  const old = p.list, oldMap = p.map, n = rs.length, next = new Array(n), map = new Map(), parent = p.end.parentNode;
  for (let i = 0; i < n; i++) {
    const r = rs[i], k = r.k === undefined ? i : r.k;
    let inst = oldMap.get(k);
    if (inst !== undefined && inst.t === r.t) update(inst, r.v);
    else { inst = create(r); KEYS.set(inst.root, k); for (const n in inst.refs) ROWREF.set(inst.refs[n], n); }
    next[i] = inst;
    map.set(k, inst);
  }
  if (n === 0) {
    if (old.length) {
      if (!p.start.previousSibling && !p.end.nextSibling) { parent.textContent = ''; parent.append(p.start, p.end); }
      else for (const i of old) i.root.remove();
    }
  } else if (old.length === 0) for (const i of next) parent.insertBefore(i.root, p.end);
  else reconcile(parent, old.map(rootOf), next.map(rootOf));
  const changed = old.length !== n || next.some((x, i) => x !== old[i]);
  p.list = next;
  p.map = map;
  if (changed && SCOPE && n) for (const name in next[0].refs) SCOPE.touch(name, p);
  else if (changed && SCOPE) for (const name of p.names ?? []) SCOPE.touch(name, p);
  if (n) p.names = Object.keys(next[0].refs);
}
// Keyed reconciliation of sibling nodes: Solid's reconcileArrays (dom-expressions, MIT).
function reconcile(parentNode, a, b) {
  let bLength = b.length, aEnd = a.length, bEnd = bLength, aStart = 0, bStart = 0, after = a[aEnd - 1].nextSibling, map = null;
  while (aStart < aEnd || bStart < bEnd) {
    if (a[aStart] === b[bStart]) { aStart++; bStart++; continue; }
    while (a[aEnd - 1] === b[bEnd - 1]) { aEnd--; bEnd--; }
    if (aEnd === aStart) {
      const node = bEnd < bLength ? (bStart ? b[bStart - 1].nextSibling : b[bEnd - bStart]) : after;
      while (bStart < bEnd) parentNode.insertBefore(b[bStart++], node);
    } else if (bEnd === bStart) {
      while (aStart < aEnd) { if (!map || !map.has(a[aStart])) a[aStart].remove(); aStart++; }
    } else if (a[aStart] === b[bEnd - 1] && b[bStart] === a[aEnd - 1]) {
      const node = a[--aEnd].nextSibling;
      parentNode.insertBefore(b[bStart++], a[aStart++].nextSibling);
      parentNode.insertBefore(b[--bEnd], node);
      a[aEnd] = b[bEnd];
    } else {
      if (!map) { map = new Map(); let i = bStart; while (i < bEnd) map.set(b[i], i++); }
      const index = map.get(a[aStart]);
      if (index != null) {
        if (bStart < index && index < bEnd) {
          let i = aStart, sequence = 1, t;
          while (++i < aEnd && i < bEnd) { if ((t = map.get(a[i])) == null || t !== index + sequence) break; sequence++; }
          if (sequence > index - bStart) { const node = a[aStart]; while (bStart < index) parentNode.insertBefore(b[bStart++], node); }
          else parentNode.replaceChild(b[bStart++], a[aStart++]);
        } else aStart++;
      } else a[aStart++].remove();
    }
  }
}

export { prepare, walk, close, reconcile, isOpen };

// ---- hydration: adopt the server's nodes, write nothing ----
function adopt(r, root, live) {
  if (!r.t.root) prepare(r.t);
  const inst = bind(r.t, root);
  for (let i = 0; i < inst.parts.length; i++) {
    const p = inst.parts[i], v = r.v[i];
    p.v = v;
    if (p.k === CHILD) adoptChild(p, v, live);
    else if (p.live && p.el[p.name] !== v) live.push(p.el);
  }
  return inst;
}
const nextElement = (n) => { while (n.nodeType !== 1) n = n.nextSibling; return n; };
function adoptChild(p, v, live) {
  if (Array.isArray(v)) {
    p.list = []; p.map = new Map();
    let n = p.start.nextSibling;
    for (let i = 0; i < v.length; i++) {
      n = nextElement(n);
      const inst = adopt(v[i], n, live), k = v[i].k === undefined ? i : v[i].k;
      KEYS.set(n, k); p.list.push(inst); p.map.set(k, inst);
      for (const name in inst.refs) ROWREF.set(inst.refs[name], name);
      n = n.nextSibling;
    }
  } else if (v !== null && typeof v === 'object') p.inst = adopt(v, nextElement(p.start.nextSibling), live);
  else { const n = p.start.nextSibling; p.text = n.nodeType === 3 ? n : null; }
}

// ---- component module: init(props, use), <View>(props, model, refs), runtime(props, model, refs) ----
// meta is what the compiler adds: the view and the names of refs that sit inside lists.
export const context = (fallback) => ({ fallback });
const unwrap = (o) => { const out = {}; for (const k in o) out[k] = o[k].value; return out; };
const NO_REFS = {};

// Server: init, then the view, then a string. No signals, no DOM.
export function renderToString(mod, props, provide = new Map(), model) {
  const use = (c) => { const v = provide.get(c); return v instanceof Signal ? v.value : v ?? c.fallback; };
  const outer = USE;
  USE = use;
  try { return toHTML(mod.meta.view(props, model ?? mod.init(props, use), NO_REFS)); } finally { USE = outer; }
}

// A ref inside a list is a lazy signal of Map<key, element>, in row order. It changes only when rows
// are added, removed or reordered, and builds the Map only when someone reads it.
function listRefs(names) {
  const lists = {}, refs = {};
  for (const name of names) {
    const l = (lists[name] = { part: null, version: signal(0) });
    refs[name] = computed(() => {
      l.version.value;
      const out = new Map();
      for (const inst of l.part?.list ?? []) out.set(KEYS.get(inst.root), inst.refs[name]);
      return out;
    });
  }
  return { refs, touch: (name, part) => { const l = lists[name]; if (l) { l.part = part; l.version.value++; } } };
}
export function mount(mod, props, host, opts = {}) {
  const provide = opts.provide ?? new Map();
  const use = (c) => provide.get(c) ?? signal(c.fallback);
  const p = {}, model = {}, live = [];
  for (const k in props) p[k] = signal(props[k]);
  const start = opts.model ?? mod.init(props, use);
  for (const k in start) model[k] = start[k] instanceof Signal ? start[k] : signal(start[k]); // a signal from use() stays itself
  const scope = listRefs(mod.meta.lists ?? []);
  let inst;
  const dispose = effect(() => {
    const r = mod.meta.view(unwrap(p), unwrap(model), NO_REFS);
    const outer = SCOPE;
    SCOPE = scope;
    try {
      if (inst) update(inst, r.v);
      else if (opts.hydrate) inst = adopt(r, host.firstElementChild, live);
      else host.append((inst = create(r)).root);
    } finally { SCOPE = outer; }
  });
  const refs = { ...inst.refs, ...scope.refs };
  mod.runtime?.(p, model, refs);
  // Input typed before the script loaded reaches runtime() as an ordinary event.
  for (const el of live) el.dispatchEvent(new Event(el.type === 'checkbox' || el.type === 'radio' ? 'change' : 'input', { bubbles: true }));
  return { props: p, model, refs, inst, dispose };
}
