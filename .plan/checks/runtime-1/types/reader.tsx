// What does TypeScript say about the reader, written with the proposed declarations?
import { component, createContext, effect, type ReadonlySignal, type Signal } from 'runtime-types';

// An element of a library declares itself for the DOM, and the JSX types follow.
class MxTextField extends HTMLElement {
  value = '';
}
declare global {
  interface HTMLElementTagNameMap {
    'mx-text-field': MxTextField;
  }
}

type Sentence = Readonly<{ id: number; finnish: string; translation: string | null }>;
type Text = Readonly<{ title: string; sentences: readonly Sentence[] }>;
type Player = Readonly<{ position: Signal<number>; rate: number }>;
declare const nothing: Signal<number>;
declare function readText(id: string, signal: AbortSignal): Promise<Text>;
const PlayerContext = createContext<Player>({ position: nothing, rate: 1 });

const Row = component({
  view: ({ sentence, current }: { sentence: Sentence; current: boolean }) => (
    <li aria-current={current ? 'true' : undefined}>{sentence.finnish}</li>
  ),
});

type Refs = {
  field: MxTextField;
  rows: ReadonlyMap<number, Element>;
  failure: HTMLParagraphElement | null;
};

export const Reader = component({
  init: ({ subtitles = true }: { id: string; subtitles?: boolean }, use) => ({
    text: null as Text | null,
    failed: false,
    subtitles,
    position: use(PlayerContext).position,
  }),
  view: ({ id }, { text, failed, subtitles, position }, refs: Refs) => {
    const now: number = position;
    return (
      <main>
        <mx-text-field ref={refs.field} value={id} />
        {failed && <p ref={refs.failure}>The text can't be read</p>}
        {text ? (
          <ol>
            {text.sentences.map((sentence) => (
              <Row key={sentence.id} ref={refs.rows} sentence={sentence} current={sentence.id === now} />
            ))}
          </ol>
        ) : (
          <p>Loading</p>
        )}
        {subtitles && <p lang="fi">{text?.sentences[now]?.finnish}</p>}
      </main>
    );
  },
  runtime: ({ id }, { text, failed, position }, refs) => {
    effect(() => {
      const loading = new AbortController();
      readText(id.value, loading.signal).then(
        (value) => {
          text.value = value;
        },
        () => {
          failed.value = !loading.signal.aborted;
        },
      );
      return () => loading.abort();
    });
    const shared: Signal<number> = position;
    shared.value = 1;
    const value: string = refs.field.value;
    const rows: ReadonlyMap<number, Element> = refs.rows.value;
    const failure: HTMLParagraphElement | null = refs.failure.value;
    // @ts-expect-error a prop is read-only
    id.value = value;
    // @ts-expect-error a text or null
    text.value = 1;
    return () => void [rows, failure];
  },
});

const fixed: ReadonlySignal<string> = { value: 'a', peek: () => 'a' };
export const ReadonlyField = component({
  init: () => ({ fixed }),
  view: (_, { fixed }) => <p>{fixed.toUpperCase()}</p>,
  runtime: (_, { fixed }) => {
    // @ts-expect-error a read-only signal stays read-only
    fixed.value = 'b';
  },
});

export const Asynchronous = component({
  view: (_: { id: string }) => <p />,
  // @ts-expect-error an async function returns a promise, and not the function that runs at the end
  runtime: async () => {
    await Promise.resolve();
  },
});

// A narrower type for the ref of a component: does TypeScript object?
type NarrowRefs = { row: HTMLLIElement };
const sentence: Sentence = { id: 1, finnish: 'Hyvää huomenta', translation: null };
export const Narrow = component({
  view: (_: {}, __, refs: NarrowRefs) => (
    <ol>
      <Row ref={refs.row} sentence={sentence} current />
    </ol>
  ),
});

// @ts-expect-error a library's element checks its properties
export const wrongValue = <mx-text-field value={1} />;
// A boolean would be left out instead of written as "false". Only a listed name is checked.
export const notListed = <p aria-current={false} />;
// @ts-expect-error the same with a listed name
export const listed = <p aria-pressed={false} />;
