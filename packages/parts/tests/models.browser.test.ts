import { afterEach, describe, expect, it } from 'vitest';
import {
  attribute,
  CHECKED,
  CONTENT,
  INPUT_VALUE,
  PLACE,
  unwritten,
} from './support/holes.ts';
import type { Item, Value } from './support/item.ts';
import {
  areSameNodes,
  countComments,
  countElementChanges,
  describeNodes,
  html,
  hydrate,
  hydrateServer,
  listElements,
  parseServer,
  renderFresh,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

class ModelCard extends HTMLElement {
  data: unknown;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';
  }
}

customElements.define('model-card', ModelCard);

const MODELS = 100;
const SECTION = html`<section${attribute('class')}><h2>${CONTENT}</h2>, ${PLACE}: ${PLACE}<ul>${CONTENT}</ul>${PLACE}</section>`;
const GROUP = html`<li${attribute('title')}><input type="checkbox"${CHECKED}>${PLACE}<ol><li>start</li>${PLACE}</ol></li>`;
const LEAF = html`<li><input${INPUT_VALUE}>${PLACE}</li>`;
const CARD = html`<model-card${attribute('lang')}${unwritten('data')}><b>${CONTENT}</b>${PLACE}</model-card>`;
const ROOTS = html`${PLACE}<hr>${PLACE}`;

// A linear congruential generator, so that each run has the same models.
let seed = 42;

function random(limit: number): number {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return Math.floor((seed / 2_147_483_648) * limit);
}

function pick<T>(values: readonly T[]): T {
  return values[random(values.length)]!;
}

const text = (): string => pick(['', 'a', 'b & c', '<d>', '\n e', 'f\r\ng']);

/** Some keys of a few, in any order, so that rows come, go and move. */
const keys = (): number[] =>
  Array.from({ length: 7 }, (_, key) => key)
    .filter(() => random(3) > 0)
    .map((key) => [random(100), key] as const)
    .toSorted(([a], [b]) => a - b)
    .map(([, key]) => key);

function content(depth: number): Value {
  const kind = random(depth > 0 ? 5 : 3);

  if (kind === 0) {
    return pick([null, undefined, false, true]);
  }

  if (kind < 3) {
    return text();
  }

  return kind === 3
    ? {
        template: CARD,
        values: [
          pick([null, 'en', 'de']),
          random(3),
          text(),
          content(depth - 1),
        ],
      }
    : { template: ROOTS, values: [content(depth - 1), content(depth - 1)] };
}

const createModel = (): Item => ({
  template: SECTION,
  values: [
    pick([null, false, true, 'x', 'y "z"']),
    text(),
    content(2),
    content(1),
    keys().map((key) => ({
      template: GROUP,
      values: [
        text(),
        random(2) === 0,
        content(1),
        keys().map((leaf) => ({
          template: LEAF,
          values: [pick(['', 'v', 'w']), content(0)],
          key: leaf,
        })),
      ],
      key,
    })),
    content(1),
  ],
});

const models = Array.from({ length: MODELS }, createModel);

/** The cards' property, which the server's HTML doesn't show. */
const readData = (root: Element): unknown[] =>
  Array.from(
    root.querySelectorAll<ModelCard>('model-card'),
    ({ data }) => data,
  );

/** An element without content has no comment. */
function countEmptyPlaces(value: unknown, isPlace = false): number {
  if (Array.isArray(value) && value.length > 0) {
    return value.reduce<number>((sum, item) => sum + countEmptyPlaces(item), 0);
  }

  if (typeof value === 'object' && value !== null && 'template' in value) {
    const { template, values } = value as Item;
    return template.holes.reduce(
      (sum, { kind }, index) =>
        kind === 'content' || kind === 'place'
          ? sum + countEmptyPlaces(values[index], kind === 'place')
          : sum,
      0,
    );
  }

  const isEmpty =
    value == null ||
    typeof value === 'boolean' ||
    value === '' ||
    Array.isArray(value);
  return isPlace && isEmpty ? 1 : 0;
}

function expectModel(host: HTMLElement, model: Item): void {
  const server = parseServer(model);
  expect(describeNodes(host)).toEqual(describeNodes(server));
  server.remove();
}

describe('random models', () => {
  it('should render fresh as the server does', () => {
    for (const model of models) {
      expectModel(renderFresh(model).host, model);
    }
  });

  it('should hydrate without a change of an element', () => {
    for (const model of models) {
      const host = parseServer(model);
      const elements = listElements(host);
      const changes = countElementChanges(host, () => {
        hydrate(host, model);
      });
      expect(changes).toBe(0);
      expect(areSameNodes(listElements(host), elements)).toBe(true);
      expect(countComments(host)).toBe(countEmptyPlaces(model));
      expectModel(host, model);
    }
  });

  it.each([
    ['fresh', renderFresh],
    ['hydrated', hydrateServer],
  ])('should be written one after another into a %s group', (_, render) => {
    const rendered = render(models[0]!);

    for (const model of models) {
      rendered.update(model);
      expectModel(rendered.host, model);
      const fresh = renderFresh(model);
      expect(readData(rendered.host)).toEqual(readData(fresh.host));
      fresh.host.remove();
    }
  });
});
