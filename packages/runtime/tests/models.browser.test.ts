import { afterEach, describe, expect, it } from 'vitest';
import { effect, hydrate, provide, renderToString } from '../src/index.ts';
import { batch, signal } from '../src/signals.ts';
import { withModel } from './support/define.ts';
import {
  areSame,
  countElementChanges,
  createHost,
  describeNodes,
  describeServer,
  listElements,
  renderFresh,
  watchErrors,
  WAYS,
} from './support/page.ts';
import {
  createNotes,
  createReader,
  PlayerContext,
  type Sentence,
  type Started,
  type Text,
} from './support/reader.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const MODELS = 100;

// A linear congruential generator, so that each run has the same models.
let seed = 42;

function random(limit: number): number {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return Math.floor((seed / 2_147_483_648) * limit);
}

function pick<T>(values: readonly T[]): T {
  return values[random(values.length)]!;
}

const createText = (): Text => ({
  title: pick(['', 'Aamu', 'A & <b>']),
  sentences: Array.from({ length: 7 }, (_, id) => id)
    .filter(() => random(3) > 0)
    .map((id) => [random(100), id] as const)
    .toSorted(([a], [b]) => a - b)
    .map(([, id]): Sentence => ({
      id,
      finnish: pick(['', 'yksi', 'kaksi "2"']),
      translation: pick([null, '', 'one', 'two\r\n2']),
    })),
});

const createModel = () => {
  const text = pick([null, createText(), createText(), createText()]);
  return {
    text,
    notes: createNotes(text),
    query: pick(['', 'a', 'b <c>']),
    failed: pick([false, true]),
    subtitles: pick([false, true]),
    position: random(7),
  };
};

const models = Array.from({ length: MODELS }, createModel);

/** The component starts with the model as its `init` gives it. */
const startWith = (model: ReturnType<typeof createModel>) => {
  const reader = createReader();
  return {
    server: withModel(reader, model),
    browser: withModel({ ...reader, server: reader.browser }, model),
  };
};

describe('random models', () => {
  it('should give the DOM of the server when they are rendered fresh', () => {
    for (const model of models) {
      const reader = startWith(model);
      const { host } = renderFresh(reader, { text: null });
      expect(describeNodes(host)).toEqual(
        describeServer(reader.server, { text: null }),
      );
    }
  });

  it.each(WAYS)(
    'should give the DOM of the server after each update, %s',
    (_, render) => {
      const errors = watchErrors();
      let started: Started | undefined;
      const position = signal(0);
      const reader = createReader((value) => {
        started = value;
        const { text, notes } = value.model;
        // So a new row is made before its note is there.
        effect(() => {
          notes.value = createNotes(text.value);
        });
      });
      const { host } = render(
        reader,
        { text: null },
        { contexts: [provide(PlayerContext, { position })] },
      );

      const fields: object = started!.model;

      for (const model of models) {
        const writes = Object.entries(model)
          .filter(([name]) => name !== 'notes')
          .map(([name, value]) => [random(100), name, value] as const)
          .toSorted(([a], [b]) => a - b);
        batch(() => {
          for (const [, name, value] of writes) {
            (fields as Record<string, { value: unknown }>)[name]!.value = value;
          }
        });
        expect(describeNodes(host)).toEqual(
          describeServer(withModel(reader, model), { text: null }),
        );
      }

      expect(errors).toEqual([]);
    },
  );

  it('should keep every element when they are hydrated', () => {
    for (const model of models) {
      const reader = startWith(model);
      const host = createHost(renderToString(reader.server, { text: null }));
      const elements = listElements(host);
      const changes = countElementChanges(host, () => {
        hydrate(reader.browser, { text: null }, host);
      });
      expect(changes).toBe(0);
      expect(areSame(listElements(host), elements)).toBe(true);
      expect(describeNodes(host)).toEqual(
        describeServer(reader.server, { text: null }),
      );
    }
  });
});
