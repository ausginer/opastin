import type { Template } from '@opastinjs/parts';
import {
  attribute,
  content,
  elementRef,
  fragment,
  instance,
  list,
  OptionalRef,
  property,
  renderComponent,
  RowRefs,
} from '../../src/generated.ts';
import {
  createContext,
  type Context,
  type LiveRefs,
  type ModelSignals,
} from '../../src/index.ts';
import { signal, type Signal } from '../../src/signals.ts';
import {
  attributeHole,
  CONTENT,
  define,
  html,
  ONLY_PLACE,
  PLACE,
  REF,
  toBrowser,
  toServer,
  VALUE,
  type Compiled,
} from './define.ts';

// A small reader, with the code that the compiler will write for it.

export type Sentence = Readonly<{
  id: number;
  finnish: string;
  translation: string | null;
}>;

export type Text = Readonly<{ title: string; sentences: readonly Sentence[] }>;

// The position of the speech lives outside the components.
type Player = Readonly<{ position: Signal<number> }>;

export const PlayerContext: Context<Player> = createContext<Player>({
  position: signal(0),
});

// view: ({ text }) => text ? <i>{text}</i> : <s>None</s>
const TRANSLATED = html`<i>${CONTENT}</i>`;
const NOT_TRANSLATED = html`<s>None</s>`;

export const Translation: Compiled<{ text: string | null }> = define<{
  text: string | null;
}>({
  template: ONLY_PLACE,
  view: ({ text }) => [
    text
      ? { template: TRANSLATED, values: [text] }
      : { template: NOT_TRANSLATED, values: [] },
  ],
  connect(block, { text }) {
    const translated = fragment(TRANSLATED, (inner) => {
      content(inner, () => text.value);
    });
    const notTranslated = fragment(NOT_TRANSLATED, () => {});
    content(block, () => (text.value ? translated : notTranslated));
  },
});

// view: ({ sentence, current }) => (
//   <li aria-current={current ? 'true' : undefined}>
//     {sentence.finnish} <Translation text={sentence.translation} />
//   </li>
// )
export const Row: Compiled<{ sentence: Sentence; current: boolean }> = define<{
  sentence: Sentence;
  current: boolean;
}>({
  template: html`<li${attributeHole('aria-current')}>${PLACE} ${PLACE}</li>`,
  view: ({ sentence, current }, _, use) => [
    current ? 'true' : undefined,
    sentence.finnish,
    renderComponent(toServer(Translation), { text: sentence.translation }, use),
  ],
  connect(block, { sentence, current }) {
    attribute(block, 'aria-current', () =>
      current.value ? 'true' : undefined,
    );
    content(block, () => sentence.value.finnish);
    content(
      block,
      instance(toBrowser(Translation), {
        text: () => sentence.value.translation,
      }),
    );
  },
});

// view: ({ heading, children }) => <section><h2>{heading}</h2>{children}</section>
export const Panel: Compiled<{ heading: string; children?: any }> = define<{
  heading: string;
  children?: any;
}>({
  template: html`<section><h2>${CONTENT}</h2>${PLACE}</section>`,
  view: ({ heading, children }) => [heading, children],
  connect(block, { heading, children }) {
    content(block, () => heading.value);
    content(block, () => children.value);
  },
});

export type ReaderProps = Readonly<{ text: Text | null; query?: string }>;

export type ReaderModel = {
  text: Text | null;
  query: string;
  failed: boolean;
  subtitles: boolean;
  position: Signal<number>;
};

export type ReaderRefs = {
  field: HTMLInputElement;
  failure: HTMLParagraphElement | null;
  rows: ReadonlyMap<number, Element>;
};

