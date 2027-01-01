// How does the time of renderToString grow with the rows, with and without a line feed after a hole?
// node .plan/checks/parts-3/string-time.mjs, in a checkout.
import { renderToString } from '../../../packages/parts/src/index.ts';

const list = { chunks: ['<ul>', '</ul>'], holes: [{ kind: 'content' }] };
const plain = { chunks: ['<li>', '</li>'], holes: [{ kind: 'place' }] };
const broken = { chunks: ['<li>', '\n</li>'], holes: [{ kind: 'place' }] };
for (const [name, template, text] of [
  ['no line feed', plain, 'some text '],
  ['a line feed of the template after the hole', broken, 'some text '],
  ['a value that starts with a line feed', plain, '\nsome text '],
]) {
  for (const count of [1000, 2000, 4000, 8000, 16000]) {
    const values = [Array.from({ length: count }, (_, index) => ({ template, values: [text + index] }))];
    const times = [0, 1, 2].map(() => {
      const start = performance.now();
      renderToString({ template: list, values });
      return performance.now() - start;
    });
    console.log(name.padEnd(44), String(count).padStart(6), 'rows', Math.min(...times).toFixed(1).padStart(9), 'ms');
  }
}
