import { keyed, setup, type Row, type Template } from '@opastinjs/parts';
import type { Use } from './context.ts';
import type { RowOptions } from './fragment.ts';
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

  /** The scope inside that was made first. */
  protected get firstInner(): Scope | undefined {
    return this.#inner?.values().next().value;
  }

  /** Notes what everything inside has read whose nodes aren't there. */
  protected noteFailedReads(): void {
    for (const scope of this.#inner ?? []) {
      scope.noteFailedReads();
    }
  }

  /** Adds each element inside that the user has changed. */
  collectChanged(elements: Set<Element>): void {
    for (const scope of this.#inner ?? []) {
      scope.collectChanged(elements);
    }
  }
}

/** A hole whose nodes aren't there yet. */
type WaitingHole = Readonly<{
  /** Gets the part, or the element for a ref. */
  connect: (part: unknown) => void;
  /** Reads the source of the hole again. */
  read: (() => unknown) | undefined;
}>;

/**
 * A piece of a view that comes and goes as a whole: a component, what a condition
 * shows, a row, or what a parent puts into a component.
 *
 * Its sources run first, and give the template its values. The parts come later, when a
 * place has made the nodes or hydrated them.
 */
export class Block extends Scope {
  readonly #row: RowOptions | undefined;
  #template: Row | undefined;
  /** In the order of the template. Nothing when the parts are there. */
  #holes: WaitingHole[] | null = [];
  #whenMade: Array<() => void> | undefined;
  #root: Element | null = null;
  #editable: EditableProperty[] | undefined;

  constructor(outer: Scope, row?: RowOptions) {
    super(outer.mount, outer);
    this.#row = row;
  }

  /**
   * The template with the first values. It is always the same object, so a list leaves a
   * row that stays alone.
   */
  get template(): Row {
    return this.#template!;
  }

  /** The root element, for a view that is always the same one element. */
  get root(): Element | null {
    const { firstInner } = this;
    return this.#root ?? (firstInner instanceof Block ? firstInner.root : null);
  }

  /** Makes the template. A place never takes two blocks for the same one. */
  render(render: (block: Block) => Template): void {
    this.#template = keyed(
      this.#row ? this.#row.key : this,
      setup(render(this), ({ root, parts }) => {
        const holes = this.#holes!;
        this.#holes = null;
        this.#root = root;

        for (const [index, { connect }] of holes.entries()) {
          connect(parts[index]);
        }

        for (const run of this.#whenMade ?? []) {
          run();
        }
      }),
    );
  }

  /** Adds the next hole of the template. */
  addHole(connect: (part: unknown) => void, read?: () => unknown): void {
    this.#holes!.push({ connect, read });
  }

  /** Runs a function when the nodes are there. */
  onMade(run: () => void): void {
    (this.#whenMade ??= []).push(run);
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

  /** Gives a row its item. */
  update(item: unknown): void {
    this.#row!.item.value = item;
  }

  /**
   * Ends a block whose nodes couldn't be made. What its sources read decided the values
   * that the nodes refused.
   */
  fail(): void {
    this.noteFailedReads();
    this.end();
  }

  protected override noteFailedReads(): void {
    for (const { read } of this.#holes ?? []) {
      if (read) {
        this.mount.noteFailedRead(read);
      }
    }

    super.noteFailedReads();
  }
}
