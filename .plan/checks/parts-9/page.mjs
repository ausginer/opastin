// The browser's side of probe.mjs: templates in the form of repo:RD-18, written by a generator
// that shares nothing with the one of parts-8.
import { renderToString, ServerCursor } from '../../../packages/parts/src/index.ts';
import { Instance } from '../../../packages/parts/tests/support/instance.ts';

const PLACE = { kind: 'place' };
const CONTENT = { kind: 'content' };
const REF = { kind: 'ref' };
const attribute = (name) => ({ kind: 'attribute', name });
const TITLE = { kind: 'property', name: 'title', server: { attribute: 'title' } };
const TEXT_CONTENT = { kind: 'property', name: 'textContent', server: 'text' };
const log = () => ({ disposed: [], changed: [] });
const host = (html = '') => {
  const element = document.createElement('div');
  element.innerHTML = html;
  document.body.append(element);
  return element;
};
/** Without the comments of empty places, and with joined texts. */
function simplify(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT), empty = [];
  while (walker.nextNode()) if (!walker.currentNode.data) empty.push(walker.currentNode);
  for (const comment of empty) comment.remove();
  root.normalize();
  return root;
}

function check(content) {
  const html = renderToString(content);
  const fresh = host(), server = host(html), wrong = [];
  fresh.append(new Instance(content, log()).nodes.root);
  if (!simplify(fresh).isEqualNode(simplify(server.cloneNode(true)))) wrong.push('different');
  try {
    const cursor = new ServerCursor(server);
    new Instance(content, log(), cursor);
    cursor.finish();
  } catch (error) {
    wrong.push(error.constructor.name);
  }
  document.body.replaceChildren();
  return { html, fresh, found: wrong.join(', ') || 'right' };
}

/** Which of these strings the parser of a whole page reads in another way than fresh nodes. */
async function readPage(checked) {
  const wrong = [];
  for (let start = 0; start < checked.length; start += 500) {
    const part = checked.slice(start, start + 500);
    const frame = document.createElement('iframe');
    const url = URL.createObjectURL(new Blob(['<!doctype html><meta charset="utf-8"><body>' + part.map(({ html }) => '<div>' + html + '</div>').join('')], { type: 'text/html' }));
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve));
    frame.src = url;
    document.body.append(frame);
    await loaded;
    const found = [...frame.contentDocument.body.children];
    if (found.length !== part.length) wrong.push(['a part of ' + part.length + ' has ' + found.length + ' elements']);
    else part.forEach(({ html, fresh }, index) => void (simplify(found[index]).isEqualNode(fresh) || wrong.push([html])));
    frame.remove();
    URL.revokeObjectURL(url);
  }
  return wrong;
}

const item = (chunks, holes = [], values = []) => ({ template: { chunks, holes }, values });
const before = (start, value = '\nx') => item(['<div>' + start, '</div>'], [PLACE], [value]);
const inTag = (start, end, name, value = '1') => item([start, end], [attribute(name)], [value]);
const CASES = {
  'reviewer-1, in the form': [before('?a=1&amp;', 'section=2'), before('a&amp;', 'copy'), before('a&amp;lt', ';'), before('&amp;#', '65;')],
  'reviewer-2, in the form': [inTag('<svg', '></svg>', 'tabindex'), inTag('<svg', '></svg>', 'viewBox', '0 0 1 1'), inTag('<svg', '></svg>', 'data-itemid'), inTag('<math', '></math>', 'definitionURL')],
  'reviewer-3, in the form': [before('a&#13;'), item(['<pre>', '&#13;\na</pre>'], [PLACE], ['']), item(['<pre>', '</pre>'], [PLACE], [item(['&#13;\na'])])],
  'reviewer-5: a div in a foreignObject in a p': [item(['<p><svg><foreignObject>', '</foreignObject></svg></p>'], [PLACE], [item(['<div>x</div>'])])],
  'reviewer-6: texts in the form with an escaped start tag': [before('&lt;pre&gt;'), before('&lt;pre \'&gt;'), before("&lt;pre '<!--'-->"), before("&lt;textarea don't <!-- it's -->")],
  'a start tag in the form that no row has': [item(['<pre\n title="a"\tlang="b" hidden >', '</pre>'], [PLACE], ['\nx']), item(['<pre hidden data-a="&lt;&gt;\'&quot;">', '</pre>'], [PLACE], ['\nx'])],
};

