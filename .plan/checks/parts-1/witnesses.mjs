// Applies one change to the source at a time, runs the package's tests, and prints
// the rows that fail. It restores each file. Run it from the repository's root:
//   node .plan/checks/parts-1/witnesses.mjs [chromium|firefox|webkit] [name] [test file]
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [engine = 'chromium', only, ...files] = process.argv.slice(2);
const root = new URL('../../../packages/parts/', import.meta.url);
const run = (command, ...args) =>
  spawnSync('aube', ['exec', command, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, OP_TEST_ENGINES: engine, NO_COLOR: '1' },
  });

const STRING = 'render-to-string.ts';
// property, name, file, [from, to] ..., and whether the build is read
const WITNESSES = [
  ['1, 2', 'no attribute in the string', STRING, ["    appendAttribute(output, hole.name, value as AttributeValue);", '    void value;']],
  ['1, 2', 'no property as an attribute', STRING, ["    appendAttribute(output, hole.server.attribute, value as AttributeValue);", '']],
  ['1, 2', 'no property as text', STRING, ["      appendText(output, value as TextValue);", '']],
  ['1, 2', 'no content and no place', STRING, ["    appendContent(output, value as PlaceContent);", '']],
  ['1, 2', 'a reference is written', STRING, ["  } else if (hole.kind === 'property' &&", "  } else if (hole.kind === 'ref') {\n    output.html += ' ref';\n  } else if (hole.kind === 'property' &&"]],
  ['3', 'the old nodes stay', 'place.ts', ['    removeNodes(first, last);', ''], ["this.#element.textContent = '';", ''], ["parent.textContent = '';", '']],
  ['4', 'no escape of &', STRING, ["/[&<>", '/[<>']],
  ['4', 'no escape of <', STRING, ["/[&<>", '/[&>']],
  ['4', 'no escape of >', STRING, ["/[&<>", '/[&<']],
  ['4', 'no escape of "', STRING, ['<>"', '<>']],
  ['4', 'no escape of a carriage return', STRING, ['"\\r]', '"]']],
  ['4', 'no second line feed in pre', STRING, ['(?:pre|listing', '(?:listing']],
  ['4', 'no second line feed in listing', STRING, ['|listing|', '|']],
  ['4', 'no second line feed in textarea', STRING, ['listing|textarea', 'listing']],
  ['6', 'a hole in the place of its neighbor', 'fresh-nodes.ts', ['findPath(root, nodes[index]!)', 'findPath(root, nodes[Math.max(index - 1, 0)]!)']],
  ['7', 'a removed row stays', 'list-part.ts', ['removeNodes(row.nodes.first, row.nodes.last);', 'void row;']],
  ['7', 'a row does not move', 'list-part.ts', ['if (!isOrdered) {', 'if (false) {']],
  ['8', 'an element is replaced by its clone', 'server-cursor.ts', ['const element = this.#next;', 'const element = this.#next?.cloneNode(true) as ChildNode | null;\n    if (element) this.#next!.replaceWith(element);']],
  ['8', 'an empty text node, hydrated', 'server-cursor.ts', ["document.createComment('')", "document.createTextNode('') as unknown as Comment"]],
  ['8', 'an empty text node, after an update', 'place.ts', ["document.createComment('')", "document.createTextNode('')"]],
  ['8', 'an empty text node, fresh', 'parsed-template.ts', ["node.data = '';", "const text = document.createTextNode('');\n    nodes[nodes.indexOf(node)] = text;\n    node.replaceWith(text);\n    return text;"]],
  ['8', 'a property is written during hydration', 'property-part.ts', ['    this.#value = value;\n\n    if (editable) {', '    this.#value = value;\n    this.#element[name] = value;\n\n    if (editable) {']],
  ['8', 'a property without HTML is not set', 'server-cursor.ts', ['      write();\n', '']],
  ['8', 'a property is set on a removed element', 'server-cursor.ts', ['if (this.#host.contains(element)) {', 'if (element) {']],
  ['5, 6, 7', "the value's hole comes first", '../tests/property-part.browser.test.ts', ["${attribute('min')}${attribute('max')}${attribute('step')}${INPUT_VALUE}", "${INPUT_VALUE}${attribute('min')}${attribute('max')}${attribute('step')}"], ["[0, 50, 5, '45']", "['45', 0, 50, 5]"], ["[120, 200, 20, '160']", "['160', 120, 200, 20]"]],
  ['5, 6', 'a static attribute loses its namespace', 'fresh-nodes.ts', ['document.importNode(blueprint.root, true)', "document.importNode(blueprint.root, true);\n    for (const use of (this.root as Element).querySelectorAll('use')) {\n      const value = use.getAttribute('xlink:href')!;\n      use.removeAttribute('xlink:href');\n      use.setAttribute('xlink:href', value);\n    }\n    void 0"]],
  ['16', 'the whole string is searched', STRING, ['DROPS_LINE_FEED.test(output.end)', 'DROPS_LINE_FEED.test(output.html)']],
  ['4', 'a start tag with a hole is not found', STRING, ['      output.end += chunk;', '      output.end = chunk;']],
  ['4', 'an attribute with > ends the start tag', STRING, [`"[^"]*"|'[^']*'|[^"'<>]`, '[^<>]']],
  ['4', 'an escaped start tag counts as one', STRING, ['/<(?:pre', '/(?:<|&lt;)(?:pre'], [')?>$/iu', ')?(?:>|&gt;)$/iu']],
  ['9', 'another attribute', 'mismatch.ts', ['if (found !== expected) {', 'if (false) {']],
  ['9', 'another element', 'server-cursor.ts', [' || element.localName !== localName', '']],
  ['9', 'another text', 'server-cursor.ts', ['if (!text.startsWith(last.data, length)) {', 'if (false) {']],
  ['9', 'a node left in an element', 'server-cursor.ts', ["    if (this.#next) {\n      mismatch('the end of an element', this.#next);\n    }", '']],
  ['9', 'a node left in the host', 'server-cursor.ts', ["    if (this.#next) {\n      mismatch('the end', this.#next);\n    }", '']],
  ['9', 'no comment', 'server-cursor.ts', ["    if (comment?.nodeType !== Node.COMMENT_NODE) {\n      mismatch('a comment', comment);\n    }\n\n    this.#next = comment.nextSibling;", "    if (comment?.nodeType === Node.COMMENT_NODE) this.#next = comment.nextSibling;"]],
  ['9', 'a property is set before the end', 'server-cursor.ts', ['this.#writes.push({ element, write });', 'write();']],
  ['6, 9', "the element's own attributes are compared", 'server-nodes.ts', ['    this.#template = parseTemplate(template);', '    this.#template = parseTemplate(template);\n    this.#names = template.holes.flatMap((hole) => (hole.kind === "attribute" ? [hole.name] : hole.kind === "property" && typeof hole.server === "object" ? [hole.server.attribute] : []));'], ['  #index = 0;', '  #index = 0;\n  #names: string[] = [];'], ['      this.#element = this.#cursor.enter(node.localName);', '      this.#element = this.#cursor.enter(node.localName);\n      for (const name of this.#element.getAttributeNames()) if (!node.hasAttribute(name) && !this.#names.includes(name)) throw new Error("own attribute");']],
  ['10', 'only the first text node', 'server-cursor.ts', ['if (length === text.length) {', 'if (length > 0) {']],
  ['11', 'the last written value is compared', 'property-part.ts', ['const current = this.#hole.editable\n      ? this.#element[this.#hole.name]\n      : this.#value;', 'const current = this.#value;']],
  ['11', 'the change is not reported', 'property-part.ts', ['return this.#element[name] !== value;', 'return false;']],
  ['9', 'a property is not compared with its attribute', 'property-part.ts', ['      compareAttribute(\n        this.#element,\n        server.attribute,\n        value as AttributeValue,\n      );', '      void compareAttribute;']],
  ['9', 'a property is not compared with its text', 'property-part.ts', ['        cursor.text(text);', ''], ['      if (text) {', '      cursor.skip();\n      if (text) {']],
  ['9', 'every property is compared', 'property-part.ts', ['    if (editable) {', "    if (editable) {\n      if (typeof server === 'object') compareAttribute(this.#element, server.attribute, value as AttributeValue);\n      else if (toText(value as TextValue)) cursor.text(toText(value as TextValue));"]],
  ['12', 'new rows each time', 'list-part.ts', ['const current = this.#rowsByKey.get(key);', 'const current = this.#rowsByKey.get({});']],
  ['12', 'every kept row moves when one does', 'list-part.ts', ['if (position === staying) {', 'if (position === -2) {']],
  ['3, 12', 'only the first and the last node of a row move', 'list-part.ts', ['while (node !== last) {', 'if (node !== last) {']],
  ['3, 12', 'a row goes before the last node of the next one', 'list-part.ts', ['rows[next]?.row.nodes.first', 'rows[next]?.row.nodes.last']],
  ['15', 'the old template goes first', 'content-part.ts', ["    const next = typeof value === 'function'", "    if (typeof value === 'function') this.#place.clear();\n    const next = typeof value === 'function'"]],
  ['15', 'the function is kept although it threw', 'content-part.ts', ["    const next = typeof value === 'function'", "    if (typeof value === 'function') this.#value = value;\n    const next = typeof value === 'function'"]],
  ['15', 'the removed rows go first', 'list-part.ts', ['    const before = this.#rows;', '    const before = this.#rows;\n    const keys = new Set(items.map((item) => this.#getKey(item)));\n    for (const { key, row } of before) if (!keys.has(key)) removeNodes(row.nodes.first, row.nodes.last);']],
  ['13', 'cloneNode', 'fresh-nodes.ts', ['document.importNode(blueprint.root, true)', 'blueprint.root.cloneNode(true) as Element']],
  ['14', 'a template is not told', 'content-part.ts', ['    group?.dispose();', '']],
  ['14', 'a template is told twice', 'content-part.ts', ['    group?.dispose();', '    group?.dispose();\n    group?.dispose();']],
  ['14', 'a row is not told', 'list-part.ts', ['    for (const { row } of removed) {\n      row.dispose();', '    for (const { row } of removed) {\n      void row;']],
  ['14', 'a row is told twice', 'list-part.ts', ['    for (const { row } of removed) {\n      row.dispose();', '    for (const { row } of removed) {\n      row.dispose();\n      row.dispose();']],
  ['14', 'a new row that never appears is not told', 'list-part.ts', ['        if (index < 0) {\n          row.dispose();\n        }', '        void index;\n        void row;']],
  ['14', 'a new row that never appears is told twice', 'list-part.ts', ['        if (index < 0) {\n          row.dispose();', '        if (index < 0) {\n          row.dispose();\n          row.dispose();']],
  ['14', 'a row that stays is told when another throws', 'list-part.ts', ['        if (index < 0) {', '        if (index > -2) {']],
  ['repo:RD-4 3', 'document is read at load', STRING, ['/**\n * Renders a template', 'export const title: string = document.title;\n\n/**\n * Renders a template']],
  ['repo:RD-4 3', 'the string needs browser code', STRING, ["  appendTemplate(output, content);\n  return", "  if (!content) parseTemplate(content);\n  appendTemplate(output, content);\n  return"], ["import type { Hole", "import { parseTemplate } from './parsed-template.ts';\nimport type { Hole"]],
  ['repo:RD-4 3', 'attaching needs the string', 'server-nodes.ts', ['    this.#cursor = cursor;', "    this.#cursor = cursor;\n    if (!cursor) renderToString(template as never);"], ["import { parseTemplate,", "import { renderToString } from './render-to-string.ts';\nimport { parseTemplate,"]],
];

