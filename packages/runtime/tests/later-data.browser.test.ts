import { afterEach, describe, expect, it } from 'vitest';
import {
  content,
  fragment,
  instance,
  list,
  renderComponent,
  type Block,
} from '../src/generated.ts';
import { effect, hydrate, renderToString } from '../src/index.ts';
import { signal } from '../src/signals.ts';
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

/** `text ? text.sentences.map((s) => <p key={s.id}>{s.finnish}</p>) : <p>Loading</p>` */
const viewSentences = (sentences: readonly Sentence[] | undefined) =>
  sentences?.map(({ finnish }) => ({ template: P, values: [finnish] })) ?? {
    template: LOADING,
    values: [],
  };

const connectSentences = (
  block: Block,
  read: () => readonly Sentence[] | undefined,
) => {
  const loading = fragment(LOADING, () => {});
  const sentences = fragment(ONLY_PLACE, (inner) => {
    list(
      inner,
      () => read()!,
      ({ id }) => id,
      (sentence) =>
        fragment(P, (row) => {
          content(row, () => sentence.value.finnish);
        }),
    );
  });
  content(block, () => (read() ? sentences : loading));
};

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
  const reader = define<{ id: string }, { text: Text | null; failed: boolean }>(
    {
      template: html`<main>${PLACE}${PLACE}</main>`,
      init: () => ({ text: null, failed: false }),
      view: (_, { text, failed }) => [
        failed && { template: FAILED, values: [] },
        viewSentences(text?.sentences),
      ],
      connect(block, _, { text, failed }) {
        const failure = fragment(FAILED, () => {});
        content(block, () => failed.value && failure);
        connectSentences(block, () => text.value?.sentences);
      },
      runtime({ id }, { text, failed }) {
        effect(() => {
          const loading = new AbortController();
          readText(id.value, loading.signal).then(
            (value) => {
              if (!loading.signal.aborted) {
                text.value = value;
              }
            },
            () => {
              failed.value = !loading.signal.aborted;
            },
          );
          return () => {
            loading.abort();
          };
        });
      },
    },
  );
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
    expect(readHtml(host)).toBe(
      "<main><p>The text can't be read</p><p>Loading</p></main>",
    );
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

  it('should be able to go again from a branch that starts as a list', () => {
    const sentences = signal<readonly Sentence[] | undefined>(TEXT.sentences);
    const page = define({
      template: ONLY_PLACE,
      view: () => [viewSentences(sentences.value)],
      connect(block) {
        connectSentences(block, () => sentences.value);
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
