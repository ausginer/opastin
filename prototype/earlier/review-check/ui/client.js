import { computed, effect, signal, untracked } from '@preact/signals-core';
const collect = (el, map = new Map()) => { const name = el.getAttribute('ref'); if (name) map.set(name, el); for (const c of el.children) if (!c.hasAttribute('row')) collect(c, map); return map; };
const methods = {
  text: (el, own, read) => own.push(effect(() => { const v = read(); if (el.textContent !== v) el.textContent = v; })),
  attr: (el, own, name, read) => own.push(effect(() => { const v = read(); if (el.getAttribute(name) !== v) v === null ? el.removeAttribute(name) : el.setAttribute(name, v); })),
  prop: (el, own, name, read) => own.push(effect(() => { const v = read(); if (el[name] !== v) el[name] = v; })),
  on: (el, own, type, listener) => { el.addEventListener(type, listener); own.push(() => el.removeEventListener(type, listener)); },
  each: (el, own, read, key, hook) => {
    const name = el.getAttribute('ref'), rows = new Map(), list = computed(read), served = [];
    for (let n = el.nextElementSibling; n?.getAttribute('row') === name; n = n.nextElementSibling) served.push(n);
    const drop = (k, row) => { row.own.forEach((stop) => stop()); row.node.remove(); rows.delete(k); };
    own.push(() => rows.forEach((row) => row.own.forEach((stop) => stop())));
    own.push(effect(() => {
      const items = list.value;
      untracked(() => {
        const keys = new Set(items.map(key));
        for (const [k, row] of rows) if (!keys.has(k)) drop(k, row);
        let previous = el;
        items.forEach((value, i) => {
          let row = rows.get(key(value));
          if (row) { row.item.value = value; row.index.value = i; }
          else {
            const node = served.shift() ?? document.importNode(el.content, true).firstElementChild;
            node.setAttribute('row', name);
            rows.set(key(value), (row = { node, item: signal(value), index: signal(i), own: [] }));
            hook(refs(collect(node), row.own), row.item, row.index);
          }
          if (previous.nextElementSibling !== row.node) previous.after(row.node);
          previous = row.node;
        });
        served.splice(0).forEach((node) => node.remove());
      });
    }));
  },
  when: (el, own, read, hook) => methods.each(el, own, () => [read()].filter((v) => v !== undefined), () => 0, hook),
};
const refs = (map, own, path = '') => new Proxy({}, { get: (_, key) => {
  if (path && Object.hasOwn(methods, key)) return (...args) => methods[key](map.get(path), own, ...args);
  return refs(map, own, path ? path + '.' + key : key);
} });
export const attach = (root, behavior, ...args) => {
  const typed = [...root.querySelectorAll('input')].filter((i) => i.value !== i.defaultValue).map((i) => [i, i.value]), own = [];
  behavior(refs(collect(root), own), ...args);
  for (const [input, value] of typed) { input.value = value; input.dispatchEvent(new InputEvent('input', { bubbles: true })); }
  return () => own.forEach((stop) => stop());
};
