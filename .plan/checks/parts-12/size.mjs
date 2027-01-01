// Weighs what a page has of `parts` and of `runtime`, before the new interface and now,
// minified and with Brotli, without the signal engine. Run it from the repository's root:
//   node .plan/checks/parts-12/size.mjs
import { brotliCompressSync } from 'node:zlib';
import { withoutRepair, withoutRowRule } from './repair.mjs';
import { bundle, getRoots } from './sources.mjs';

const roots = getRoots();
const compress = (code) => brotliCompressSync(code).length;

/** The component of `parts-10/designs/what-a-hole-has.mjs`, in the form of `7b2e879`. */
const before = (root, { list, mount, hydrate, string }) => `
  import { AttributePart, ContentPart, PropertyPart${list ? ', ListPart' : ''}${mount ? ', FreshNodes' : ''}${hydrate ? ', ServerNodes, ServerCursor' : ''}${string ? ', renderToString' : ''} } from ${JSON.stringify(`${root}packages/parts/src/index.ts`)};
  const VALUE = { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true };
  const ROW = { chunks: ['<tr', '><td>', '</td><td><input', '></td></tr>'], holes: [{ kind: 'attribute', name: 'class' }, { kind: 'content' }, VALUE] };
  const ROOT = { chunks: ['<table><caption>', '</caption><tbody>', '</tbody></table>'], holes: [{ kind: 'content' }, { kind: 'content' }] };
  ${mount || hydrate ? `
  const start = (part, value, cursor) => { ${hydrate ? 'cursor ? part.hydrate(value, cursor) : part.write(value)' : 'part.write(value)'}; return part; };
  const getNodes = (template, cursor) => ${hydrate ? 'cursor ? new ServerNodes(template, cursor) : new FreshNodes(template)' : 'new FreshNodes(template)'};
  const row = (item, cursor) => {
    const nodes = getNodes(ROW, cursor);
    const name = start(new AttributePart(nodes.element(), 'class'), item.cls, cursor);
    const label = start(new ContentPart(nodes.place()), item.label, cursor);
    const field = start(new PropertyPart(nodes.element(), VALUE), item.val, cursor);
    ${hydrate ? 'if (cursor) nodes.end();' : ''}
    return { nodes, update(next) { name.write(next.cls); label.write(next.label); field.write(next.val); }, dispose() {} };
  };
  const page = (model, cursor) => {
    const nodes = getNodes(ROOT, cursor);
    const title = start(new ContentPart(nodes.place()), model.title, cursor);
    ${list ? 'const rows = start(new ListPart(nodes.place(), (item) => item.id, row), model.rows, cursor);' : `
    let shown; const create = (inner) => (shown = row(model.rows[0], inner));
    start(new ContentPart(nodes.place()), create, cursor);`}
    ${hydrate ? 'if (cursor) { nodes.end(); cursor.finish(); }' : ''}
    return { nodes, update(next) { title.write(next.title); ${list ? 'rows.write(next.rows)' : 'shown.update(next.rows[0])'}; } };
  };` : ''}
  ${mount ? 'export const mount = (host, model) => { const { nodes, update } = page(model); host.replaceChildren(nodes.root); return update; };' : ''}
  ${hydrate ? 'export const hydrate = (host, model) => page(model, new ServerCursor(host)).update;' : ''}
  ${string ? 'export const render = (model) => renderToString({ template: ROOT, values: [model.title, model.rows.map((item) => ({ template: ROW, values: [item.cls, item.label, item.val] }))] });' : ''}`;