let seed = 20270102;
let key = 0;
const random = (limit) => {
  seed = (seed * 48271) % 2147483647;
  return seed % limit;
};
const pick = (values) => values[random(values.length)];
const PIECES = ['&', '<', '>', '"', "'", '\r', '\n', '\r\n', ';', '#x26', '#10', 'lt', 'copy', 'not', 'amp;', 'x', ' ', '\t', '\f', '\xa0', '<pre ', '<pre>', '<textarea ', "<listing '", '</textarea>', '<!--', '-->', '{', String.fromCodePoint(0x1f600), String.fromCodePoint(0xfeff)];
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\r': '&#13;' };
const escape = (text) => text.replace(/[&<>"\r]/gu, (character) => ESCAPES[character]);
const makeText = () => Array.from({ length: 1 + random(4) }, () => pick(PIECES)).join('');
const COMMENTS = ['<!---->', "<!--'-->", '<!--"-->', "<!-- it's -->", '<!-- pre class="x" > -->', '<!--\r\n-->', '<!-- &copy -->'];
const RAW = ['<style>@media (width < 9px) { a > b { content: "\'" } }</style>', '<style>\r\n/* < pre \' */</style>', '<script type="x">if (1 < 2 && "</p>") \'&copy\'</' + 'script>', '<xmp>a < b > "c</xmp>', '<noframes>\' ></noframes>'];

// What a parent may have: names of elements, and whether texts, comments and raw elements may be between them.
const FLOW = { names: ['div', 'span', 'x-a', 'section', 'pre', 'listing', 'textarea', 'title', 'ul', 'table', 'svg', 'math', 'br', 'input', 'p', 'select', 'dl', 'b'], isText: true };
const PHRASING = { names: ['span', 'x-a', 'i', 'br', 'textarea', 'svg'], isText: true };
const ONLY = (...names) => ({ names, isText: false });
const INSIDE = {
  textarea: { names: [], isText: true }, title: { names: [], isText: true }, p: PHRASING, pre: PHRASING, listing: PHRASING, b: PHRASING, i: PHRASING, span: PHRASING, 'x-a': PHRASING,
  ul: ONLY('li'), table: ONLY('tbody'), tbody: ONLY('tr'), tr: ONLY('td'), select: ONLY('option'), option: { names: [], isText: true }, dl: ONLY('dt'), dt: PHRASING,
  svg: ONLY('g', 'path', 'foreignObject', 'text'), g: ONLY('g', 'path'), text: { names: [], isText: true }, math: ONLY('mrow'), mrow: ONLY('mi'), mi: { names: [], isText: true },
};
const IN_SVG = new Set(['svg', 'g', 'path', 'foreignObject', 'text', 'math', 'mrow', 'mi']);
const VOID = new Set(['br', 'input']);

function makeTemplate(model, depth) {
  const chunks = [''], holes = [], values = [];
  const add = (html) => void (chunks[chunks.length - 1] += html);
  const hole = (kind, value) => {
    holes.push(kind);
    values.push(value);
    chunks.push('');
  };
  const addAttributes = (name) => {
    const isForeign = IN_SVG.has(name);
    for (const attributeName of ['title', 'data-x', 'lang', ...(name === 'svg' ? ['viewBox', 'tabindex'] : []), ...(name === 'math' ? ['definitionURL'] : [])]) {
      const kind = random(8);
      if (kind === 0) hole(attribute(attributeName), pick([makeText(), '', null, true, 3]));
      else if (kind === 1 && attributeName === 'title' && !isForeign) hole(TITLE, makeText());
      else if (kind === 2) add(pick([' ', '\n', '\r\n ', '\t']) + attributeName + '="' + escape(makeText()) + '"');
      else if (kind === 3) add(' ' + attributeName);
      else if (kind === 4 && attributeName === 'lang') hole(REF, null);
    }
  };
  const addNodes = ({ names, isText }, level) => {
    for (let left = random(4); left > 0; left--) {
      const kind = random(7);
      if (kind === 0 && isText) add(escape(makeText()));
      else if (kind === 1 && isText) hole(PLACE, pick([null, '', makeText(), '\n' + makeText(), 7]));
      else if (kind === 2 && names.length) add(pick(COMMENTS));
      else if (kind === 3 && isText && names.includes('div')) add(pick(RAW));
      // A root isn't an element that belongs inside svg or math.
      else if (kind === 4 && depth < 3 && names.length && !IN_SVG.has(names[0])) hole(PLACE, random(2) ? makeTemplate({ names, isText }, depth + 1) : Array.from({ length: random(4) }, () => makeTemplate({ names, isText }, depth + 1)));
      else if (kind > 4 && names.length && level < 7) addElement(pick(names), level);
    }
  };
  const addElement = (name, level) => {
    add('<' + name);
    addAttributes(name);
    if (VOID.has(name)) return add(pick(['>', '/>', ' />']));
    if (name === 'path') return add('/>');
    add(pick(['>', '>', ' >', '\n>']));
    const inside = INSIDE[name] ?? FLOW;
    const kind = random(6);
    if (kind === 0 && inside.isText) hole(CONTENT, pick([makeText(), '\n', '\n\nx', null, ...(inside.names.length && depth < 3 ? [makeTemplate(inside, depth + 1)] : [])]));
    else if (kind === 1 && ['pre', 'listing', 'span', 'div'].includes(name)) hole(TEXT_CONTENT, pick(['\n', '\n' + makeText(), makeText()]));
    else addNodes(inside, level + 1);
    add('</' + name + '>');
  };
  addNodes(model, 0);
  if (!holes.length && !chunks[0]) {
    if (model.isText) add('a');
    else addElement(model.names[0], 1);
  }
  return { template: { chunks, holes }, values, key: key++ };
}

window.read = async (count) => {
  const result = {};
  for (const [name, contents] of Object.entries(CASES)) {
    const checked = contents.map(check);
    const wrongPages = new Set((await readPage(checked)).map(([html]) => html));
    result[name] = checked.map(({ html, found }) => [html, found, 'page: ' + (wrongPages.has(html) ? 'different' : 'right')]);
  }
  const checked = Array.from({ length: count }, () => check(makeTemplate(FLOW, 0)));
  const wrong = checked.filter(({ found }) => found !== 'right').map(({ html, found }) => [html, found]).sort(([a], [b]) => a.length - b.length);
  const pages = (await readPage(checked)).sort(([a], [b]) => a.length - b.length);
  const all = checked.map(({ html }) => html).join('');
  result['random trees in the form, wrong of ' + count] = [wrong.length, ...wrong.slice(0, 3)];
  result['the same, read by the parser of a page'] = [pages.length, ...pages.slice(0, 3)];
  result['what the trees have'] = [['a second line feed', /<(?:pre|listing|textarea)[^<>]*>\n\n/giu], ['table', /<table/gu], ['li', /<li[ >]/gu], ['svg', /<svg/gu], ['math', /<math/gu], ['&#13;', /&#13;/gu]].map(([name, pattern]) => [name, all.match(pattern)?.length ?? 0]);
  return result;
};
