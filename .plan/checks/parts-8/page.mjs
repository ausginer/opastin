// The browser's side of probe.mjs.
import { renderToString, ServerCursor } from '../../../packages/parts/src/index.ts';
import { Instance } from '../../../packages/parts/tests/support/instance.ts';

const result = (window.result = {});
const PLACE = { kind: 'place' };
const SVG = 'http://www.w3.org/2000/svg';
const log = () => ({ disposed: [], changed: [] });
const host = (html = '') => {
  const element = document.createElement('div');
  element.innerHTML = html;
  document.body.append(element);
  return element;
};
/** Without the comments of empty places, and with each text in one node. */
const plain = (root) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT), empty = [];
  while (walker.nextNode()) if (!walker.currentNode.data) empty.push(walker.currentNode);
  for (const comment of empty) comment.remove();
  root.normalize();
  return root;
};

/** 'right', or what is wrong: fresh nodes against the server's, both against the expected tree, and hydration. */
function check(item, expected) {
  const fresh = host(), html = renderToString(item), server = host(html), wrong = [];
  try {
    fresh.append(new Instance(item, log()).nodes.root);
  } catch (error) {
    wrong.push('no fresh nodes: ' + error.constructor.name);
  }
  if (!plain(fresh).isEqualNode(server)) wrong.push('different');
  if (expected && !server.isEqualNode(plain(expected))) wrong.push('not the expected tree');
  try {
    const cursor = new ServerCursor(server);
    new Instance(item, log(), cursor);
    cursor.finish();
  } catch (error) {
    wrong.push(error.constructor.name);
  }
  document.body.replaceChildren();
  return wrong.join(', ') || 'right';
}
const named = (rows) => rows.map(([chunks, holes, values]) => [chunks.join('{}'), check({ template: { chunks, holes }, values })]);
const attribute = (name) => ({ kind: 'attribute', name });
const property = (name) => ({ kind: 'property', name: 'data', server: { attribute: name } });

// 1: cases that the two reviews don't have
result['a line feed as a character reference, after an empty place'] = named([
  [['<pre>', '&#10;a</pre>'], [PLACE], [null]],
  [['<pre>', '\na</pre>'], [PLACE], [null]],
]);
result['rows without and with their end tag'] = ['<b>a', '<b>a</b>'].map((html) => [html, check({ template: { chunks: ['<div>', '</div>'], holes: [PLACE] }, values: [[1, 2].map((key) => ({ key, template: { chunks: [html], holes: [] }, values: [] }))] })]);
result['the attribute that a property hole names, hydrated'] = ['tabIndex', 'tabindex', 'viewBox'].map((name) => [name, /Mismatch/u.test(check({ template: { chunks: ['<svg', '></svg>'], holes: [property(name)] }, values: ['1'] })) ? 'Mismatch' : 'right']);
result['each finding, in the form'] = named([
  [['<b>?a=1&amp;', '</b>'], [PLACE], ['section=2']],
  [['<title>a&amp;lt', '</title>'], [PLACE], [';']],
  [['<b>a&#13;', '</b>'], [PLACE], ['\nx']],
  [['<svg', '', '></svg>'], [attribute('tabindex'), attribute('viewBox')], ['1', '0 0 9 9']],
  [['<textarea>&lt;pre&gt;', '</textarea>'], [PLACE], ['\nx']],
]);

// 2: random trees. The tree is made first, then its expected nodes, and its template is written in the form
let seed = 14;
const random = (limit) => {
  seed = (seed * 48271) % 2147483647;
  return seed % limit;
};
const pick = (values) => values[random(values.length)];
const TOKENS = ['&', '<', '>', '"', "'", '\r', '\n', '\r\n', ';', '#38', 'lt', 'amp', 'copy', 'section', 'D', 'a', ' ', '<pre>', '<pre ', '<textarea class="', '</b>', '</title', '<!--', '-->', ']]>', '\xa0', '=', '/'];
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\r': '&#13;' };
const text = () => Array.from({ length: 1 + random(4) }, () => pick(TOKENS)).join('');
const DROPS = new Set(['pre', 'listing', 'textarea']);
const RULES = ['none', 'a bare &', 'a bare < in a value', 'a bare < in a text', 'a bare carriage return', 'a line feed as &#10;', 'a bare >', 'a value without quotes', '< in a comment', 'a letter after < in a style', 'no end tag', 'the case of a name', 'an attribute twice'];
const COUNT = 20_000;

