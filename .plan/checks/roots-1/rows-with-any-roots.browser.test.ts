import { afterEach, expect, it } from 'vitest';
import { CONTENT, PLACE } from './support/holes.ts';
import type { Item, Value } from './support/instance.ts';
import { describeNodes, html, hydrateServer, parseServer, renderFresh } from './support/page.ts';

// Rows with one root, with two, and with a place alone, which holds nothing, text, one element or two.
const ONE = html`<p>${CONTENT}</p>`;
const TWO = html`<dt>${CONTENT}</dt><dd>${CONTENT}</dd>`;
const ALONE = html`${PLACE}`;
const ENDS = html`${PLACE}<hr>${PLACE}`;
const LISTS = [html`<main>${CONTENT}</main>`, html`<main><i></i>${PLACE}<b></b></main>`];

let seed = 11;
const random = (limit: number): number => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return Math.floor((seed / 2_147_483_648) * limit);
};
const content = (key: number): Value =>
  [null, '', `text ${key}`, { template: ONE, values: [key] }, { template: TWO, values: [key, random(9)] }][random(5)]!;
const row = (key: number): Item =>
  [
    { template: ONE, values: [random(9)], key },
    { template: TWO, values: [key, random(9)], key },
    { template: ALONE, values: [content(key)], key },
    { template: ENDS, values: [content(key), content(key)], key },
  ][key % 4]!;
const model = (list: number): Item => {
  const keys = Array.from({ length: 12 }, (_, key) => key)
    .filter(() => random(4) > 0)
    .map((key) => [random(2) ? key : random(12), key] as const)
    .toSorted(([a], [b]) => a - b)
    .map(([, key]) => key);
  return { template: LISTS[list]!, values: [random(12) ? keys.map(row) : []] };
};

afterEach(() => {
  document.body.replaceChildren();
});

it.each([0, 1])('should render, update and hydrate random rows, list %i', (list) => {
  const start = model(list);
  const fresh = renderFresh(start);
  const hydrated = hydrateServer(start);
  for (let round = 0; round < 200; round++) {
    const next = model(list);
    const expected = describeNodes(parseServer(next));
    expect(describeNodes(renderFresh(next).host)).toEqual(expected);
    expect(describeNodes(hydrateServer(next).host)).toEqual(expected);
    for (const { host, instance } of [fresh, hydrated]) {
      instance.update(next);
      expect(describeNodes(host)).toEqual(expected);
    }
  }
});

it('should keep the elements of a row with two roots when it moves', () => {
  const at = (keys: number[]): Item => ({ template: LISTS[0]!, values: [keys.map((key) => ({ template: TWO, values: [key, key], key }))] });
  const { host, instance } = hydrateServer(at([1, 2, 3]));
  const before = [...host.querySelectorAll('dt, dd')];
  instance.update(at([3, 1, 2]));
  const after = [...host.querySelectorAll('dt, dd')];
  expect(after).toEqual([before[4], before[5], before[0], before[1], before[2], before[3]]);
  expect(after.every((element, index) => element === [4, 5, 0, 1, 2, 3].map((i) => before[i])[index])).toBe(true);
});
