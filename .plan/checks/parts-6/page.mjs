// The browser's side of probe.mjs. Each template is rendered fresh, read from the
// server's string by the parser, and hydrated.
import { renderToString, ServerCursor } from '../../../packages/parts/src/index.ts';
import { Instance } from '../../../packages/parts/tests/support/instance.ts';

const result = (window.result = {});
const PLACE = { kind: 'place' };
const log = () => ({ disposed: [], changed: [] });
const host = (html = '') => {
  const element = document.createElement('div');
  element.innerHTML = html;
  document.body.append(element);
  return element;
};

/** What the parser makes of the server's string, against fresh nodes: 'right', or what is wrong. */
function check(chunks, holes, values) {
  const item = { template: { chunks, holes }, values };
  const fresh = host(), server = host(renderToString(item));
  fresh.append(new Instance(item, log()).nodes.root);
  fresh.normalize();
  const isSame = fresh.isEqualNode(server);
  let hydration = 'hydrates';
  try {
    const cursor = new ServerCursor(server);
    new Instance(item, log(), cursor);
    cursor.finish();
  } catch (error) {
    hydration = error.constructor.name;
  }
  document.body.replaceChildren();
  return isSame && hydration === 'hydrates' ? 'right' : (isSame ? 'the same, ' : 'different, ') + hydration;
}

// 1: a value with a line feed directly after static HTML
const afterStart = (start) => check([start, ''], [PLACE], ['\nx']);
for (const [rule, outside, inside] of [
  ['text', ['<textarea><pre>', '<title>the <pre>'], ['<textarea>&lt;pre>', '<title>the &lt;pre>', '<textarea>&lt;pre&gt;', '<title>&lt;pre&gt;', '<div>&lt;pre>', '<pre>&lt;pre>']],
  ['a comment', ['<!-- <pre -->', '<!-- see <pre class="x" -->'], ['<!--pre-->', '<!-- see pre class="x" -->']],
  ['a tag', ['<pre title=a<b>', '<pre a<b>', "<pre title=it's>"], ['<pre title="it\'s">', '<pre title=a&lt;b>']],
  ['a value', ['<b title="<pre ">5">', '<b title="<pre "><!-- " -->'], ['<b title="&lt;pre ">5">', '<b title="&lt;pre "><!-- " -->', '<pre title="a&lt;b">']],
  ['style and script', ['<style>/* <pre " */</style>5">', '<script type="x"><pre \' </script>\'>'], ['<style>@media (width < 600px) {}</style>5">', '<style>/* < pre " */</style>5">']],
  ['no such element', ['<pre\xa0>', '<svg><textarea>'], []],
]) {
  result['outside, ' + rule] = outside.map((start) => [start, afterStart(start)]);
  result['inside, ' + rule] = inside.map((start) => [start, afterStart(start)]);
}

// 2: what a static style means with each spelling of "<"
result['static style'] = ['<', '&lt;'].map((sign) => {
  const at = host('<style>@media (width ' + sign + ' 99999px) { b { color: red } }</style><b></b>');
  const { color } = getComputedStyle(at.lastChild);
  at.remove();
  return [sign, color];
});

// 3: one element inside another, with a third one between them
const nest = (outer, between, inner) => {
  const [start, end] = between ? ['<' + between + '>', '</' + between + '>'] : ['', ''];
  return check(['<' + outer + '>a' + start, end + '</' + outer + '>'], [PLACE], [{ template: { chunks: ['<' + inner + '>b</' + inner + '>'], holes: [] }, values: [] }]);
};
for (const [outer, inner, betweens] of [['p', 'div', ['', 'span', 'x-a']], ['a', 'a', ['', 'span', 'div', 'x-a']], ['li', 'li', ['', 'div', 'p', 'span', 'x-a', 'ul', 'ol']]]) {
  result[inner + ' in ' + outer] = betweens.map((between) => [between || 'directly', nest(outer, between, inner)]);
}

