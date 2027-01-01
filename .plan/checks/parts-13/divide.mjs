// Takes one thing after another out of `parts`, to read what it weighs with Brotli. It has
// the bundles of parts-12/size.mjs. From the repository's root:
//   node .plan/checks/parts-13/divide.mjs
import { readFileSync } from 'node:fs'; import { brotliCompressSync } from 'node:zlib';
import { withoutRepair } from '../parts-12/repair.mjs'; import { bundle, getRoots } from '../parts-12/sources.mjs';
const src = readFileSync(new URL('../parts-12/size.mjs', import.meta.url), 'utf8');
const grab = (name) => { const s = src.indexOf('const ' + name + ' = (root'); const e = src.indexOf('`;\n', src.indexOf("${string ?", src.indexOf("${hydrate ? 'export const hydrate", s))) + 2; return src.slice(s, e); };
const after = new Function(grab('after') + '; return after;')(); const before = new Function(grab('before') + '; return before;')();
const rep = (pairs) => (code) => pairs.reduce((c, [p, n]) => { if (!(p instanceof RegExp ? p.test(c) : c.includes(p))) throw new Error('no ' + p); return c.replace(p, () => n); }, code);
const files = (map) => (code, id) => { for (const [f, pairs] of Object.entries(map)) if (id.endsWith('parts/src/' + f)) return rep(pairs)(code); return code; };
const setup = files({
  'group.ts': [[/      this\.setUp\(\);\n/, ''], [/  \/\*\* Runs the functions that want the parts\. \*\/[\s\S]*?\n  \}\n\n(?=  insert)/, ''], [/    for \(const cleanup of[\s\S]*?\n    \}\n/, ''], [/  #cleanups:.*\n/, '']],
  'hydrate.ts': [[/      for \(const group of this\.#groups\) \{\n        group\.setUp\(\);\n      \}\n/, '']],
  'template.ts': [[/    this\.setups = setups;\n/, ''], ['chunks, holes, key, setups) as Row', 'chunks, holes, key) as Row']] });
const order = files({
  'ordered-writer.ts': [[/    if \(this\.#isEnded\) \{\n      return;\n    \}\n\n    if \(this\.#isWriting\)[\s\S]*?\n  \}\n\n(?=  \/\*\* Ends)/, '    if (!this.#isEnded) this.apply(value);\n  }\n\n'], [/  #isWriting = false;\n/, ''], [/  #waiting: .*\n/, '']],
  'property-part.ts': [[/      if \(this\.#value !== value\) \{[\s\S]*?\n      \}\n/, '']] });
const end = files({
  'content-part.ts': [[/      if \(this\.isEnded\) \{\n        next[\s\S]*?\n      \}\n/, ''], [/    if \(this\.isEnded\) \{\n      this\.#place\.remove\(\);\n    \}\n/, '']],
  'list-part.ts': [[/        if \(this\.isEnded\) \{\n          break;\n        \}\n/, ''], [/    if \(!this\.isEnded\) \{\n      if \(kept === 0\)/, '    {\n      if (kept === 0)'], [/    if \(this\.isEnded\) \{\n      \/\/ What ended[\s\S]*?      return;\n    \}\n/, ''], [/      try \{\n        insertRows\(rows, \(\) => this\.isEnded\);\n      \} catch[\s\S]*?\n      \}\n(?=    \}\n  \}\n)/, '      insertRows(rows);\n'], [/    if \(isEnded\(\)\) \{\n      return;\n    \}\n/, ''], ['isEnded: () => boolean', '']],
  'group.ts': [[/      if \(this\.isEnded\) \{\n        return;\n      \}\n/, '']],
  'place.ts': [[/    try \{\n      node\.remove\(\);\n    \} catch \{[\s\S]*?\n    \}\n/, '    node.remove();\n'], [' &&\n      !hasFocus(parent)', ''], [/  \/\*\* Removes the nodes, for a part that has ended[\s\S]*?\n  \}\n/, '']],
  'attribute-part.ts': [[/  \[Symbol\.dispose\]\(\): void \{[\s\S]*?\n  \}\n/, '']], 'property-part.ts': [[/  \[Symbol\.dispose\]\(\): void \{[\s\S]*?\n  \}\n/, '']] });
const noEnds = files({ 'list-part.ts': [[/    const \{ start, endBefore, endAfter \} = .*\n/, ''], [/    if \(endAfter > start\) \{\n      for \(let index = start; index < endBefore; index\+\+\) \{([\s\S]*?)\n      \}\n    \}\n/, '    for (const row of before) middle.set(row.group.template.key, row);\n'], [/        const isMiddle = .*\n        let row = isMiddle[\s\S]*?\];\n/, '        let row = middle.get(template.key);\n'], [/          if \(isMiddle\) \{\n            isKept\[row\.index - start\] = true;\n          \}\n/, '          isKept[row.index] = true;\n'], [/    const removed = before\n      \.slice\(start, endBefore\)\n/, '    const removed = before\n'], [/function isSameRow[\s\S]*?\n\}\n/, ''], [/function findChange[\s\S]*?\n\}\n/, '']] });
const ends = files({ 'list-part.ts': [[/  let start = 0;\n  let endBefore[\s\S]*?return \{ start, endBefore, endAfter \};/, '  return { start: 0, endBefore: before.length, endAfter: templates.length };'], [/function isSameRow[\s\S]*?\n\}\n/, '']] });
const chain = (...fs) => (code, id) => fs.reduce((c, f) => f(c, id), code);
const size = async (entry, change) => brotliCompressSync(await bundle({ entry }, 'entry', change ? { change } : {})).length;
const raw = async (entry, change) => (await bundle({ entry }, 'entry', change ? { change } : {})).length;
const { before: B, after: A } = getRoots();
// what the user writes by hand before, and now: the entry alone, with the package left out
const own = async (entry) => { const b = await (await import('rolldown')).rolldown({ input: 'e', tsconfig: false, external: (i) => i !== 'e', plugins: [{ name: 'e', resolveId: (i) => i === 'e' ? '\0e' : null, load: (i) => i === '\0e' ? entry : null }] }); const { output } = await b.generate({ format: 'esm', minify: true }); await b.close(); return output[0].code.length + ' min, ' + brotliCompressSync(output[0].code).length + ' br'; };
for (const [name, o] of [['creates, with a list', { mount: true, list: true }], ['creates, without a list', { mount: true }], ['hydrates, with a list', { hydrate: true, list: true }], ['hydrates, without a list', { hydrate: true }]]) {
  const now = after(A, o), old = before(B, o).replace(', ServerNodes', o.mount ? ', ServerNodes' : ', FreshNodes, ServerNodes'); if (!o.mount && o.hydrate) console.log('   as size.mjs has it, without FreshNodes: ' + await size(before(B, o)) + '; free name in its output: ' + /new FreshNodes/.test(await bundle({ entry: before(B, o) }, 'entry', { }))); const total = await size(now), was = await size(old); console.log(name + ': before ' + was + ', now ' + total + ', +' + (total - was) + '; minified ' + await raw(old) + ' -> ' + await raw(now));
  const parts = { setup, 'order of writes': order, 'ending during a write': end, ...(o.list ? { 'ends of a list, search only': ends, 'ends of a list, all of it': noEnds } : {}), ...(o.hydrate ? { repair: withoutRepair } : {}) };
  for (const [n, c] of Object.entries(parts)) console.log('   without ' + n.padEnd(24) + ' -' + (total - await size(now, c)));
  const rest = await size(now, chain(...(o.hydrate ? [withoutRepair] : []), setup, order, end, ...(o.list ? [noEnds] : []))); console.log('   without all of them        ' + rest + ', still ' + (rest - was) + ' over before');
  console.log('   the caller\'s own code: before ' + await own(old) + '; now ' + await own(now));
}

const { rolldown } = await import('rolldown'); const { minifySync } = await import('rolldown/utils');
for (const [name, o] of [['hydrates, with a list', { hydrate: true, list: true }], ['creates, with a list', { mount: true, list: true }]]) for (const [side, root, entry] of [['before', B, before(B, o).replace(', ServerNodes', ', FreshNodes, ServerNodes')], ['now', A, after(A, o)]]) {
  const b = await rolldown({ input: 'e', tsconfig: false, plugins: [{ name: 'e', resolveId: (i) => i === 'e' ? '\0e' : null, load: (i) => i === '\0e' ? entry : null }] }); const { output } = await b.generate({ format: 'esm' }); await b.close();
  console.log(name + ', ' + side + ', minified by module: ' + Object.entries(output[0].modules).map(([id, m]) => [id.split('/').pop(), minifySync ? minifySync('a.js', m.code ?? '', { compress: { unused: false }, module: false }).code.length : m.renderedLength]).filter(([, n]) => n).map((x) => x.join(' ')).join(', '));
}