// view: (_, { text, query, failed, subtitles, position }, refs) => (
//   <main>
//     <h1>{text?.title}</h1>
//     <input ref={refs.field} value={query} />
//     {failed && <p ref={refs.failure}>The text can't be read</p>}
//     <Panel heading={query}>
//       <small>{text?.sentences.length}</small>
//       {text
//         ? text.sentences.map((s) => (
//             <Row key={s.id} ref={refs.rows} sentence={s} current={s.id === position} />
//           ))
//         : <p>Loading</p>}
//     </Panel>
//     {subtitles && <p lang="fi">{text?.sentences[position]?.finnish}</p>}
//   </main>
// )
const READER = html`<main><h1>${CONTENT}</h1><input${REF}${VALUE}>${PLACE}${PLACE}${PLACE}</main>`;
const FAILURE = html`<p${REF}>The text can't be read</p>`;
const IN_PANEL = html`<small>${CONTENT}</small>${PLACE}`;
const LOADING = html`<p>Loading</p>`;
const SUBTITLE = html`<p lang="fi">${CONTENT}</p>`;

export type Started = Readonly<{
  model: ModelSignals<ReaderModel>;
  refs: LiveRefs<ReaderRefs>;
}>;

/** @param onStart - Runs as the component's `runtime`. */
export function createReader(
  onStart: (started: Started) => void = () => {},
): Compiled<ReaderProps> {
  return define<ReaderProps, ReaderModel, ReaderRefs>({
    template: READER,
    init: ({ text, query = '' }, use) => ({
      text,
      query,
      failed: false,
      subtitles: true,
      position: use(PlayerContext).position,
    }),
    view: (_, { text, query, failed, subtitles, position }, use) => [
      text?.title,
      undefined,
      query,
      failed && { template: FAILURE, values: [undefined] },
      renderComponent(
        toServer(Panel),
        {
          heading: query,
          children: {
            template: IN_PANEL,
            values: [
              text?.sentences.length,
              text
                ? text.sentences.map((sentence) =>
                    renderComponent(
                      toServer(Row),
                      { sentence, current: sentence.id === position },
                      use,
                    ),
                  )
                : { template: LOADING satisfies Template, values: [] },
            ],
          },
        },
        use,
      ),
      subtitles && {
        template: SUBTITLE,
        values: [text?.sentences[position]?.finnish],
      },
    ],
    connect(block, _, { text, query, failed, subtitles, position }) {
      const failure = new OptionalRef<HTMLParagraphElement>();
      const rows = new RowRefs<number, Element>();

      content(block, () => text.value?.title);
      const field = elementRef(block) as HTMLInputElement;
      property(block, VALUE, () => query.value);

      const failed0 = fragment(FAILURE, (inner) => {
        failure.add(inner, elementRef(inner) as HTMLParagraphElement);
      });
      content(block, () => failed.value && failed0);

      const sentences = fragment(ONLY_PLACE, (inner) => {
        list(
          inner,
          () => text.value!.sentences,
          ({ id }) => id,
          (sentence) =>
            instance(
              toBrowser(Row),
              {
                sentence: () => sentence.value,
                current: () => sentence.value.id === position.value,
              },
              (row) => {
                rows.add(row, sentence.peek().id, row.nodes.first as Element);
              },
            ),
          [rows],
        );
      });
      const loading = fragment(LOADING, () => {});
      content(
        block,
        instance(toBrowser(Panel), {
          heading: () => query.value,
          children: fragment(IN_PANEL, (inner) => {
            content(inner, () => text.value?.sentences.length);
            content(inner, () => (text.value ? sentences : loading));
          }),
        }),
      );

      const subtitle = fragment(SUBTITLE, (inner) => {
        content(inner, () => text.value?.sentences[position.value]?.finnish);
      });
      content(block, () => subtitles.value && subtitle);

      return { field, failure: failure.signal, rows: rows.signal };
    },
    runtime(_, model, refs) {
      onStart({ model, refs });
    },
  });
}

export const TEXT: Text = {
  title: 'Aamu',
  sentences: [
    { id: 0, finnish: 'Hyvää huomenta', translation: 'Good morning' },
    { id: 1, finnish: 'Kiitos', translation: null },
  ],
};
