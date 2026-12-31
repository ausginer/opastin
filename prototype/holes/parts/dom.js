// The DOM layer: parts in the vocabulary of the DOM Parts proposal, with no reactivity and no markers.
// A group of nodes (text, rows, a component, children) knows its nodes in memory; when it is empty it keeps
// an empty text node in its place. The server writes no comments: hydration walks the server's nodes in
// document order and learns each group's size from its value, which the client computes as the server did.
import { reconcile, CHILD, TEXT } from '../rt.js';

const NONE = {};
const str = (v) => (v == null || typeof v === 'boolean' ? '' : String(v));
const isFragment = (v) => v != null && typeof v === 'object' && typeof v.mount === 'function';
const empty = () => document.createTextNode('');

// The server's nodes are not what the template and the values say: the caller renders afresh instead.
export class Mismatch extends Error {}
const describe = (n) => (!n ? 'nothing' : n.nodeType === 3 ? JSON.stringify(n.data.slice(0, 30)) : '<' + n.localName + '>');
const mismatch = (expected, found) => { throw new Mismatch('hydration: expected ' + expected + ', found ' + describe(found)); };

// ---- templates ----
// Each CHILD hole becomes an empty text node, each TEXT hole its element. Done once per template.
const PREPARED = new WeakMap();
function prepare(t) {
  let html = t.chunks[0];
  for (let i = 0; i < t.holes.length; i++) {
    const k = t.holes[i][0];
    html += (k === CHILD || k === TEXT ? '<!--h' + i + '-->' : ' h' + i) + t.chunks[i + 1];
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const root = t.frag ? tpl.content : tpl.content.firstElementChild, marks = [], textHosts = new Set();
  const w = document.createTreeWalker(root, 129);
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.nodeType === 8) { const m = /^h(\d+)$/.exec(n.data); if (m) marks[+m[1]] = n; }
    else if (n.nodeType === 1) for (const a of [...n.attributes]) { const m = /^h(\d+)$/.exec(a.name); if (m) { marks[+m[1]] = n; n.removeAttribute(a.name); } }
  }
  t.holes.forEach(([k], i) => {
    if (k === TEXT) { const c = marks[i]; marks[i] = c.parentNode; textHosts.add(c.parentNode); c.remove(); }
    else if (k === CHILD) { const a = empty(); marks[i].replaceWith(a); marks[i] = a; }
  });
  const holesAt = new Map();
  marks.forEach((n, i) => { if (!holesAt.has(n)) holesAt.set(n, []); holesAt.get(n).push(i); });
  const paths = marks.map((n) => { const p = []; for (; n !== root; n = n.parentNode) { let i = 0; for (let s = n.previousSibling; s; s = s.previousSibling) i++; p.unshift(i); } return p; });
  const p = { root, paths, holesAt, textHosts, size: t.holes.length };
  PREPARED.set(t, p);
  return p;
}

// Walks of server nodes still open; whoever hydrates a component finishes the ones it started.
export const walks = [];