let survived = 0;

for (const [property, name, file, ...changes] of WITNESSES) {
  if (only && name !== only) {
    continue;
  }

  const url = new URL(`src/${file}`, root);
  const source = readFileSync(url, 'utf8');
  let changed = source;

  for (const [from, to] of changes) {
    if (changed.split(from).length !== 2) {
      throw new Error(`${name}: the text to change is there ${changed.split(from).length - 1} times: ${from}`);
    }

    changed = changed.replace(from, () => to);
  }

  try {
    writeFileSync(url, changed);
    run('just', 'build');
    const { stdout, stderr, status } = run('just', 'test', '--reporter=default', ...files);
    const rows = [...new Set(`${stdout}\n${stderr}`.split('\n').filter((line) => line.startsWith(' FAIL ')))].map((line) => line.replace(/^ FAIL\s+(?:\|[^|]*\|\s*)?tests\//, '').replace(/:\d+(?::\d+)? >/, ' >'));
    survived += status === 0 ? 1 : 0;
    console.log(`${status === 0 ? 'SURVIVED' : 'fails'} | ${property} | ${name} | ${rows.length} rows`);

    for (const row of rows.slice(0, 3)) {
      console.log(`    ${row}`);
    }
  } finally {
    writeFileSync(url, source);
  }
}

run('just', 'build');
console.log(`${survived} survived`);