// 4: an attribute inside svg, as a hole and as static HTML: does it have the server's namespace?
result['attributes in svg: the namespace of the server\'s, hole and static'] = [['xmlns', 'http://www.w3.org/2000/svg'], ['xmlns:xlink', 'http://www.w3.org/1999/xlink'], ['xml:lang', 'en'], ['xlink:href', '#a'], ['lang', 'en'], ['href', '#a']].map(([name, value]) => [
  name,
  ...[{ chunks: ['<svg', '></svg>'], holes: [{ kind: 'attribute', name }] }, { chunks: ['<svg ' + name + '="' + value + '"></svg>'], holes: [] }].map((template) => {
    const item = { template, values: [value] }, fresh = host(), server = host(renderToString(item));
    fresh.append(new Instance(item, log()).nodes.root);
    const isSame = fresh.firstChild.attributes[0].namespaceURI === server.firstChild.attributes[0].namespaceURI;
    document.body.replaceChildren();
    return isSame;
  }),
]);

// 5: random templates that meet the conditions, and the same ones with one rule broken
let seed = 13;
const random = (limit) => {
  seed = (seed * 48271) % 2147483647;
  return seed % limit;
};
const pick = (values) => values[random(values.length)];
const RIGHT = {
  text: ['&lt;pre>', '&lt;pre class="a">', '5">', "it's", "'>", '>', '\n', 'a', ''],
  comment: ['<!-- pre> -->', '<!-- " -->', "<!-- it's > -->", '<!--pre class="x"-->'],
  value: ['"&lt;pre "', "'&lt;pre \"'", '"it\'s"', 'a&lt;b', "'>'", '"&lt;pre class=\'"', '"&lt;textarea>"', 'a', '""'],
  raw: ['<style>@media (width < 600px) { a > b {} }</style>', '<style>/* < pre " */</style>', '<style>/* it\'s */</style>', '<script type="x">a < b && "c" > \'d\'</' + 'script>'],
};
const WRONG = {
  text: ['<pre>', '<pre class="a">'],
  comment: ['<!-- <pre -->', '<!-- <pre class="x" -->'],
  value: ['"<pre "', "'<pre \"'", '"<pre class=\'"'],
  tag: ['a<b', "it's"],
  raw: ['<style>/* <pre " */</style>'],
};
const COUNT = 20_000;
for (const broken of ['none', 'text', 'comment', 'value', 'tag', 'raw']) {
  const piece = (kind) => pick(kind === broken && random(2) ? WRONG[kind] : RIGHT[kind]);
  const wrong = [];
  for (let i = 0; i < COUNT; i++) {
    let before = '';
    const holes = [], values = [], chunks = [];
    const addTag = (name) => {
      before += '<' + name;
      for (const attribute of ['a', 'b']) {
        if (random(4) === 0) {
          holes.push({ kind: 'attribute', name: attribute });
          values.push(pick(['>', '<pre ', '"', "'", 'a']));
          chunks.push(before);
          before = '';
        } else if (random(2)) {
          before += ' ' + attribute + '=' + (broken === 'tag' && random(2) ? pick(WRONG.tag) : piece('value'));
        }
      }
      before += '>';
    };
    for (let left = random(3); left > 0; left--) {
      const kind = pick(['text', 'comment', 'raw', 'tag']);
      if (kind === 'tag') {
        const name = pick(['b', 'pre', 'title', 'textarea']);
        addTag(name);
        // Outside an element whose content is text, "<pre>" is a real tag.
        before += name === 'b' || name === 'pre' ? pick(RIGHT.text) + piece('comment') : piece('text');
        before += '</' + name + '>';
      } else {
        before += kind === 'text' ? pick(RIGHT.text) : piece(kind);
      }
    }
    const name = pick(['pre', 'listing', 'textarea', 'title', 'b', 'i']);
    addTag(name);
    const isText = name === 'textarea' || name === 'title';
    for (let left = random(3); left > 0; left--) {
      before += isText ? piece('text') : pick([() => pick(RIGHT.text), () => piece('comment'), () => piece('raw')])();
    }
    chunks.push(before, '</' + name + '>');
    holes.push(PLACE);
    values.push(pick(['\nx', '\n\nx', 'x']));
    const found = check(chunks, holes, values);
    if (found !== 'right') wrong.push([chunks.join('{}'), found]);
  }
  result['random, broken rule: ' + broken + '; wrong of ' + COUNT] = [wrong.length, ...wrong.slice(0, 2)];
}
