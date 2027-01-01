// The browser's side of probe.mjs. Each template is rendered fresh, its server's string is
// read twice by a parser (innerHTML, and a page of its own), and the string is hydrated.
import { renderToString, ServerCursor } from '../../../packages/parts/src/index.ts';
import { Instance } from '../../../packages/parts/tests/support/instance.ts';

const PLACE = { kind: 'place' };
const attribute = (name) => ({ kind: 'attribute', name });
const log = () => ({ disposed: [], changed: [] });
const host = (html = '') => {
  const element = document.createElement('div');
  element.innerHTML = html;
  document.body.append(element);
  return element;
};
const item = (chunks, holes = [], values = []) => ({ template: { chunks, holes }, values });

/** Without the empty comments, which mark empty places and aren't content, and with joined texts. */
function simplify(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT), empty = [];
  while (walker.nextNode()) if (!walker.currentNode.data) empty.push(walker.currentNode);
  for (const comment of empty) comment.remove();
  root.normalize();
  return root;
}

/** 'right', or what differs. */
function check(content) {
  const html = renderToString(content);
  const fresh = host(), server = host(html);
  fresh.append(new Instance(content, log()).nodes.root);
  const isSame = simplify(fresh).isEqualNode(simplify(server.cloneNode(true)));
  let hydration = 'hydrates';
  try {
    const cursor = new ServerCursor(server);
    new Instance(content, log(), cursor);
    cursor.finish();
  } catch (error) {
    hydration = error.constructor.name;
  }
  document.body.replaceChildren();
  return { isRight: isSame && hydration === 'hydrates', isSame, hydration, html, fresh };
}

/** What a page that has the server's string in it makes of it. */
async function readPage(html) {
  const frame = document.createElement('iframe');
  const url = URL.createObjectURL(new Blob(['<!doctype html><meta charset="utf-8"><body><div>' + html + '</div>'], { type: 'text/html' }));
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve));
  frame.src = url;
  document.body.append(frame);
  await loaded;
  const found = document.importNode(frame.contentDocument.querySelector('div'), true);
  frame.remove();
  URL.revokeObjectURL(url);
  return found;
}

const text = (before, value, name = 'b') => item(['<' + name + '>' + before, '</' + name + '>'], [PLACE], [value]);
const svg = (name, value) => item(['<svg', '></svg>'], [attribute(name)], [value]);
const inside = (start, end) => item([start, end], [PLACE], [item(['<div>x</div>'])]);
const CASES = {
  'static text that ends with & or a part of a reference': [text('a&', 'copy'), text('?a=1&', 'section=2'), text('R&', 'D'), text('a&lt', ';'), text('a&', 'lt;b'), text('&#', '65;'), text('a&', 'copy', 'title'), text('a&', 'copy', 'textarea'), item(['<b>a&', '</b>'], [PLACE], [item(['copy'])])],
  'the same with &amp; or a whole reference': [text('a&amp;', 'copy'), text('?a=1&amp;', 'section=2'), text('a&amp;', 'lt;b'), text('a&lt;', ';')],
  'a carriage return in static text': [text('a\r', '\nb'), text('a\r\n', '\nb'), item(['<pre>', '\r\na</pre>'], [PLACE], ['']), item(['<pre>', '</pre>'], [PLACE], [item(['\r\na'])]), item(['<pre>', '\na</pre>'], [PLACE], [''])],
  'the case of an attribute hole inside svg and math': [svg('viewBox', '0 0 1 1'), svg('viewbox', '0 0 1 1'), svg('tabindex', '0'), svg('tabIndex', '0'), svg('data-itemId', '1'), item(['<math', '></math>'], [attribute('definitionurl')], ['a'])],
  'the same in static HTML': [item(['<svg viewbox="0 0 1 1" tabIndex="0" data-itemId="1"></svg>'])],
  'the same outside svg and math': [item(['<b', '></b>'], [attribute('tabIndex')], ['0'])],
  'one attribute twice': [item(['<b class="a"', '></b>'], [attribute('class')], ['b']), item(['<b', '', '></b>'], [attribute('class'), attribute('class')], ['a', 'b'])],
  'a div in a p, with something between that the parser stops at': [inside('<p><svg><foreignObject>', '</foreignObject></svg></p>'), inside('<p><button>', '</button></p>'), inside('<p><object>', '</object></p>')],
  'svg style': [item(['<svg><style>@media (width < 600px) { a > b {} }</style></svg><b>', '</b>'], [PLACE], ['\nx'])],
};

