// Does renderToString give the same string as the code at 1a91008, which searched the
// whole string, for 200,000 random templates with line feeds and start tags?
//   node .plan/checks/parts-1/string-equal.mjs, from the repository's root.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderToString as now } from '../../../packages/parts/src/index.ts';

const directory = mkdtempSync(join(tmpdir(), 'opastin-string-'));
execFileSync('tar', ['-x', '-C', directory], { input: execFileSync('git', ['archive', '1a91008839151c156fd885b3e6c0ea101b25b81f', 'packages/parts/src']) });
const { renderToString: old } = await import(join(directory, 'packages/parts/src/render-to-string.ts'));
rmSync(directory, { recursive: true });

let seed = 7;
const random = (limit) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor((seed / 2147483648) * limit);
};
const pick = (values) => values[random(values.length)];

const CHUNKS = ['<pre>', '<textarea>', '<b>', '', '\n', '<pre id="a>b">', '</b>', '<listing>\n', 'a', `<pre class='"'>`];
const IN_TAG = [
  { kind: 'attribute', name: 't' },
  { kind: 'ref' },
  { kind: 'property', name: 'p', server: 'nothing' },
  { kind: 'property', name: 'p', server: { attribute: 'q' } },
];

function createTemplate(depth) {
  const chunks = [pick(CHUNKS)];
  const holes = [];
  const values = [];

  for (let left = random(4); left > 0; left--) {
    if (random(3) === 0) {
      chunks[chunks.length - 1] += pick(['<pre', '<b', '<textarea x="1"']);

      for (let more = random(2); more >= 0; more--) {
        holes.push(pick(IN_TAG));
        values.push(pick(['>', '\n', '<pre>', null, '"']));
        chunks.push(more ? pick(['', ' z="\n"', '\n']) : `>${pick(CHUNKS)}`);
      }
    } else {
      holes.push({ kind: pick(['content', 'place']) });
      values.push(createValue(depth));
      chunks.push(pick(CHUNKS));
    }
  }

  return { template: { chunks, holes }, values };
}

function createValue(depth) {
  switch (random(depth > 3 ? 2 : 4)) {
    case 0:
      return pick(['', null, '\n', '\na']);
    case 1:
      return pick(['a', '\n\n', '>']);
    case 2:
      return createTemplate(depth + 1);
    default:
      return Array.from({ length: random(3) }, () => createTemplate(depth + 1));
  }
}

let different = 0;
let doubled = 0;

for (let i = 0; i < 200_000; i++) {
  const content = createTemplate(0);
  const html = now(content);
  different += html === old(content) ? 0 : 1;
  doubled += /<(?:pre|listing|textarea)[^>]*>\n\n/.test(html) ? 1 : 0;
}

console.log(`${different} of 200,000 strings are different, and ${doubled} have a doubled line feed`);
