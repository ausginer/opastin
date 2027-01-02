// Weighs the experiment, each variant and all of them, minified and with Brotli:
//   node .plan/checks/parts-14/size.mjs
import { readFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { bundle, getRoots } from '../parts-12/sources.mjs';
import { decided, VARIANTS } from './variants.mjs';
const source = readFileSync(new URL('../parts-12/size.mjs', import.meta.url), 'utf8');
const start = source.indexOf('const after = (root');
const after = new Function(source.slice(start, source.indexOf('\n\nconsole.log', start)) + ' return after;')();
const { before, after: root } = getRoots();
const size = async (entry, options = {}) => brotliCompressSync(await bundle({ entry }, 'entry', options)).length;
const weigh = async (name, entry, options) => {
  const total = await size(entry, options);
  const shares = [];
  for (const [variant, change] of Object.entries(VARIANTS)) shares.push(variant + ' ' + ((await size(entry, { ...options, change })) - total));
  console.log(name.padEnd(36) + total + ', decided ' + (await size(entry, { ...options, change: decided })) + '; each alone: ' + shares.join(', '));
};
for (const [name, options] of [['creates, with a list', { mount: true, list: true }], ['creates, without a list', { mount: true }], ['creates and hydrates, with a list', { mount: true, hydrate: true, list: true }], ['creates and hydrates, without a list', { mount: true, hydrate: true }], ['hydrates, with a list', { hydrate: true, list: true }], ['renders a string', { string: true, list: true }]]) await weigh(name, after(root, options));
const runtime = (at, names, generated) => 'export { ' + names + ' } from ' + JSON.stringify(at + 'packages/runtime/src/index.ts') + ';export { ' + generated + ' } from ' + JSON.stringify(at + 'packages/runtime/src/generated.ts') + ';';
const every = 'attribute, content, property, list, keyed, fragment, instance, OptionalRef, RowRefs';
const signals = ['@preact/signals-core'];
for (const names of ['mount, effect', 'hydrate, effect']) await weigh('runtime: ' + names + ', every hole', runtime(root, names, every + ', html, ref'), { external: signals });
// What is runtime's own: the same bundles with parts left out. Then what the string bundle has beside renderToString.
console.log('\nruntime without parts, Brotli (minified)');
for (const names of ['mount, effect', 'hydrate, effect']) {
  const external = [...signals, '@opastinjs/parts'], out = [];
  for (const [at, generated] of [[before, every + ', elementRef'], [root, every + ', html, ref']]) { const code = await bundle({ entry: runtime(at, names, generated) }, 'entry', { external }); out.push(brotliCompressSync(code).length + ' (' + code.length + ')'); }
  console.log(names.padEnd(36) + 'before ' + out[0] + ', experiment ' + out[1]);
}
const from = (name) => JSON.stringify(root + 'packages/parts/src/' + name);
console.log('\nthe string bundle, Brotli (minified)');
for (const [name, entry] of [['renderToString alone', 'export { renderToString } from ' + from('index.ts')], ['and html, keyed', 'export { renderToString, html, keyed } from ' + from('index.ts')], ['and attribute, field', 'export { renderToString, html, keyed, attribute, field } from ' + from('index.ts')], ['and content', 'export { renderToString, html, keyed, attribute, field, content } from ' + from('index.ts')], ['and list', 'export { renderToString, html, keyed, attribute, field, content, list } from ' + from('index.ts')]]) { const code = await bundle({ entry }, 'entry'); console.log(name.padEnd(36) + brotliCompressSync(code).length + ' (' + code.length + ')'); }
