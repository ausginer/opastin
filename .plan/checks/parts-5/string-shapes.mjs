// Does the time of renderToString grow in proportion, for templates and values of other shapes?
// node .plan/checks/parts-5/string-shapes.mjs, in a checkout.
import { renderToString } from '../../../packages/parts/src/index.ts';

const content = { kind: 'content' }, place = { kind: 'place' }, attribute = { kind: 'attribute', name: 'a' };
const fill = (length, value) => Array.from({ length }, () => value);
const ALONE = { chunks: ['', ''], holes: [place] };
const shapes = {
  'rows with a line feed on both sides': (n) => ({ template: ALONE, values: [fill(n, { template: { chunks: ['<li>', '\n</li>\n'], holes: [place] }, values: ['\nx'] })] }),
  'empty rows after an open pre, then a line feed': (n) => ({ template: { chunks: ['<pre>', '\n</pre>'], holes: [place] }, values: [fill(n, { template: ALONE, values: [''] })] }),
  'many places in one template': (n) => ({ template: { chunks: ['<p>', ...fill(n - 1, '\n'), '\n</p>'], holes: fill(n, place) }, values: fill(n, '\nx') }),
  'many empty places in one template': (n) => ({ template: { chunks: ['<pre>', ...fill(n - 1, ''), '\n</pre>'], holes: fill(n, place) }, values: fill(n, null) }),
  'many attribute holes in one template': (n) => ({ template: { chunks: ['<pre', ...fill(n - 1, '></pre><pre'), '>', '\n</pre>'], holes: [...fill(n, attribute), content] }, values: [...fill(n, '<pre '), '\nx'] }),
  'start tags with open quotes in the static HTML': (n) => ({ template: { chunks: ['<pre "\'<pre \'"'.repeat(n), '\n'], holes: [place] }, values: ['\nx'] }),
  'one long start tag': (n) => ({ template: { chunks: ['<pre ' + 'a="b" '.repeat(n) + '>', ''], holes: [place] }, values: ['\nx'] }),
  'texts of special characters': (n) => ({ template: { chunks: ['<p>', '</p>'], holes: [content] }, values: ['\n<&>"\r'.repeat(n)] }),
  'large static HTML beside each place': (n) => ({ template: ALONE, values: [fill(n >> 4, { template: { chunks: ['<pre>' + '<b></b>'.repeat(99) + '<pre>', '\n'], holes: [place] }, values: ['\n'] })] }),
};
for (const [name, create] of Object.entries(shapes)) {
  const times = [16000, 64000, 256000].map((count) => {
    const input = create(count), runs = [];
    for (let i = 0; i < 5; i++) { const start = performance.now(); renderToString(input); runs.push(performance.now() - start); }
    return Math.min(...runs).toFixed(1).padStart(8);
  });
  console.log(name.padEnd(50), '16,000 / 64,000 / 256,000:', times.join(' '), 'ms');
}
