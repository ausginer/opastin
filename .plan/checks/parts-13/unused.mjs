// Does a function with a template that nothing calls weigh anything?
import { bundle } from '../parts-12/sources.mjs'; import { brotliCompressSync } from 'node:zlib';
const P = JSON.stringify(new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname);
const show = async (n, e) => { const c = await bundle({ entry: e }, 'entry', {}); console.log(n.padEnd(60), brotliCompressSync(c).length); };
const base = 'import { html, attribute, content, list, keyed, property, create, hydrate } from ' + P + ';';
await show('create, attribute only', base + "export const f = (h, v) => create(html`<i${attribute('title', v)}></i>`);");
await show('the same, and a function with a list that nothing calls', base + "const unused = (r) => html`<ul>${list(r.map((x) => keyed(x, html`<li>${content(x)}</li>`)))}</ul>`; export const f = (h, v) => create(html`<i${attribute('title', v)}></i>`);");
await show('hydrate, attribute only', base + "export const f = (h, v) => hydrate(h, html`<i${attribute('title', v)}></i>`);");
await show('create, attribute with an own class only', base + "class C { write() {} } export const f = (h, v) => create(html`<i${attribute('title', v, C)}></i>`);");
