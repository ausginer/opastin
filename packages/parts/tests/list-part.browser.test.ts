import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT, INPUT_VALUE, PLACE } from './support/holes.ts';
import type { Item } from './support/instance.ts';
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

const ROW = html`<li><input${INPUT_VALUE}>${PLACE}</li>`;
const AMONG_NODES = html`<ul><li>first</li>${PLACE}<li>last</li></ul>`;
const AS_CONTENT = html`<ul>${CONTENT}</ul>`;

const row = (key: number): Item => ({
  template: ROW,
  values: [`${key}`, key],
  key,
});
const range = (length: number, start = 1): number[] =>
  Array.from({ length }, (_, index) => start + index);

/** The elements that left their place or came to one. */
function findMoved(host: HTMLElement, action: () => void): Set<Node> {
  const observer = new MutationObserver(() => {});
  observer.observe(host.querySelector('ul')!, { childList: true });
  action();
  const nodes = observer
    .takeRecords()
    .flatMap(({ addedNodes, removedNodes }) => [
      ...addedNodes,
      ...removedNodes,
    ]);
  observer.disconnect();
  return new Set(nodes);
}

const CHANGES: ReadonlyArray<
  readonly [
    name: string,
    before: readonly number[],
    after: readonly number[],
    moved: number,
  ]
> = [
  ['an appended row', [1, 2, 3], [1, 2, 3, 4], 0],
  ['a prepended row', [1, 2, 3], [4, 1, 2, 3], 0],
  ['an inserted row', [1, 2, 3], [1, 4, 2, 3], 0],
  ['a removed row', [1, 2, 3], [1, 3], 0],
  ['the first and the last row removed', [1, 2, 3], [2], 0],
  ['two swapped rows', [1, 2, 3, 4, 5], [1, 4, 3, 2, 5], 2],
  ['the last row moved to the front', [1, 2, 3, 4], [4, 1, 2, 3], 1],
  ['the first row moved to the end', [1, 2, 3, 4], [2, 3, 4, 1], 1],
  ['reversed rows', [1, 2, 3, 4], [4, 3, 2, 1], 3],
  ['shuffled rows', [1, 2, 3, 4, 5, 6], [3, 1, 2, 6, 4, 5], 2],
  ['rows replaced around the others', [1, 2, 3, 4, 5], [6, 2, 7, 4, 8], 0],
  ['rows removed, added and moved', [1, 2, 3, 4, 5], [5, 6, 2, 3, 7], 1],
  ['every row replaced', [1, 2, 3], [4, 5], 0],
  ['no row left', [1, 2, 3], [], 0],
  ['the first rows', [], [1, 2, 3], 0],
];

describe.each([
  ['among nodes', AMONG_NODES],
  ['as the whole content', AS_CONTENT],
])('ListPart %s', (_, template) => {
  const list = (keys: readonly number[]): Item => ({
    template,
    values: [keys.map(row)],
  });
  const findRow = (host: HTMLElement, key: number): Element | undefined =>
    [...host.querySelectorAll('li')].find(
      ({ textContent }) => textContent === `${key}`,
    );

  describe.each([
    ['fresh', renderFresh],
    ['hydrated', hydrateServer],
  ])('%s', (_, render) => {
    it.each(CHANGES)('should give the order for %s', (...change) => {
      const [, before, after] = change;
      const { host, instance } = render(list(before));
      instance.update(list(after));
      expect(describeNodes(host)).toEqual(
        describeNodes(parseServer(list(after))),
      );
    });

    it.each(CHANGES)('should move the fewest rows for %s', (...change) => {
      const [, before, after, moved] = change;
      const { host, instance } = render(list(before));
      const kept = before.filter((key) => after.includes(key));
      const elements = kept.map((key) => findRow(host, key));
      const changed = findMoved(host, () => {
        instance.update(list(after));
      });
      expect(
        areSameNodes(
          kept.map((key) => findRow(host, key)),
          elements,
        ),
      ).toBe(true);
      expect(elements.filter((element) => changed.has(element!))).toHaveLength(
        moved,
      );
    });
  });

  it('should keep the focus in a row between replaced rows', () => {
    const { host, instance } = renderFresh(list([1, 2, 3]));
    const field = findRow(host, 2)!.querySelector('input')!;
    field.focus();
    instance.update(list([4, 2, 5]));
    expect(document.activeElement).toBe(field);
  });

  it('should order many rows after random changes', () => {
    // A linear congruential generator, so that each run has the same rows.
    let seed = 7;
    const random = (limit: number): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((seed / 2_147_483_648) * limit);
    };
    const { host, instance } = renderFresh(list(range(20)));
    let elements = new Map<number, Element>();

    for (let round = 0; round < 50; round++) {
      const keys = range(30)
        .filter(() => random(3) > 0)
        .map((key) => [random(4) === 0 ? random(30) : key, key] as const)
        .toSorted(([a], [b]) => a - b)
        .map(([, key]) => key);
      instance.update(list(keys));
      expect(describeNodes(host)).toEqual(
        describeNodes(parseServer(list(keys))),
      );
      const next = new Map(keys.map((key) => [key, findRow(host, key)!]));

      for (const [key, element] of next) {
        expect(elements.get(key) ?? element).toBe(element);
      }

      elements = next;
    }
  });

  it('should tell a removed row once', () => {
    const { instance, log } = renderFresh(list([1, 2, 3]));
    instance.update(list([1, 3]));
    instance.update(list([3, 1]));
    expect(log.disposed.map(({ key }) => key)).toEqual([2]);
  });

  it('should tell each row of a cleared list once', () => {
    const { instance, log } = hydrateServer(list([1, 2]));
    instance.update(list([]));
    instance.update(list([]));
    expect(log.disposed.map(({ key }) => key)).toEqual([1, 2]);
  });

  it('should tell each row once when all are replaced', () => {
    const { instance, log } = renderFresh(list([1, 2]));
    instance.update(list([3]));
    expect(log.disposed.map(({ key }) => key)).toEqual([1, 2]);
  });
});

describe('a list in a template that is removed', () => {
  it('should tell each row once', () => {
    const template = html`<div>${CONTENT}</div>`;
    const list: Item = { template: AS_CONTENT, values: [[row(1), row(2)]] };
    const { instance, log } = renderFresh({ template, values: [list] });
    instance.update({ template, values: [null] });
    expect(log.disposed.map(({ key }) => key)).toEqual([undefined, 1, 2]);
  });
});

describe('a row that throws while it is made', () => {
  it.each([
    ['fresh', renderFresh],
    ['hydrated', hydrateServer],
  ])('should leave the %s place as it was', (_, render) => {
    const list = (rows: readonly Item[]): Item => ({
      template: AMONG_NODES,
      values: [rows],
    });
    const broken: Item = {
      template: html`<li>${CONTENT}</li>`,
      values: [
        {
          toString(): string {
            throw new TypeError('broken');
          },
        },
      ],
      key: 9,
    };
    const { host, instance, log } = render(list([row(1), row(2)]));
    const elements = [...host.querySelectorAll('li')];

    expect(() => {
      instance.update(list([row(2), row(3), broken]));
    }).toThrow(TypeError);
    expect(areSameNodes([...host.querySelectorAll('li')], elements)).toBe(true);
    // Row 3 was made, and never reached the document.
    expect(log.disposed.map(({ key }) => key)).toEqual([3]);

    const next = list([row(3), row(2)]);
    instance.update(next);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(next)));
    expect(log.disposed.map(({ key }) => key)).toEqual([3, 1]);
  });
});