// Fresh: clones the template and finds every hole by its path. A CHILD hole gives its empty text node.
// Hydrating (node given): the server's element, or for a fragment a slot { parent, next }. Holes are then
// found lazily, in document order: a CHILD hole gives a slot its part fills in with where its group ends.
export function instantiate(t, node) {
  const p = PREPARED.get(t) ?? prepare(t);
  if (node === undefined) {
    const root = p.root.cloneNode(true), n = new Array(p.size);
    for (let i = 0; i < p.size; i++) { let x = root; for (const j of p.paths[i]) { x = x.firstChild; for (let k = j; k > 0; k--) x = x.nextSibling; } n[i] = x; }
    return [root, n];
  }
  const gen = t.frag ? walk(p, p.root.firstChild, node.parent, node.next, false) : walk(p, p.root, node.parentNode, node, true);
  const found = new Array(p.size), n = {};
  let end, finished = false;
  const step = () => { const r = gen.next(); if (r.done) { finished = true; end = r.value; } else found[r.value[0]] = r.value[1]; };
  for (let i = 0; i < p.size; i++) Object.defineProperty(n, i, { get() { while (found[i] === undefined && !finished) step(); return found[i]; } });
  n.end = () => { while (!finished) step(); return end; };
  walks.push(n);
  return [t.frag ? null : node, n];
}
function* walk(p, tn, parent, sn, one) {
  for (; tn; tn = one ? null : tn.nextSibling) {
    const holes = p.holesAt.get(tn);
    if (tn.nodeType === 3 && holes) {
      const slot = { parent, next: sn, after: undefined };
      yield [holes[0], slot];
      if (slot.after === undefined) mismatch('a part to take its nodes', sn);
      sn = slot.after;
    } else if (tn.nodeType === 3) {
      if (!sn || sn.nodeType !== 3 || !sn.data.startsWith(tn.data)) mismatch(JSON.stringify(tn.data), sn);
      sn = sn.data.length > tn.data.length ? sn.splitText(tn.data.length) : sn.nextSibling; // the parser joined it with a value
    } else {
      if (!sn || sn.nodeType !== 1 || sn.localName !== tn.localName) mismatch('<' + tn.localName + '>', sn);
      if (holes) for (const i of holes) yield [i, sn];
      if (!p.textHosts.has(tn)) { const rest = yield* walk(p, tn.firstChild, sn, sn.firstChild, false); if (rest) mismatch('the end of <' + tn.localName + '>', rest); }
      sn = sn.nextSibling;
    }
  }
  return sn;
}

// ---- parts ----
export class AttributePart {
  constructor(el, name) { this.el = el; this.name = name; this.value = NONE; }
  adopt(v) {
    this.value = v;
    const expected = v == null || v === false ? null : v === true ? '' : String(v);
    if (this.el.getAttribute(this.name) !== expected) mismatch(this.name + '=' + JSON.stringify(expected), this.el);
  }
  commit(v) {
    if (Object.is(v, this.value)) return;
    this.value = v;
    if (v == null || v === false) this.el.removeAttribute(this.name);
    else this.el.setAttribute(this.name, v === true ? '' : v);
  }
}
// A live property (value, checked) is compared with the DOM, because the user changes it too.
export class PropertyPart {
  constructor(el, name, live) { this.el = el; this.name = name; this.live = live; this.value = NONE; }
  adopt(v) { this.value = v; return this.live && this.el[this.name] !== v; }
  commit(v) {
    if (this.live ? this.el[this.name] === v : Object.is(v, this.value)) { this.value = v; return; }
    this.value = v;
    this.el[this.name] = v;
  }
}
// The only child of an element: text through textContent, or children a parent passed.
export class NodePart {
  constructor(el) { this.el = el; this.value = NONE; this.inst = null; }
  adopt(v) {
    this.value = v;
    if (isFragment(v)) { this.inst = v.adopt({ parent: this.el, next: this.el.firstChild }); if (this.inst.after) mismatch('the end of <' + this.el.localName + '>', this.inst.after); }
    else if (this.el.textContent !== str(v)) mismatch(JSON.stringify(str(v)), this.el.firstChild);
  }
  commit(v) {
    if (Object.is(v, this.value)) return;
    this.value = v;
    if (this.inst) { this.inst.remove(); this.inst = null; }
    if (isFragment(v)) { this.el.textContent = ''; this.inst = v.mount(this.el, null); }
    else {
      // Changing the text node's data costs the browser less than replacing the node, as textContent does.
      const s = str(v), t = this.el.firstChild;
      if (s && t && t.nodeType === 3 && !t.nextSibling) t.data = s; else this.el.textContent = s;
    }
  }
}
// Text or children among other nodes: one text node (empty when the text is), or the fragment's nodes.
export class ChildNodePart {
  constructor(at) { this.at = at; this.text = at.nodeType === 3 ? at : null; this.inst = null; this.value = NONE; }
  adopt(v) {
    const slot = this.at;
    this.value = v;
    if (isFragment(v)) { this.inst = v.adopt(slot); slot.after = this.inst.after; return; }
    const s = str(v), n = slot.next;
    if (s === '') { this.text = empty(); slot.parent.insertBefore(this.text, n); slot.after = n; return; }
    if (!n || n.nodeType !== 3 || !n.data.startsWith(s)) mismatch(JSON.stringify(s), n);
    slot.after = n.data.length > s.length ? n.splitText(s.length) : n.nextSibling;
    this.text = n;
  }
  commit(v) {
    if (Object.is(v, this.value)) return;
    this.value = v;
    if (!isFragment(v) && this.text) { this.text.data = str(v); return; }
    const first = this.text ?? this.inst.nodes[0], parent = first.parentNode, old = this.inst, oldText = this.text;
    if (isFragment(v)) { this.inst = v.mount(parent, first); this.text = null; }
    else { this.text = document.createTextNode(str(v)); parent.insertBefore(this.text, first); this.inst = null; }
    if (old) old.remove(); else oldText.remove();
  }
}

