import type { Template } from '@opastinjs/parts';
import type { Cleanup } from './component.ts';
import type { Source } from './connect.ts';
import type { Use } from './context.ts';
import { captureEffects } from './effect.ts';
import { createBlock, type Fragment } from './fragment.ts';
import type { Block } from './scope.ts';
import {
  batch,
  computed,
  isSignal,
  signal,
  type ReadonlySignal,
  type Signal,
} from './signals.ts';
import { runReported } from './updates.ts';

type Props = Readonly<Record<string, ReadonlySignal>>;
type Model = Readonly<Record<string, Signal>>;

/** A component as the compiler writes it for the browser. */
export type BrowserComponent = Readonly<{
  init?: (props: any, use: Use) => object;
  /**
   * Returns the literal, with a hole of the block at each place.
   *
   * @param refs - Gets the refs as `runtime` has them, at the latest when the nodes are
   *   there.
   */
  view: (
    block: Block,
    props: any,
    model: any,
    refs: Record<string, unknown>,
  ) => Template;
  runtime?: (props: any, model: any, refs: any) => Cleanup;
}>;

const NOTHING = signal(undefined);

/** Gives a signal for each prop that the parent left out. */
const MISSING_PROPS: object = new Proxy({}, { get: () => NOTHING });

function createProps(
  sources: Readonly<Record<string, Source<unknown>>>,
): Props {
  const props = Object.create(MISSING_PROPS) as Record<
    string,
    ReadonlySignal<unknown>
  >;

  for (const [name, source] of Object.entries(sources)) {
    props[name] =
      typeof source === 'function'
        ? computed(source as () => unknown)
        : signal(source);
  }

  return props;
}

/** Reads the props and the signals of `init`, and a running effect depends on them. */
function createModel(
  { init }: BrowserComponent,
  props: Props,
  use: Use,
): Model {
  const model: Record<string, Signal<unknown>> = {};

  if (init) {
    const values = Object.fromEntries(
      Object.entries(props).map(([name, prop]) => [name, prop.value]),
    );

    for (const [name, value] of Object.entries(init(values, use))) {
      model[name] = isSignal(value) ? value : signal(value);
    }
  }

  return model;
}

/**
 * A fragment that is a component.
 *
 * @param sources - The props. A prop that is a function needs a function that returns
 *   it.
 * @param onCreate - Runs when the component's nodes are there, such as for a ref.
 */
export function instance(
  component: BrowserComponent,
  sources: Readonly<Record<string, Source<unknown>>>,
  onCreate?: (block: Block) => void,
): Fragment {
  const { runtime } = component;

  return {
    create(outer, row) {
      const props = createProps(sources);
      const readModel = () => createModel(component, props, outer.mount.use);

      try {
        const model = readModel();
        const refs: Record<string, unknown> = {};
        const block = createBlock(
          (inner) => component.view(inner, props, model, refs),
          outer,
          row,
        );

        if (onCreate) {
          block.onMade(() => {
            onCreate(block);
          });
        }

        if (runtime) {
          const start = () => {
            const end = runtime(props, model, refs);

            if (end) {
              block.onEnd(end);
            }
          };

          block.mount.start(block, () => {
            batch(() => {
              // What it made before an error ends with the instance as usual.
              block.onEnd(
                captureEffects(() => {
                  runReported(start);
                }),
              );
            });
          });
        }

        return block;
      } catch (error) {
        // What `init` got and read decided what the view did.
        outer.mount.noteFailedRead(readModel);
        throw error;
      }
    },
  };
}
