import type { Group } from '@opastinjs/parts';
import { createUse, type Provided, type Use } from './context.ts';
import { Scope, type Block, type Mount } from './scope.ts';
import { batch, untracked } from './signals.ts';
import { startLater } from './updates.ts';

/** What `mount` and `hydrate` take beside the component. */
export type RenderOptions = Readonly<{
  /** The contexts of the whole tree, each from `provide`. */
  contexts?: readonly Provided[];
}>;

/**
 * Finds the element that the browser sends the events to when the user makes the same
 * change. In HTML, one choice can change several elements.
 *
 * @returns Nothing for a radio button that lost the choice. The browser never tells it.
 */
function findTarget(element: Element): Element | null {
  if (element instanceof HTMLOptionElement) {
    return element.closest('select');
  }

  return element instanceof HTMLInputElement &&
    element.type === 'radio' &&
    !element.checked
    ? null
    : element;
}

/** Tells the listeners of elements that they have a value that the model doesn't know. */
function dispatchInput(elements: Iterable<Element>): void {
  // A listener can change which one is chosen, so all are found before the first event.
  const targets = new Set(Array.from(elements, findTarget));

  for (const target of targets) {
    target?.dispatchEvent(new Event('input', { bubbles: true }));
    target?.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

/** The instances of one host. */
export class Root implements Mount {
  readonly scope: Scope = new Scope(this, null);
  readonly use: Use;
  readonly #host: Element;
  /** What waits for the end of the first render, or nothing after it. */
  #waiting: Array<() => void> | null = [];
  /** From the inside out. */
  #failedReads: Array<() => unknown> = [];

  constructor(host: Element, { contexts }: RenderOptions = {}) {
    this.#host = host;
    this.use = createUse(contexts);
  }

  start(block: Block, run: () => void): void {
    if (this.#waiting) {
      this.#waiting.push(() => {
        // Another `runtime` may have ended it.
        if (!block.ended) {
          run();
        }
      });
    } else {
      startLater(block, run);
    }
  }

  noteFailedRead(read: () => unknown): void {
    this.#failedReads.push(read);
  }

  repeatFailedReads(): void {
    const reads = this.#failedReads;
    this.#failedReads = [];

    for (const read of reads) {
      try {
        read();
      } catch {
        // The error is known. What was read before it counts.
      }
    }
  }

  /**
   * Starts every instance, when the nodes of the first render are in the document.
   *
   * It runs inside `untracked`, because each `runtime` and each listener reads signals.
   *
   * @param group - The nodes of the whole view.
   * @param changed - The elements that the user changed before.
   * @returns A function that ends every instance and empties the host.
   */
  run(group: Group, changed: readonly Element[] = []): () => void {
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
      batch(() => {
        untracked(() => {
          group[Symbol.dispose]();
          this.#host.replaceChildren();
          this.scope.end();
        });
      });
    };
  }
}
