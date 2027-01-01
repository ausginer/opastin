import type { Block } from './scope.ts';
import {
  computed,
  signal,
  type ReadonlySignal,
  subscribeTo,
} from './signals.ts';

/** The element of the next hole, which is always there. */
export function elementRef(block: Block): Element {
  return block.nodes.element();
}

/** The root element of a block that has exactly one. */
export function rootElement(block: Block): Element {
  return block.nodes.first as Element;
}

/** The ref of an element inside a condition. */
export class OptionalRef<E extends Element> {
  // For a moment, the element that comes and the one that goes are both there.
  readonly #elements = new Set<E>();
  readonly #current = signal<E | null>(null);

  /** The element, or `null` while there is none. */
  get signal(): ReadonlySignal<E | null> {
    return this.#current;
  }

  /** Has the element until its block ends. */
  add(block: Block, element: E): void {
    this.#elements.add(element);
    this.#current.value = element;
    block.onEnd(() => {
      this.#elements.delete(element);
      this.#current.value = [...this.#elements].at(-1) ?? null;
    });
  }
}

/** The ref of an element inside the rows of one list. */
export class RowRefs<K, E extends Element> {
  // While one list replaces another, both are there, and the later one counts.
  readonly #entries = new Set<readonly [key: K, element: E]>();
  readonly #orders = new Map<Block, readonly K[]>();
  /** Changes with the elements and with their order. */
  readonly #version = signal(0);
  readonly #current = computed<ReadonlyMap<K, E>>(() => {
    subscribeTo(this.#version);
    const elements = new Map(this.#entries);

    return new Map(
      [...this.#orders.values()]
        .at(-1)
        ?.filter((key) => elements.has(key))
        .map((key) => [key, elements.get(key)!]),
    );
  });

  /** The elements by key, in the order of the rows. Each change makes a new `Map`. */
  get signal(): ReadonlySignal<ReadonlyMap<K, E>> {
    return this.#current;
  }

  /** Has the element until its block ends. */
  add(block: Block, key: K, element: E): void {
    const entry = [key, element] as const;
    this.#entries.add(entry);
    this.#change();
    block.onEnd(() => {
      this.#entries.delete(entry);
      this.#change();
    });
  }

  /**
   * Takes the keys of all rows, in their order.
   *
   * @param block - The block that the list is in.
   */
  order(block: Block, keys: readonly K[]): void {
    const last = this.#orders.get(block);

    if (!last) {
      block.onEnd(() => {
        this.#orders.delete(block);
        this.#change();
      });
    }

    if (
      last?.length !== keys.length ||
      keys.some((key, index) => key !== last[index])
    ) {
      this.#orders.set(block, keys);
      this.#change();
    }
  }

  #change(): void {
    this.#version.value += 1;
  }
}
