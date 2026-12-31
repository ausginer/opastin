import { names, PATH, SCOPE, POINTED } from 'ui';
const VOID = new Set(['img', 'input', 'br', 'hr']);
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
const id = (name) => name[SCOPE] + name[PATH];
const copy = (n) => typeof n === 'string' ? n : { ...n, attrs: { ...n.attrs }, children: n.children.map(copy) };
const collect = (n, map = new Map()) => { if (n.ref) map.set(n.ref[PATH], n); if (n.tag !== 'template') n.children.forEach((c) => typeof c === 'string' || collect(c, map)); return map; };
const write = (n) => {
  if (typeof n === 'string') return escape(n);
  const attrs = { ...(n.ref && { ref: n.ref[PATH] }), ...(n.ref?.[POINTED] && { id: id(n.ref) }), ...n.attrs };
  return '<' + n.tag + Object.entries(attrs).filter(([, v]) => v != null && v !== false).map(([k, v]) => v === true ? ' ' + k : ' ' + k + '="' + escape(typeof v === 'object' ? id(v) : v) + '"').join('') + '>'
    + (VOID.has(n.tag) ? '' : (n.text === undefined ? n.children.map(write).join('') : escape(n.text)) + '</' + n.tag + '>') + (n.rows ?? []).map(write).join('');
};
let inBody = false;
const off = (run) => { const was = inBody; inBody = false; try { return run(); } finally { inBody = was; } };
const methods = {
  text: (n, read) => { n.text = off(read); },
  attr: (n, name, read) => { n.attrs[name] = off(read); },
  prop: (n, name, read) => { n.attrs[name] = off(read); },
  on: () => {},
  mounted: () => {},
  each: (n, read, key, hook) => { n.rows = off(read).map((item, i) => { const row = copy(n.children[0]); row.attrs.row = n.ref[PATH]; row.attrs.key = String(key(item)); let set = true; const g = (v) => ({ get value() { if (set && inBody) throw new Error('a reactive value was read while the hook was set up'); return v; } }); const was = inBody; inBody = true; hook(refs(collect(row)), g(item), g(i)); inBody = was; return row; }); },
  when: (n, read, hook) => methods.each(n, () => [read()].filter((v) => v !== undefined), () => 0, hook),
};
const refs = (map, path = '') => new Proxy({}, { get: (_, key) => {
  if (path && Object.hasOwn(methods, key)) { const n = map.get(path); if (!n) throw new Error('no ref "' + path + '"'); return (...args) => methods[key](n, ...args); }
  return refs(map, path ? path + '.' + key : key);
} });
export const render = (template, behavior, ...args) => { const tree = template({ ref: names() }); behavior(refs(collect(tree)), ...args); return write(tree); };
