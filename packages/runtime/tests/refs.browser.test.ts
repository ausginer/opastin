import { afterEach, describe, expect, it } from 'vitest';
import { effect, hydrate, renderToString } from '../src/index.ts';
import { areSame, createHost, watchErrors, WAYS } from './support/page.ts';
import {
  createReader,
  TEXT,
  type Sentence,
  type Started,
} from './support/reader.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const [first, second] = TEXT.sentences as [Sentence, Sentence];
const third: Sentence = { id: 2, finnish: 'Hei', translation: null };

const hasCurrentRows = (host: Element, { refs }: Started): boolean =>
  areSame([...refs.rows.value.values()], [...host.querySelectorAll('li')]);

describe.each(WAYS)('refs, %s', (_, render) => {
  const start = () => {
    let started: Started | undefined;
    const { host } = render(
      createReader((value) => {
        started = value;
      }),
      { text: TEXT },
    );
    return { host, started: started! };
  };

  it('should give the element that is always there', () => {
    const { host, started } = start();
    expect(started.refs.field === host.querySelector('input')).toBe(true);
  });

  it('should give a signal of the element in a condition', () => {
    const {
      host,
      started: { model, refs },
    } = start();
    const seen: Array<string | undefined> = [];
    effect(() => {
      seen.push(refs.failure.value?.localName);
    });
    model.failed.value = true;
    expect(refs.failure.value === host.querySelector('main > p')).toBe(true);
    model.failed.value = false;
    expect(refs.failure.value).toBeNull();
    expect(seen).toEqual([undefined, 'p', undefined]);
  });

  it('should give a signal of the elements in a list by key, in the order of the rows', () => {
    const { host, started } = start();
    const { model, refs } = started;
    const seen: number[][] = [];
    effect(() => {
      seen.push([...refs.rows.value.keys()]);
    });
    expect(hasCurrentRows(host, started)).toBe(true);
    model.text.value = { ...TEXT, sentences: [second, third, first] };
    expect(hasCurrentRows(host, started)).toBe(true);
    model.text.value = { ...TEXT, sentences: [first, second, third] };
    expect(hasCurrentRows(host, started)).toBe(true);
    model.text.value = { ...TEXT, sentences: [third] };
    expect(hasCurrentRows(host, started)).toBe(true);
    // The same row with a new value keeps the map.
    model.text.value = { ...TEXT, sentences: [{ ...third, finnish: 'Moi' }] };
    model.text.value = null;
    expect(refs.rows.value.size).toBe(0);
    model.text.value = TEXT;
    expect(hasCurrentRows(host, started)).toBe(true);
    expect(seen).toEqual([[0, 1], [1, 2, 0], [0, 1, 2], [2], [], [0, 1]]);
  });

  it('should keep the elements of the rows when a new row throws', () => {
    const errors = watchErrors();
    const { host, started } = start();
    const broken = {
      id: 3,
      get finnish(): string {
        throw new Error('row');
      },
      translation: null,
    };
    started.model.text.value = { ...TEXT, sentences: [first, third, broken] };
    expect(errors).toEqual(['row']);
    expect([...started.refs.rows.value.keys()]).toEqual([0, 1]);
    expect(hasCurrentRows(host, started)).toBe(true);
  });
});

describe('refs after a repair', () => {
  it('should give the elements that are in the page', () => {
    watchErrors();
    let started: Started | undefined;
    const reader = createReader((value) => {
      started = value;
    });
    const host = createHost(
      renderToString(reader.server, { text: TEXT }).replace(
        '<li>Kiitos',
        '<li>Hei',
      ),
    );
    hydrate(reader.browser, { text: TEXT }, host);
    expect(hasCurrentRows(host, started!)).toBe(true);
  });
});
