import { createUse, type Provided, type Use } from './context.ts';
import { Scope, type Block, type Mount } from './scope.ts';
import { batch, untracked } from './signals.ts';
import { startLater } from './updates.ts';

/** What `mount` and `hydrate` take beside the component. */
export type RenderOptions = Readonly<{
  /** The contexts of the whole tree, each from `provide`. */
  contexts?: readonly Provided[];
}>;

/** Tells the listeners of elements that they have a value that the model doesn't know. */
function dispatchInput(elements: Iterable<Element>): void {
  for (const element of elements) {
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

/** The instances of one host. */
export class Root implements Mount {
  readonly scope: Scope = new Scope(this, null);
  readonly use: Use;
  readonly #host: Element;
  /** What waits for the end of the first render, or nothing after it. */
  #waiting: Array<() => void> | null = [];

  constructor(host: Element, { contexts }: RenderOptions = {}) {
    this.#host = host;
    this.use = createUse(contexts);
  }

  start(block: Block, run: () => void): void {
    if (this.#waiting) {
      this.#waiting.push(() => {
        // A repair drops what the first attempt has made.
        if (!block.ended) {
          run();
        }
      });
    } else {
      startLater(block, run);
    }
  }

  /**
   * Starts every instance, when the nodes of the first render are in the document.
   *
   * @param changed - The elements that the user changed before.
   * @returns A function that ends every instance and empties the host.
   */
  run(changed: readonly Element[] = []): () => void {
    const waiting = this.#waiting!;
    this.#waiting = null;

    for (const run of waiting) {
      run();
    }

    dispatchInput(changed);

    // A browser can put back the values of a form after it has loaded the page, and
    // fires no event for them.
    const listening = new AbortController();
    window.addEventListener(
      'pageshow',
      () => {
        const elements = new Set<Element>();
        this.scope.collectChanged(elements);
        dispatchInput(elements);
      },
      { once: true, signal: listening.signal },
    );

    return () => {
      listening.abort();
      this.#host.replaceChildren();
      batch(() => {
        untracked(() => {
          this.scope.end();
        });
      });
    };
  }
}