async function readCases() {
  const result = {};
  for (const [name, contents] of Object.entries(CASES)) {
    result[name] = [];
    for (const content of contents) {
      const { isRight, hydration, html, fresh } = check(content);
      const page = await readPage(html);
      const isPageRight = simplify(page).isEqualNode(fresh);
      result[name].push([html, isRight ? 'right' : hydration, 'page: ' + (isPageRight ? 'right' : 'different'), ...(isRight && isPageRight ? [] : ['server ' + JSON.stringify(page.innerHTML), 'fresh ' + JSON.stringify(fresh.innerHTML)])]);
    }
  }
  return result;
}

// Random trees of templates. Independent of parts-6: a place also holds nothing, a template or
// rows, at any depth, and a template has several places.
let seed = 20270101;
let key = 0;
const random = (limit) => {
  seed = (seed * 48271) % 2147483647;
  return seed % limit;
};
const pick = (values) => values[random(values.length)];
const TEXT = ['&lt;pre>', '&lt;pre&gt;', '&lt;textarea a="', '">', "'>", '"', "it's", '\n', '\n\n', ' ', 'a', '>', '/>', '&amp;', '&lt;', '&quot;>'];
const VALUES = ['\nx', '\n', '\n\nx', 'x', '', null, '<pre>', '">', '&', 'copy', '&lt;', '\r\nx', "'"];
const ATTRIBUTES = [' a', ' a=b', ' a="&lt;pre "', " a='&lt;pre \"'", ' a="it\'s"', " a='>'", ' a=">"', ' a=""', ' a=&lt;pre', '\na="b"\n', ' a = "x"', '\ta', ' a="\n"'];
const COMMENTS = ['<!--pre-->', '<!-- " -->', "<!-- ' > -->", '<!---->', '<!-- pre class="x" > -->'];
const RAW = ['<style>a > b { content: "\'" }</style>', '<style>@media (width < 9px) {}</style>', '<style>/* < pre " */</style>', '<script type="x">1 < 2 && "</p>" > \'a\'</' + 'script>', '<style>/* </pre " */</style>'];
const TEXT_ONLY = ['title', 'textarea'];
const NAMES = ['pre', 'listing', 'PRE', 'span', 'b', 'x-a', 'pre-view', 'section', 'title', 'textarea'];

function makeTemplate(depth, broken, isBlock = true, isTextOnly = false) {
  const chunks = [''], holes = [], values = [];
  const add = (html) => void (chunks[chunks.length - 1] += html);
  const hole = (kind, value) => {
    holes.push(kind);
    values.push(value);
    chunks.push('');
  };
  const addContent = (level, isBlockHere, isText) => {
    for (let left = random(4); left > 0; left--) {
      const kind = random(isText ? 4 : 8);
      if (kind < 2) add(pick(broken === 'reference' && random(4) === 0 ? ['&', '&l', '&lt'] : TEXT));
      else if (kind < 4) hole(PLACE, depth > 0 && !isText && random(3) === 0 ? random(2) ? makeTemplate(depth - 1, broken, isBlockHere) : Array.from({ length: random(3) }, () => makeTemplate(depth - 1, broken, isBlockHere)) : pick(VALUES));
      else if (kind === 4) add(pick(COMMENTS));
      else if (kind === 5) add(pick(RAW));
      else if (level > 0) {
        const name = pick(isBlockHere ? NAMES : ['span', 'b', 'x-a', 'title', 'textarea']);
        add('<' + name);
        for (let count = random(3), index = 0; index < count; index++) {
          const attributeName = 'a' + level + index;
          if (random(3) === 0) hole(attribute(attributeName), pick(VALUES));
          else add(pick(ATTRIBUTES).replace('a', attributeName));
        }
        add(pick(['>', '>', ' >', '\n>']));
        addContent(level - 1, isBlockHere, TEXT_ONLY.includes(name));
        add('</' + name + '>');
      }
    }
  };
  addContent(3, isBlock, isTextOnly);
  // A template has a root, and each row has a key of its own.
  if (!holes.length && !chunks[0]) chunks[0] = 'a';
  return { template: { chunks, holes }, values, key: key++ };
}

function readRandom(broken, count) {
  const wrong = [];
  let secondLineFeeds = 0;
  for (let i = 0; i < count; i++) {
    const content = makeTemplate(2, broken);
    const { isRight, html, hydration } = check(content);
    if (/<(?:pre|listing|textarea)[^<>]*>\n\n/iu.test(html)) secondLineFeeds++;
    if (!isRight) wrong.push([html, hydration]);
  }
  wrong.sort(([a], [b]) => a.length - b.length);
  return [wrong.length, 'with a second line feed: ' + secondLineFeeds, ...wrong.slice(0, 3)];
}

window.read = async (count) => ({
  ...(await readCases()),
  ['random trees that meet the conditions, wrong of ' + count]: readRandom('none', count),
  ['random trees with & before a hole, wrong of ' + count]: readRandom('reference', count),
});