// Keyed rows. The part knows nothing of signals: create(item, node) returns a row
// { root, update(item), dispose() }, given the server's element when hydrating.
// changed() runs when rows are added, removed or reordered.
const rootOf = (r) => r.root;
export class ListPart {
  constructor(at, key, create) {
    this.at = at; this.anchor = at.nodeType === 3 ? at : null; this.key = key; this.create = create;
    this.rows = []; this.byKey = new Map(); this.changed = [];
  }
  adopt(items) {
    const slot = this.at;
    let n = slot.next;
    for (const item of items) {
      if (!n || n.nodeType !== 1) mismatch('a row', n);
      const row = this.create(item, n);
      row.key = this.key(item);
      this.rows.push(row); this.byKey.set(row.key, row);
      n = row.root.nextSibling;
    }
    if (!items.length) slot.parent.insertBefore((this.anchor = empty()), n);
    slot.after = n;
  }
  commit(items) {
    const old = this.rows, oldByKey = this.byKey, n = items.length, rows = new Array(n), byKey = new Map(), key = this.key;
    for (let i = 0; i < n; i++) {
      const item = items[i], k = key(item);
      let row = oldByKey.get(k);
      if (row !== undefined) row.update(item);
      else { row = this.create(item); row.key = k; }
      rows[i] = row;
      byKey.set(k, row);
    }
    for (const r of old) if (byKey.get(r.key) !== r) r.dispose();
    if (n === 0) {
      if (old.length) {
        const first = old[0].root, parent = first.parentNode, a = (this.anchor ??= empty());
        if (!first.previousSibling && !old[old.length - 1].root.nextSibling) { parent.textContent = ''; parent.append(a); }
        else { parent.insertBefore(a, first); for (const r of old) r.root.remove(); }
      }
    } else if (old.length === 0) {
      const a = this.anchor, parent = a.parentNode;
      for (const r of rows) parent.insertBefore(r.root, a);
      a.remove();
    } else reconcile(old[0].root.parentNode, old.map(rootOf), rows.map(rootOf));
    const changed = old.length !== n || rows.some((r, i) => r !== old[i]);
    this.rows = rows; this.byKey = byKey;
    if (changed) for (const f of this.changed) f();
  }
  dispose() { for (const r of this.rows) r.dispose(); }
}

// One of several branches, or none (-1). create(i, node) returns { root, dispose() }, given the server's
// element when hydrating. A branch is made when its index comes and disposed when it goes.
export class BlockPart {
  constructor(at, create) { this.at = at; this.anchor = at.nodeType === 3 ? at : null; this.create = create; this.index = -1; this.current = null; this.changed = []; }
  adopt(i) {
    const slot = this.at, n = slot.next;
    this.index = i;
    if (i < 0) { slot.parent.insertBefore((this.anchor = empty()), n); slot.after = n; return; }
    if (!n || n.nodeType !== 1) mismatch('an element', n);
    this.current = this.create(i, n);
    slot.after = this.current.root.nextSibling;
  }
  commit(i) {
    if (i === this.index) return;
    const old = this.current, place = old ? old.root : this.anchor, parent = place.parentNode;
    this.index = i;
    if (i < 0) { this.current = null; parent.insertBefore((this.anchor ??= empty()), place); }
    else { this.current = this.create(i); parent.insertBefore(this.current.root, place); }
    if (old) { old.dispose(); old.root.remove(); } else this.anchor.remove();
    for (const f of this.changed) f();
  }
  dispose() { this.current?.dispose(); }
}
