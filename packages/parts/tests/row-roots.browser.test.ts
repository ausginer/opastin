import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT, PLACE } from './support/holes.ts';
import type { Item, Value } from './support/instance.ts';
import {
  areSameNodes,
  describeNodes,
  html,
  hydrateServer,
  parseServer,
  renderFresh,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const ROUNDS = 200;
const ONE = html`<p>${CONTENT}</p>`;
const TWO = html`<dt>${CONTENT}</dt><dd>${CONTENT}</dd>`;
const THREE = html`<dt>${CONTENT}</dt>, <dd>${CONTENT}</dd>`;
const ALONE = html`${PLACE}`;
const START = html`${PLACE}<hr>`;
const ENDS = html`${PLACE}<hr>${PLACE}`;
const AS_CONTENT = html`<main>${CONTENT}</main>`;
const AMONG_NODES = html`<main><i></i>${PLACE}<b></b></main>`;

// A linear congruential generator, so that each run has the same rows.
let seed = 11;

function random(limit: number): number {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return Math.floor((seed / 2_147_483_648) * limit);
}

/** What a root that is a place holds. It changes from write to write. */
function content(key: number): Value {
  const values: readonly Value[] = [
    null,
    '',
    `text ${key}`,
    { template: ONE, values: [key] },
    { template: TWO, values: [key, random(9)] },
  ];
  return values[random(values.length)];
}

/** A row always has the template of its key, as a row of one component does. */
function createRow(key: number): Item {
  const rows: readonly Item[] = [
    { template: ONE, values: [random(9)], key },
    { template: TWO, values: [key, random(9)], key },
    { template: ALONE, values: [content(key)], key },
    { template: START, values: [content(key)], key },
    { template: ENDS, values: [content(key), content(key)], key },
  ];
  return rows[key % rows.length]!;
}

function createRows(): readonly Item[] {
  return random(12) === 0
    ? []
    : Array.from({ length: 15 }, (_, key) => key)
        .filter(() => random(4) > 0)
        .map((key) => [random(2) === 0 ? random(15) : key, key] as const)
        .toSorted(([a], [b]) => a - b)
        .map(([, key]) => createRow(key));
}

describe.each([
  ['as the whole content', AS_CONTENT],
  ['among nodes', AMONG_NODES],
])('rows with any roots %s', (_, template) => {
  const models = Array.from({ length: ROUNDS }, () => ({
    template,
    values: [createRows()],
  }));

  it.each([
    ['rendered fresh', renderFresh],
    ['hydrated', hydrateServer],
  ])('should be %s and updated', (_, render) => {
    const { host, instance } = render(models[0]!);

    for (const model of models) {
      const expected = describeNodes(parseServer(model));
      expect(describeNodes(render(model).host)).toEqual(expected);
      instance.update(model);
      expect(describeNodes(host)).toEqual(expected);
      document.body.replaceChildren(host);
    }
  });

  it.each([
    ['fresh', renderFresh],
    ['hydrated', hydrateServer],
  ])('should keep all nodes of a moved %s row', (_, render) => {
    const list = (keys: readonly number[]): Item => ({
      template,
      values: [
        keys.map((key) => ({ template: THREE, values: [key, key], key })),
      ],
    });
    const { host, instance } = render(list([1, 2, 3]));
    const elements = [...host.querySelectorAll('dt, dd')];
    instance.update(list([3, 1, 2]));
    expect(
      areSameNodes(
        [...host.querySelectorAll('dt, dd')],
        [4, 5, 0, 1, 2, 3].map((index) => elements[index]),
      ),
    ).toBe(true);
    expect(describeNodes(host)).toEqual(
      describeNodes(parseServer(list([3, 1, 2]))),
    );
  });
});
