// Type tests: `just typecheck` is their run. Each line after `@ts-expect-error` is an
// error, and no other line is.
import { signal, type ReadonlySignal, type Signal } from '@preact/signals-core';
import {
  component,
  createContext,
  effect,
  mount,
  provide,
  type Component,
  type Context,
} from '@opastinjs/runtime';

// An element of a library declares itself for the DOM, and the JSX types follow.
class TypesField extends HTMLElement {
  value = '';
  items: readonly string[] = [];
  readonly form: HTMLFormElement | null = null;
}

declare global {
  interface HTMLElementTagNameMap {
    'types-field': TypesField;
  }
}

type Sentence = Readonly<{
  id: number;
  finnish: string;
  translation: string | null;
}>;
type Text = Readonly<{ title: string; sentences: readonly Sentence[] }>;
type Player = Readonly<{ position: Signal<number>; rate: number }>;

declare function discard(...values: readonly unknown[]): void;
declare function readText(id: string, aborted: AbortSignal): Promise<Text>;

const PlayerContext: Context<Player> = createContext<Player>({
  position: signal(0),
  rate: 1,
});

const Row: Component<{ sentence: Sentence; current?: boolean }> = component({
  view: ({ sentence, current }: { sentence: Sentence; current?: boolean }) => (
    <li aria-current={current ? 'true' : undefined}>{sentence.finnish}</li>
  ),
});

type Refs = {
  field: TypesField;
  rows: ReadonlyMap<number, Element>;
  failure: HTMLParagraphElement | null;
};

type ReaderProps = { id: string; subtitles?: boolean };

export const Reader: Component<ReaderProps> = component({
  init: ({ subtitles = true }: ReaderProps, use) => ({
    text: null as Text | null,
    failed: false,
    subtitles,
    position: use(PlayerContext).position,
  }),
  view: ({ id }, { text, failed, subtitles, position }, refs: Refs) => {
    const now: number = position;
    return (
      <main>
        <types-field ref={refs.field} value={id} items={['a']} />
        {failed && <p ref={refs.failure}>The text can't be read</p>}
        {text ? (
          <ol>
            {text.sentences.map((sentence) => (
              <Row
                key={sentence.id}
                ref={refs.rows}
                sentence={sentence}
                current={sentence.id === now}
              />
            ))}
          </ol>
        ) : (
          <p>Loading</p>
        )}
        {subtitles && <p lang="fi">{text?.sentences[now]?.finnish}</p>}
      </main>
    );
  },
  runtime: ({ id, subtitles }, { text, failed, position }, refs) => {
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
    const shared: Signal<number> = position;
    shared.value = 1;
    const value: string = refs.field.value;
    const rows: ReadonlyMap<number, Element> = refs.rows.value;
    const failure: HTMLParagraphElement | null = refs.failure.value;
    // A prop that the parent left out is a signal too.
    const hasSubtitles: boolean | undefined = subtitles.value;
    // @ts-expect-error a prop is read-only
    id.value = value;
    // @ts-expect-error a text or null
    text.value = 1;
    return () => {
      discard(rows, failure, hasSubtitles);
    };
  },
});

const fixed: ReadonlySignal<string> = signal('a');

export const ReadonlyField: Component<{}> = component({
  init: () => ({ fixed }),
  view: (_, model) => <p>{model.fixed.toUpperCase()}</p>,
  runtime: (_, model) => {
    // @ts-expect-error a read-only signal stays read-only
    model.fixed.value = 'b';
  },
});

export const Asynchronous: Component<{ id: string }> = component({
  view: (_: { id: string }) => <p />,
  // @ts-expect-error an async function returns a promise, and not the function that runs at the end
  runtime: async () => {
    await Promise.resolve();
  },
});

const sentence: Sentence = {
  id: 1,
  finnish: 'Hyvää huomenta',
  translation: null,
};

// The parent asserts a narrower type for the ref of a component.
export const Narrow: Component<{}> = component({
  view: (_: {}, __, refs: { row: HTMLLIElement }) => (
    <ol>
      <Row ref={refs.row} sentence={sentence} current />
    </ol>
  ),
});

export const provided: ReturnType<typeof provide> = provide(PlayerContext, {
  position: signal(1),
  rate: 2,
});
// @ts-expect-error the value is another one than the context's
provide(PlayerContext, { position: 1, rate: 2 });

declare const host: Element;
mount(Reader, { id: 'a' }, host, { contexts: [provided] });
// @ts-expect-error a prop is missing
mount(Reader, {}, host);