for (const broken of RULES) {
  const breaks = (rule) => rule === broken && random(2) === 0;
  const escape = (value, isText) => value.replace(/[&<>"\r\n]/gu, (c) =>
    (c === '&' && breaks('a bare &')) || (c === '<' && breaks(isText ? 'a bare < in a text' : 'a bare < in a value')) || (c === '>' && breaks('a bare >')) || (c === '\r' && breaks('a bare carriage return'))
      ? c : c === '\n' ? (isText && breaks('a line feed as &#10;') ? '&#10;' : c) : ESCAPES[c]);

  /** Writes child nodes into a template's chunks, and the expected ones into a parent. */
  const addNodes = (out, parent, depth, kind) => {
    let isFirst = true;
    for (let left = random(4); left > 0; left--) {
      const type = kind === 'text' ? random(2) : random(depth > 3 ? 4 : 9);
      if (type === 0) {
        const value = text();
        // A parser drops the first line feed, so a writer of HTML doubles it.
        out.chunks[out.chunks.length - 1] += (isFirst && DROPS.has(parent.localName) && value.startsWith('\n') && !(out.isRoot === parent) ? '\n' : '') + escape(value, true);
        parent.append(value);
      } else if (type === 1) {
        const value = pick([null, '', text(), text()]);
        out.holes.push(PLACE);
        out.values.push(value);
        out.chunks.push('');
        parent.append(value ?? '');
      } else if (type === 2) {
        const data = pick(['x', ' a > b ', ' " ', " it's & "]);
        const isBroken = breaks('< in a comment');
        out.chunks[out.chunks.length - 1] += '<!--' + (isBroken ? ' <pre ' : '') + data + '-->';
        parent.append(document.createComment((isBroken ? ' <pre ' : '') + data));
      } else if (type === 3 && kind === 'html') {
        const data = (breaks('a letter after < in a style') ? '/* <pre " */' : '') + pick(['@media (width < 600px) { a > b {} }', '/* it\'s & " */']);
        out.chunks[out.chunks.length - 1] += '<style>' + data + '</style>';
        parent.append(Object.assign(document.createElement('style'), { textContent: data }));
      } else if (type === 4) {
        // A template in a place, or the rows of a list
        const items = Array.from({ length: pick([1, 2, 3]) }, (_, key) => ({ key, ...createTemplate(parent, depth + 1, kind) }));
        out.holes.push(PLACE);
        out.values.push(items.length === 1 ? items[0] : items);
        out.chunks.push('');
      } else if (type > 4 || kind !== 'text') {
        addElement(out, parent, depth, kind, out.isRoot === parent);
      }
      isFirst = false;
    }
  };
  const addElement = (out, parent, depth, kind, isRoot) => {
    // The root of a template isn't an element that belongs inside an svg.
    const name = kind === 'svg' ? pick(isRoot ? ['svg'] : ['g', 'path', 'foreignObject', 'svg']) : pick(['b', 'span', 'div', 'x-a', 'pre', 'listing', 'textarea', 'title', 'svg', 'br']);
    const isSvg = kind === 'svg' || name === 'svg';
    const element = isSvg ? document.createElementNS(SVG, name) : document.createElement(name);
    const write = (html) => { out.chunks[out.chunks.length - 1] += html; };
    write('<' + name);
    const names = ['title', 'data-item', 'tabindex', ...(isSvg ? ['viewBox', 'preserveAspectRatio'] : [])].filter(() => random(3) === 0);
    for (const attributeName of names) {
      const value = text();
      element.setAttribute(attributeName, value);
      if (random(2)) {
        out.holes.push(attribute(breaks('the case of a name') ? attributeName.toUpperCase() : attributeName));
        out.values.push(value);
        out.chunks.push('');
      } else if (breaks('a value without quotes')) {
        write(' ' + attributeName + '=' + (escape(value, false).replace(/[\s=]/gu, '') || 'a'));
      } else {
        write(' ' + attributeName + '="' + escape(value, false) + '"');
      }
      if (breaks('an attribute twice')) {
        out.holes.push(attribute(attributeName));
        out.values.push('other');
        out.chunks.push('');
      }
    }
    parent.append(element);
    if (name === 'br') return write('>');
    if (name === 'path') return write('/>');
    write('>');
    addNodes(out, element, depth + 1, name === 'textarea' || name === 'title' ? 'text' : name === 'foreignObject' ? 'html' : isSvg ? 'svg' : 'html');
    if (!breaks('no end tag')) write('</' + name + '>');
  };
  /** A template inside "parent". Its first static text follows a place there, so renderToString doubles the line feed. */
  const createTemplate = (parent, depth, kind) => {
    const out = { chunks: [''], holes: [], values: [], isRoot: parent };
    addNodes(out, parent, depth, kind);
    // A template has at least one root.
    if (!out.holes.length && !out.chunks[0]) {
      out.chunks[0] = 'a';
      parent.append('a');
    }
    return { template: { chunks: out.chunks, holes: out.holes }, values: out.values };
  };

  const wrong = [];
  for (let i = 0; i < COUNT; i++) {
    const expected = document.createElement('div');
    const item = createTemplate(expected, 0, 'html');
    const found = check(item, broken === 'none' ? expected : undefined);
    if (found !== 'right') wrong.push([renderToString(item).slice(0, 300), found]);
  }
  wrong.sort(([a], [b]) => a.length - b.length);
  result['random, broken rule: ' + broken + '; wrong of ' + COUNT] = [wrong.length, ...wrong.slice(0, broken === 'none' ? 6 : 1)];
}
