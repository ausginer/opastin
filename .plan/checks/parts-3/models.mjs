// Random models whose rows have lists, templates and texts as their roots, for page.mjs and probe.mjs.
const content = { kind: 'content' }, place = { kind: 'place' };
const MAIN = { chunks: ['<main><i></i>', '<b></b>', '</main>'], holes: [place, place] };
const ROWS = [
  { chunks: ['', ''], holes: [place] },
  { chunks: ['', '', ''], holes: [place, place] },
  { chunks: ['', '<hr>', ''], holes: [place, place] },
  { chunks: ['<p>', '</p>'], holes: [content] },
  { chunks: ['a', '\nb'], holes: [place] },
];
const SPAN = { chunks: ['<span>', '</span>'], holes: [content] };
let seed = 99;
const random = (limit) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor((seed / 2147483648) * limit);
};
const keys = (count) =>
  Array.from({ length: count }, (_, key) => key)
    .filter(() => random(3) > 0)
    .map((key) => [random(2) ? random(count) : key, key])
    .sort(([a], [b]) => a - b)
    .map(([, key]) => key);
// The first hole of a row with an even key is a list. Every other hole holds content.
const row = (key, depth) => {
  const template = depth > 0 ? ROWS[key % 5] : SPAN;
  return {
    key,
    template,
    values: template.holes.map((_, index) =>
      depth > 0 && index === 0 && key % 5 !== 3 && key % 2 === 0
        ? keys(6).map((inner) => row(inner, depth - 1))
        : value(),
    ),
  };
};
const value = () =>
  [null, '', 'x' + random(9), '\n<&"\r' + random(9), { template: SPAN, values: ['y' + random(9)] }][random(5)];

export const models = Array.from({ length: 250 }, () => ({
  template: MAIN,
  values: [keys(10).map((key) => row(key, 2)), value()],
}));
/** What the page's own parser reads, in small chunks. */
export const served = [
  ...models,
  { template: { chunks: ['<p>a', '', '</p>'], holes: [place, place] }, values: ['0123456789'.repeat(20000), 'b'] },
  { template: { chunks: ['<p>', '</p>'], holes: [content] }, values: ['a lone surrogate ' + String.fromCharCode(0xd800)] },
];
