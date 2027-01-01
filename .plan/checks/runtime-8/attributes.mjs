// Writes the type test of the attributes of HTML from the index of the HTML standard, and lists what the JSX types
// accept beyond it. Run it from the repository's root:
//   curl -o indices.html https://html.spec.whatwg.org/multipage/indices.html
//   node .plan/checks/runtime-8/attributes.mjs indices.html > packages/runtime/tests/types/attributes.tsx
//   node .plan/checks/runtime-8/attributes.mjs indices.html further
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const html = readFileSync(process.argv[2], 'utf8');
const start = html.indexOf('id=attributes-3');
const table = html.slice(start, html.indexOf('</table>', start));
const read = (cell) => cell.replaceAll(/<[^>]+>/gu, '').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll(/\s+/gu, ' ').trim();
const rows = table.split('<tr>').slice(1).flatMap((row) => {
  const name = /<th>([^]*?)(?=<td)/u.exec(row);
  const cells = row.split('<td>').slice(1).map(read);
  return name && cells.length >= 3 ? [[read(name[1]), cells[0], cells[2]]] : [];
});
const NUMBERS = new Set(['cols', 'colspan', 'height', 'headingoffset', 'high', 'low', 'maxlength', 'minlength', 'optimum', 'rows', 'rowspan', 'size', 'span', 'start', 'tabindex', 'width']);
// The value of these is a number in some elements and a text in others.
const isNumber = (name, element) =>
  (NUMBERS.has(name) && !(name === 'height' || name === 'width') ) ||
  (['height', 'width'].includes(name) && !['embed', 'iframe', 'object'].includes(element)) ||
  (['max', 'min', 'value'].includes(name) && ['li', 'meter', 'progress'].includes(element));
const pairs = new Map();

for (const [name, elements, value] of rows) {
  for (const given of elements.replace('video img', 'video; img').split(';')) {
    const element = given.replace(/\(.*\)/u, '').trim();

    // A custom element has the attributes that its library declares.
    if (!element || element.startsWith('form-associated') || name === 'is') {
      continue;
    }

    const tag = element === 'HTML elements' ? 'p' : element;
    const text = { autocomplete: 'on', referrerpolicy: 'origin' }[name] ?? /"([^"]*)"/u.exec(value)?.[1] ?? 'a';
    const written = value.startsWith('Boolean') ? name : isNumber(name, tag) ? `${name}={1}` : `${name}="${text}"`;
    pairs.set(`${tag} ${name}`, `  <${tag} ${written} />,`);
  }
}

if (process.argv[3] !== 'further') {
  console.log(`// Each attribute of the index of the HTML standard, apart from event handlers and \`is\`, on
// each element that it is for, and the ones of every element on a \`p\`. \`just typecheck\`
// is their run.
import './components.tsx';

export const attributes: readonly unknown[] = [
${[...pairs.values()].toSorted().join('\n')}
];`);
} else {
  const root = new URL('../../../packages/runtime/', import.meta.url).pathname;
  const { config } = ts.readConfigFile(`${root}tsconfig.json`, (path) => readFileSync(path, 'utf8'));
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const file = `${root}src/jsx-runtime.ts`;
  const program = ts.createProgram([file], { ...options, noEmit: true });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  const namespace = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find(({ name }) => name === 'JSX');
  const elements = checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(namespace).find(({ name }) => name === 'IntrinsicElements'));
  const everywhere = new Set(['key', 'ref', 'children', 'class', 'role', 'part', 'exportparts']);

  for (const element of elements.getProperties()) {
    const further = checker
      .getTypeOfSymbolAtLocation(element, source)
      .getProperties()
      .map(({ name }) => name)
      .filter((name) => !name.startsWith('aria-') && !everywhere.has(name) && !pairs.has(`${element.name} ${name}`) && !pairs.has(`p ${name}`));

    if (further.length > 0) {
      console.log(`${element.name}: ${further.join(', ')}`);
    }
  }
}
