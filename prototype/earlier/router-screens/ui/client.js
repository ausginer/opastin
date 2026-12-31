import { computed, effect, signal, untracked } from '@preact/signals-core';
// An item's value, which a hook's own body may not read: the body runs once, so the value would go stale.
let setup = 0;
const guard = (source) => ({ get value() { if (setup) throw new Error('a reactive value was read while the hook was set up'); return source.value; }, peek: () => source.peek() });
const during = (run) => { setup++; try { run(); } finally { setup--; } };
const calm = (run) => { const outer = setup; setup = 0; try { return run(); } finally { setup = outer; } };
const place = (parent, node, before) => parent.moveBefore && node.isConnected && parent.isConnected ? parent.moveBefore(node, before) : parent.insertBefore(node, before);
const collect = (el, map = new Map()) => { const name = el.getAttribute('ref'); if (name) map.set(name, el); for (const c of el.children) if (!c.hasAttribute('row')) collect(c, map); return map; };
const methods = {
  text: (el, own, read) => own.push(calm(() => effect(() => { const v = read(); if (el.textContent !== v) el.textContent = v; }))),
  attr: (el, own, name, read) => own.push(calm(() => effect(() => { const v = read(); if (el.getAttribute(name) !== v) v === null ? el.removeAttribute(name) : el.setAttribute(name, v); }))),
  prop: (el, own, name, read) => own.push(calm(() => effect(() => { const v = read(); if (el[name] !== v) el[name] = v; }))),
  on: (el, own, type, listener) => { el.addEventListener(type, listener); own.push(() => el.removeEventListener(type, listener)); },
  each: (el, own, read, key, hook) => {
    const name = el.getAttribute('ref'), rows = new Map(), list = computed(read), served = new Map(), mounted = [];
    for (let n = el.nextElementSibling; n?.getAttribute('row') === name; n = n.nextElementSibling) served.set(n.getAttribute('key'), n);
    const drop = (k, row) => { row.own.forEach((stop) => stop()); row.node.remove(); rows.delete(k); };
    own.push(() => rows.forEach((row) => row.own.forEach((stop) => stop())));
    own.push(calm(() => effect(() => {
      const items = list.value;
      untracked(() => {
        const keys = new Set(items.map(key));
        for (const [k, row] of rows) if (!keys.has(k)) drop(k, row);
        let previous = el;
        items.forEach((value, i) => {
          let row = rows.get(key(value));
          if (row) { row.item.value = value; row.index.value = i; }
          else {
            const name_ = String(key(value)), node = served.get(name_) ?? document.importNode(el.content, true).firstElementChild;
            served.delete(name_); node.setAttribute('row', name); node.setAttribute('key', name_);
            rows.set(key(value), (row = { node, item: signal(value), index: signal(i), own: [] }));
            const { item, index, own: rowOwn } = row; rowOwn.mounted = []; during(() => hook(refs(collect(node), rowOwn), guard(item), guard(index))); mounted.push(rowOwn);
          }
          if (previous.nextElementSibling !== row.node) place(previous.parentNode, row.node, previous.nextSibling);
          previous = row.node;
        });
        served.forEach((node) => node.remove()); served.clear(); mounted.splice(0).forEach(settle);
      });
    })));
  },
  // The element itself, once it is in the page and has its first values. The result is the cleanup.
  mounted: (el, own, run) => own.mounted.push(() => { const stop = run(el); if (stop) own.push(stop); }),
  when: (el, own, read, hook) => methods.each(el, own, () => [read()].filter((v) => v !== undefined), () => 0, hook),
};
const settle = (own) => own.mounted.splice(0).forEach((run) => run());
const refs = (map, own, path = '') => new Proxy({}, { get: (_, key) => {
  if (path && Object.hasOwn(methods, key)) return (...args) => { const el = map.get(path); if (!el) throw new Error('no ref "' + path + '"'); return methods[key](el, own, ...args); };
  return refs(map, own, path ? path + '.' + key : key);
} });
export const attach = (root, behavior, ...args) => {
  const typed = [...root.querySelectorAll('input')].filter((i) => i.value !== i.defaultValue).map((i) => [i, i.value]), own = [];
  own.mounted = [];
  try { during(() => behavior(refs(collect(root), own), ...args)); } catch (error) { own.forEach((stop) => stop()); throw error; }
  settle(own);
  for (const [input, value] of typed) { input.value = value; input.dispatchEvent(new InputEvent('input', { bubbles: true })); }
  return () => own.forEach((stop) => stop());
};
