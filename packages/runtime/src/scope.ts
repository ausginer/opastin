import type { Row, TemplateNodes } from '@opastinjs/parts';
import type { Use } from './context.ts';
import type { Hydration } from './hydration.ts';
import type { Signal } from './signals.ts';
import { runReported } from './updates.ts';

/** A property that the user can change, with the model's value for it. */
export interface EditableProperty {
  readonly element: Element;
  /** Whether the element has another value than the model. */
  isChanged(): boolean;
}

/** What one mount gives to everything in it. */
export interface Mount {
  readonly use: Use;
  /** Starts the `runtime` of an instance when its nodes are in the document. */
  start(block: Block, run: () => void): void;
  /**
   * Notes what the code read that failed while something new was made. Each step that
   * the error passes on its way out to the place adds its own.
   */
  noteFailedRead(read: () => unknown): void;
  /**
   * Reads all that was noted again, so that the running effect depends on it. The
   * effects that had read it have ended with what was made.
   */
  repeatFailedReads(): void;
}

/**
 * Owns what ends together. What is made while a scope is open is added to it, also
 * the scopes inside, and ends with it.
 */
export class Scope {
  readonly mount: Mount;
  readonly outer: Scope | null;
  // A row of a long list often has nothing inside, so both are made when they are used.
  #inner: Set<Scope> | undefined;
  #stops: Array<() => void> | undefined;
  #ended = false;

  constructor(mount: Mount, outer: Scope | null) {
    this.mount = mount;
    this.outer = outer;

    if (outer) {
      outer.#add(this);
    }
  }

  get ended(): boolean {
    return this.#ended;
  }

  #add(scope: Scope): void {
    (this.#inner ??= new Set()).add(scope);
  }

  /** Runs a function when the scope ends, or now when it has ended. */
  onEnd(stop: () => void): void {
    // A `runtime` can end the whole mount while it runs.
    if (this.#ended) {
      runReported(stop);
    } else {
      (this.#stops ??= []).push(stop);
    }
  }

  /** Ends everything inside. The function of an author that runs here may end it again. */
  end(): void {
    if (this.#ended) {
      return;
    }

    this.#ended = true;

    if (this.outer) {
      this.outer.#inner?.delete(this);
    }

    const inner = this.#inner;
    // So the scopes inside needn't leave one by one.
    this.#inner = undefined;

    for (const scope of inner ?? []) {
      scope.end();
    }

    for (const stop of this.#stops ?? []) {
      runReported(stop);
    }
  }

  /** Adds each element inside that the user has changed. */
  collectChanged(elements: Set<Element>): void {
    for (const scope of this.#inner ?? []) {
      scope.collectChanged(elements);
    }
  }
}

/**
 * A piece of a view that comes and goes as a whole: a component, what a condition
 * shows, a row, or what a parent puts into a component.
 */
export class Block extends Scope implements Row<unknown> {
  readonly nodes: TemplateNodes;
  #editable: EditableProperty[] | undefined;
  readonly #item: Signal<unknown> | undefined;
  #hydration: Hydration | undefined;

  /** @param item - The item of a row. */
  constructor(
    outer: Scope,
    nodes: TemplateNodes,
    hydration?: Hydration,
    item?: Signal<unknown>,
  ) {
    super(outer.mount, outer);
    this.nodes = nodes;
    this.#hydration = hydration;
    this.#item = item;
  }

  /** The walk through the server's nodes, until every part has made its first step. */
  get hydration(): Hydration | undefined {
    return this.#hydration;
  }

  /** Lets go of the walk, which the page doesn't need any longer. */
  finishHydration(): void {
    this.#hydration = undefined;
  }

  addEditable(property: EditableProperty): void {
    (this.#editable ??= []).push(property);
  }

  override collectChanged(elements: Set<Element>): void {
    for (const property of this.#editable ?? []) {
      if (property.isChanged()) {
        elements.add(property.element);
      }
    }

    super.collectChanged(elements);
  }

  update(item: unknown): void {
    this.#item!.value = item;
  }

  dispose(): void {
    this.end();
  }
}
