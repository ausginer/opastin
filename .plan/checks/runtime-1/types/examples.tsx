// The examples of repo:RD-8 and repo:RD-11.
import { component, createContext, effect, type Signal } from 'runtime-types';

type Sentence = Readonly<{ id: number; finnish: string }>;
type Text = Readonly<{ title: string; sentences: readonly Sentence[] }>;
declare function readText(id: string, signal: AbortSignal): Promise<Text>;

export const Reader = component({
  init: (_: { id: string }) => ({ text: null as Text | null, failed: false }),
  view: (_, { text, failed }) => (
    <main>
      {failed && <p>The text can't be read</p>}
      {text ? text.sentences.map((s) => <p key={s.id}>{s.finnish}</p>) : <p>Loading</p>}
    </main>
  ),
  runtime: ({ id }, { text, failed }) => {
    effect(() => {
      const loading = new AbortController();
      readText(id.value, loading.signal).then(
        (value) => {
          if (!loading.signal.aborted) text.value = value;
        },
        () => {
          failed.value = !loading.signal.aborted;
        },
      );
      return () => loading.abort();
    });
  },
});

type Player = Readonly<{ position: Signal<number> }>;
declare const silentPlayer: Player;
const PlayerContext = createContext<Player>(silentPlayer);
type Props = Readonly<{ sentences: readonly Sentence[] }>;

export const Subtitle = component({
  init: (_: Props, use) => ({ position: use(PlayerContext).position }),
  view: ({ sentences }, { position }) => <p>{sentences[position]?.finnish}</p>,
  runtime: (_, { position }) => {
    position.value = 0;
  },
});
export const used = <Subtitle sentences={[]} />;
