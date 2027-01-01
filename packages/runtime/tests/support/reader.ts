import {
  attribute,
  content,
  fragment,
  html,
  instance,
  list,
  OptionalRef,
  property,
  ref,
  renderComponent,
  rootElement,
  RowRefs,
  serverAttribute,
  serverContent,
  serverList,
  serverProperty,
  serverRef,
  serverRow,
  type Fragment,
  type Template,
} from '../../src/generated.ts';
import {
  createContext,
  type Context,
  type LiveRefs,
  type ModelSignals,
  type Use,
} from '../../src/index.ts';
import { signal, type Signal } from '../../src/signals.ts';
import { compile, toBrowser, toServer, type Compiled } from './define.ts';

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
export const Translation: Compiled<{ text: string | null }> = compile<{
  text: string | null;
}>(
  {
    view: ({ text }) =>
      html`${serverContent(text ? html`<i>${serverContent(text)}</i>` : html`<s>None</s>`)}`,
  },
  {
    view(block, { text }) {
      const translated = fragment(
        (inner) => html`<i>${content(inner, () => text.value)}</i>`,
      );
      const notTranslated = fragment(() => html`<s>None</s>`);
      return html`${content(block, () => (text.value ? translated : notTranslated))}`;
    },
  },
);

// view: ({ sentence, note, current }) => (
//   <li title={note} aria-current={current ? 'true' : undefined}>
//     {sentence.finnish} <Translation text={sentence.translation} />
//   </li>
// )
type RowProps = { sentence: Sentence; note: string; current: boolean };

export const Row: Compiled<RowProps> = compile<RowProps>(
  {
    view: ({ sentence, note, current }, _, use) =>
      html`<li${serverAttribute('title', note)}${serverAttribute('aria-current', current ? 'true' : undefined)}>${serverContent(sentence.finnish)} ${serverContent(renderComponent(toServer(Translation), { text: sentence.translation }, use))}</li>`,
  },
  {
    view: (block, { sentence, note, current }) =>
      html`<li${attribute(block, 'title', () => note.value)}${attribute(block, 'aria-current', () => (current.value ? 'true' : undefined))}>${content(block, () => sentence.value.finnish)} ${content(
        block,
        instance(toBrowser(Translation), {
          text: () => sentence.value.translation,
        }),
      )}</li>`,
  },
);

// view: ({ heading, children }) => <section><h2>{heading}</h2>{children}</section>
type PanelProps = { heading: string; children?: any };

export const Panel: Compiled<PanelProps> = compile<PanelProps>(
  {
    view: ({ heading, children }) =>
      html`<section><h2>${serverContent(heading)}</h2>${serverContent(children)}</section>`,
  },
  {
    view: (block, { heading, children }) =>
      html`<section><h2>${content(block, () => heading.value)}</h2>${content(block, () => children.value as Fragment)}</section>`,
  },
);

/** The note of a sentence is an object, so a row without one fails. */
export type Notes = Readonly<Record<number, { text: string } | undefined>>;

/** Gives each sentence a note that changes with the text. */
export function createNotes(text: Text | null): Notes {
  return Object.fromEntries(
    (text?.sentences ?? []).map(({ id, finnish }) => [
      id,
      { text: `${finnish} in ${text!.title}` },
    ]),
  );
}

// The ids of every sentence in the tests.
const SAME_NOTES: Notes = Object.fromEntries(
  Array.from({ length: 10 }, (_, id) => [id, { text: 'note' }]),
);

export type ReaderProps = Readonly<{ text: Text | null; query?: string }>;

