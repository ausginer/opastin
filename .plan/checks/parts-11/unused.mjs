// Does a bundle keep a template that nothing uses? node .plan/checks/parts-11/unused.mjs
import { rolldown } from 'rolldown';
const lib = (mark) => `
class ListPart { write() { this.LIST_CODE = 1 } }
class TextPart { write() { this.TEXT_CODE = 1 } }
${mark}export function html(chunks, ...holes) { return { chunks, holes } }
${mark}export function list() { return { kind: 'list', Part: ListPart } }
${mark}export function content() { return { kind: 'content', Part: TextPart } }`;
const forms = {
  'an object': `import {list, content} from 'lib'; const USED = {chunks: ['a'], holes: []}; const UNUSED = {chunks: ['<ul>', '</ul>'], holes: [{kind: 'list'}]}; console.log(USED);`,
  'a literal': "import {html, list, content} from 'lib'; const USED = html`<p>${content()}</p>`; const UNUSED = html`<ul>${list()}</ul>`; console.log(USED);",
  'a literal with PURE before it': "import {html, list, content} from 'lib'; const USED = html`<p>${content()}</p>`; const UNUSED = /* @__PURE__ */ html`<ul>${list()}</ul>`; console.log(USED);",
  'a function with a literal': "import {html, list, content} from 'lib'; const USED = () => html`<p>${content()}</p>`; const UNUSED = () => html`<ul>${list()}</ul>`; console.log(USED());",
  'a call': "import {html, list, content} from 'lib'; const USED = html(['<p>', '</p>'], content()); const UNUSED = html(['<ul>', '</ul>'], list()); console.log(USED);",
};
for (const [marked, mark] of [['no annotation', ''], ['@__NO_SIDE_EFFECTS__ on the functions', '/* @__NO_SIDE_EFFECTS__ */ ']]) for (const [form, code] of Object.entries(forms)) {
  const build = await rolldown({ input: 'app', plugins: [{ name: 'v', resolveId: (id) => id, load: (id) => (id === 'app' ? code : lib(mark)) }] });
  const out = (await build.generate({ format: 'esm', minify: true })).output[0].code;
  console.log(marked.padEnd(38), form.padEnd(30), 'unused HTML kept:', out.includes('<ul>'), ' its class kept:', out.includes('LIST_CODE'));
}