const after = (root, { list, mount, hydrate, string }) => `
  import { attribute, content, html, property${list ? ', keyed, list' : ''}${mount ? ', create' : ''}${hydrate ? ', hydrate as attach' : ''}${string ? ', renderToString' : ''} } from ${JSON.stringify(`${root}packages/parts/src/index.ts`)};
  const row = (item) => html\`<tr\${attribute('class', item.cls)}><td>\${content(item.label)}</td><td><input\${property('value', item.val, { attribute: 'value', editable: true })}></td></tr>\`;
  const page = (model) => html\`<table><caption>\${content(model.title)}</caption><tbody>\${${list ? 'list(model.rows.map((item) => keyed(item.id, row(item))))' : 'content(row(model.rows[0]))'}}</tbody></table>\`;
  ${mount ? 'export const mount = (host, model) => { const group = create(page(model)); host.replaceChildren(); group.insert(host); return (next) => group.write(page(next)); };' : ''}
  ${hydrate ? 'export const hydrate = (host, model) => { const group = attach(host, page(model)); return (next) => group.write(page(next)); };' : ''}
  ${string ? 'export const render = (model) => renderToString(page(model));' : ''}`;

console.log(`${''.padEnd(40)} before     now          no repair  no row rule`);
const show = (name, codes) => {
  const [x, y, z, w] = codes.map((code) => code && compress(code));
  console.log(`${name.padEnd(40)} ${String(x).padStart(6)} ${String(y).padStart(7)} ${`${y > x ? '+' : ''}${y - x}`.padStart(6)} ${z ? `${String(z).padStart(8)} ${String(w).padStart(8)}` : ''}`);
};

for (const [name, options] of [
  ['creates, with a list', { mount: true, list: true }],
  ['creates, without a list', { mount: true }],
  ['creates and hydrates, with a list', { mount: true, hydrate: true, list: true }],
  ['creates and hydrates, without a list', { mount: true, hydrate: true }],
  ['hydrates, with a list', { hydrate: true, list: true }],
  ['hydrates, without a list', { hydrate: true }],
  ['renders a string', { string: true, list: true }],
]) {
  show(name, await Promise.all([
    bundle({ entry: before(roots.before, options) }, 'entry'),
    bundle({ entry: after(roots.after, options) }, 'entry'),
    options.hydrate && bundle({ entry: after(roots.after, options) }, 'entry', { change: withoutRepair }),
    options.hydrate && bundle({ entry: after(roots.after, options) }, 'entry', { change: withoutRowRule }),
  ]));
}

const BINDINGS = 'attribute, content, property, list, keyed, fragment, instance, OptionalRef, RowRefs';
const consumer = (root, names, generated) => `export { ${names} } from ${JSON.stringify(`${root}packages/runtime/src/index.ts`)};${generated ? `export { ${generated} } from ${JSON.stringify(`${root}packages/runtime/src/generated.ts`)};` : ''}`;
const external = ['@preact/signals-core'];

for (const [name, names, generated] of [
  ['runtime: mount', 'mount'],
  ['runtime: mount, a view with text', 'mount', 'content, fragment, instance'],
  ['runtime: mount, every kind of hole', 'mount, effect', BINDINGS],
  ['runtime: hydrate', 'hydrate'],
  ['runtime: hydrate, a view with text', 'hydrate', 'content, fragment, instance'],
  ['runtime: hydrate, every kind of hole', 'hydrate, effect', BINDINGS],
  ['runtime: renderToString', 'renderToString'],
  ['runtime: renderToString, components', 'renderToString, stringifyProps, createContext, provide', 'renderComponent'],
]) {
  const isHydrating = names.startsWith('hydrate');
  const isWhole = generated === BINDINGS;
  // What the compiler's output imports beside, for the same views.
  const now = names.includes('renderToString')
    ? generated && `${generated}, html, serverAttribute, serverContent, serverList, serverProperty, serverRow`
    : generated && `${generated}, html${isWhole ? ', ref' : ''}`;
  show(name, await Promise.all([
    bundle({ entry: consumer(roots.before, names, isWhole ? `${generated}, elementRef` : generated) }, 'entry', { external }),
    bundle({ entry: consumer(roots.after, names, now) }, 'entry', { external }),
    isHydrating && bundle({ entry: consumer(roots.after, names, now) }, 'entry', { external, change: withoutRepair }),
    isHydrating && bundle({ entry: consumer(roots.after, names, now) }, 'entry', { external, change: withoutRowRule }),
  ]));
}
