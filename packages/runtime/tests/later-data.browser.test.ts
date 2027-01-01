import { afterEach, describe, expect, it } from 'vitest';
import { effect, hydrate, renderToString } from '../src/index.ts';
import { signal } from '../src/signals.ts';
import {
  content,
  fragment,
  instance,
  list,
  renderComponent,
} from './support/connect.ts';
import {
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  toBrowser,
  toServer,
} from './support/define.ts';
import {
  areSame,
  countElementChanges,
  createHost,
  listElements,
  readHtml,
  WAYS,
} from './support/page.ts';
import { TEXT, type Sentence, type Text } from './support/reader.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const P = html`<p>${CONTENT}</p>`;
const LOADING = html`<p>Loading</p>`;
const FAILED = html`<p>The text can't be read</p>`;

/** `sentences.map((s) => <p key={s.id}>{s.finnish}</p>)` */
const viewSentences = (sentences: readonly Sentence[]) =>
  sentences.map(({ finnish }) => ({ template: P, values: [finnish] }));

/** The same as a branch. */
const createSentences = (read: () => readonly Sentence[]) =>
  fragment(ONLY_PLACE, (inner) => {
    list(
      inner,
      read,
      ({ id }) => id,
      (sentence) =>
        fragment(P, (row) => {
          content(row, () => sentence.value.finnish);
        }),
    );
  });

type Load = Readonly<{
  signal: AbortSignal;
  resolve: (text: Text) => void;
  reject: () => void;
}>;

/** The reader of `repo:RD-8`, whose loads the test ends. */
const createReader = () => {
  const loads: Load[] = [];
  const readText = (_: string, aborted: AbortSignal) =>
    new Promise<Text>((resolve, reject) => {
      loads.push({ signal: aborted, resolve, reject });
    });
  const reader = define<{ id: string }, { text: Text | 'loading' | 'failed' }>({
    template: html`<main>${PLACE}${PLACE}${PLACE}</main>`,
    init: () => ({ text: 'loading' }),
    view: (_, { text }) => [
      text === 'loading' && { template: LOADING, values: [] },
      text === 'failed' && { template: FAILED, values: [] },
      typeof text === 'object' && viewSentences(text.sentences),
    ],
    connect(block, _, { text }) {
      const loading = fragment(LOADING, () => {});
      const failure = fragment(FAILED, () => {});
      const sentences = createSentences(() => (text.value as Text).sentences);
      content(block, () => text.value === 'loading' && loading);
      content(block, () => text.value === 'failed' && failure);
      content(block, () => typeof text.value === 'object' && sentences);
    },
    runtime({ id }, { text }) {
      effect(() => {
        const loading = new AbortController();
        text.value = 'loading';
        readText(id.value, loading.signal).then(
          (value) => {
            if (!loading.signal.aborted) {
              text.value = value;
            }
          },
          () => {
            if (!loading.signal.aborted) {
              text.value = 'failed';
            }
          },
        );
        return () => {
          loading.abort();
        };
      });
    },
  });
  return { loads, reader };
};

const settle = async (): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve);
  });
};

describe('data that arrives after hydration', () => {
  it('should find the state before the data in the HTML', () => {
    const { reader } = createReader();
    const host = createHost(renderToString(reader.server, { id: 'a' }));
    const elements = listElements(host);
    const changes = countElementChanges(host, () => {
      hydrate(reader.browser, { id: 'a' }, host);
    });
    expect(readHtml(host)).toBe('<main><p>Loading</p></main>');
    expect(changes).toBe(0);
    expect(areSame(listElements(host), elements)).toBe(true);
  });

  it('should show that the load failed', async () => {
    const { loads, reader } = createReader();
    const host = createHost(renderToString(reader.server, { id: 'a' }));
    hydrate(reader.browser, { id: 'a' }, host);
    loads[0]!.reject();
    await settle();
    expect(readHtml(host)).toBe("<main><p>The text can't be read</p></main>");
  });
});

describe.each(WAYS)('data that arrives later, %s', (_, render) => {
  it('should replace a branch with a list', async () => {
    const { loads, reader } = createReader();
    const { host } = render(reader, { id: 'a' });
    loads[0]!.resolve(TEXT);
    await settle();
    expect(readHtml(host)).toBe(
      '<main><p>Hyvää huomenta</p><p>Kiitos</p></main>',
    );
  });

  it('should show one state at a time after a load that failed', async () => {
    const { loads, reader } = createReader();
    const id = signal('a');
    const page = define({
      template: ONLY_PLACE,
      view: (_props, _model, use) => [
        renderComponent(toServer(reader), { id: id.value }, use),
      ],
      connect(block) {
        content(block, instance(toBrowser(reader), { id: () => id.value }));
      },
    });
    const { host } = render(page, {});
    loads[0]!.reject();
    await settle();
    id.value = 'b';
    expect(readHtml(host)).toBe('<main><p>Loading</p></main>');
    loads[1]!.resolve(TEXT);
    await settle();
    expect(readHtml(host)).toBe(
      '<main><p>Hyvää huomenta</p><p>Kiitos</p></main>',
    );
  });

  it('should be able to go again from a branch that starts as a list', () => {
    const sentences = signal<readonly Sentence[] | undefined>(TEXT.sentences);
    const page = define({
      template: ONLY_PLACE,
      view: () => [
        sentences.value
          ? viewSentences(sentences.value)
          : { template: LOADING, values: [] },
      ],
      connect(block) {
        const shown = createSentences(() => sentences.value!);
        const loading = fragment(LOADING, () => {});
        content(block, () => (sentences.value ? shown : loading));
      },
    });
    const { host } = render(page, {});
    expect(readHtml(host)).toBe('<p>Hyvää huomenta</p><p>Kiitos</p>');
    sentences.value = undefined;
    expect(readHtml(host)).toBe('<p>Loading</p>');
  });

  it('should end a load when its prop changes, and when the instance ends', async () => {
    const { loads, reader } = createReader();
    const id = signal('slow');
    const page = define({
      template: ONLY_PLACE,
      view: (_props, _model, use) => [
        renderComponent(toServer(reader), { id: id.value }, use),
      ],
      connect(block) {
        content(block, instance(toBrowser(reader), { id: () => id.value }));
      },
    });
    const { host, end } = render(page, {});
    id.value = 'fast';
    expect(loads.map((load) => load.signal.aborted)).toEqual([true, false]);
    loads[1]!.resolve({ ...TEXT, sentences: TEXT.sentences.slice(1) });
    loads[0]!.resolve(TEXT);
    await settle();
    expect(readHtml(host)).toBe('<main><p>Kiitos</p></main>');
    end();
    expect(loads[1]!.signal.aborted).toBe(true);
  });
});