export type ReaderModel = {
  text: Text | null;
  notes: Notes;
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

// view: (_, { text, notes, query, failed, subtitles, position }, refs) => (
//   <main>
//     <h1>{text?.title}</h1>
//     <input ref={refs.field} value={query} />
//     {failed && <p ref={refs.failure}>The text can't be read</p>}
//     <Panel heading={query}>
//       <small>{text?.sentences.length}</small>
//       {text
//         ? text.sentences.map((s) => (
//             <Row key={s.id} ref={refs.rows} sentence={s} note={notes[s.id].text}
//               current={s.id === position} />
//           ))
//         : <p>Loading</p>}
//     </Panel>
//     {subtitles && <p lang="fi">{text?.sentences[position]?.finnish}</p>}
//   </main>
// )
export type Started = Readonly<{
  model: ModelSignals<ReaderModel>;
  refs: LiveRefs<ReaderRefs>;
}>;

/** @param onStart - Runs as the component's `runtime`. */
export function createReader(
  onStart: (started: Started) => void = () => {},
): Compiled<ReaderProps> {
  const init = ({ text, query = '' }: ReaderProps, use: Use): ReaderModel => ({
    text,
    notes: SAME_NOTES,
    query,
    failed: false,
    subtitles: true,
    position: use(PlayerContext).position,
  });

  return compile<ReaderProps, ReaderModel, ReaderRefs>(
    {
      init,
      view: (_, { text, notes, query, failed, subtitles, position }, use) =>
        html`<main><h1>${serverContent(text?.title)}</h1><input${serverRef()}${serverProperty('value', query, { attribute: 'value', editable: true })}>${serverContent(
          failed && html`<p${serverRef()}>The text can't be read</p>`,
        )}${serverContent(
          renderComponent(
            toServer(Panel),
            {
              heading: query,
              children: html`<small>${serverContent(text?.sentences.length)}</small>${serverContent(
                text
                  ? html`${serverList(
                      text.sentences.map((sentence) =>
                        serverRow(
                          sentence.id,
                          renderComponent(
                            toServer(Row),
                            {
                              sentence,
                              note: notes[sentence.id]!.text,
                              current: sentence.id === position,
                            },
                            use,
                          ),
                        ),
                      ),
                    )}`
                  : html`<p>Loading</p>`,
              )}`,
            },
            use,
          ),
        )}${serverContent(
          subtitles &&
            html`<p lang="fi">${serverContent(text?.sentences[position]?.finnish)}</p>`,
        )}</main>`,
    },
    {
      init,
      view(
        block,
        _,
        { text, notes, query, failed, subtitles, position },
        refs,
      ): Template {
        const failure = new OptionalRef<HTMLParagraphElement>();
        const rows = new RowRefs<number, Element>();
        refs['failure'] = failure.signal;
        refs['rows'] = rows.signal;

        const failed0 = fragment(
          (inner) =>
            html`<p${ref(inner, (element: HTMLParagraphElement) => {
              failure.add(inner, element);
            })}>The text can't be read</p>`,
        );
        const sentences = fragment(
          (inner) =>
            html`${list(
              inner,
              () => text.value!.sentences,
              ({ id }) => id,
              (sentence) =>
                instance(
                  toBrowser(Row),
                  {
                    sentence: () => sentence.value,
                    note: () => notes.value[sentence.value.id]!.text,
                    current: () => sentence.value.id === position.value,
                  },
                  (row) => {
                    rows.add(row, sentence.peek().id, rootElement(row));
                  },
                ),
              [rows],
            )}`,
        );
        const loading = fragment(() => html`<p>Loading</p>`);
        const subtitle = fragment(
          (inner) =>
            html`<p lang="fi">${content(inner, () => text.value?.sentences[position.value]?.finnish)}</p>`,
        );

        return html`<main><h1>${content(block, () => text.value?.title)}</h1><input${ref(
          block,
          (element: HTMLInputElement) => {
            refs['field'] = element;
          },
        )}${property(block, 'value', () => query.value, { attribute: 'value', editable: true })}>${content(block, () => failed.value && failed0)}${content(
          block,
          instance(toBrowser(Panel), {
            heading: () => query.value,
            children: fragment(
              (inner) =>
                html`<small>${content(inner, () => text.value?.sentences.length)}</small>${content(inner, () => (text.value ? sentences : loading))}`,
            ),
          }),
        )}${content(block, () => subtitles.value && subtitle)}</main>`;
      },
      runtime(_, model, refs) {
        onStart({ model, refs });
      },
    },
  );
}

export const TEXT: Text = {
  title: 'Aamu',
  sentences: [
    { id: 0, finnish: 'Hyvää huomenta', translation: 'Good morning' },
    { id: 1, finnish: 'Kiitos', translation: null },
  ],
};
