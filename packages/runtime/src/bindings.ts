import {
  AttributePart,
  ContentPart,
  ListPart,
  PropertyPart,
  type AttributeValue,
  type Content,
  type PropertyHole,
  type TextValue,
} from '@opastinjs/parts';
import type { Fragment } from './fragment.ts';
import type { Hydration } from './hydration.ts';
import type { RowRefs } from './refs.ts';
import type { Block, EditableProperty } from './scope.ts';
import {
  computed,
  engineEffect,
  signal,
  untracked,
  type ReadonlySignal,
  subscribeTo,
} from './signals.ts';
import {
  attempt,
  noteRerun,
  writeLater,
  type WaitingWrite,
} from './updates.ts';

/**
 * A value, or a function that computes it from signals. The function runs again when
 * one of them changes. So a value that is a function itself needs a function that
 * returns it.
 */
export type Source<T> = T | (() => T);

/** What a place shows: text, nothing or a fragment. */
export type PlaceValue = TextValue | Fragment;

/** What a source is written into. Each of the parts for one attribute or property is one. */
interface Target<T> {
  /** The first step in place of {@link write}, which finds the value in the page. */
  hydrate(value: T, hydration: Hydration): unknown;
  write(value: T): void;
  /** Each later step, when it isn't the same as {@link write}. */
  update?(value: T): void;
}

/**
 * Writes a source into a target: now, and each time that the source gives a value
 * again.
 *
 * An error of the first time goes to the caller, who ends the block. A later one is
 * reported, and the target keeps what it has. The source is tried again when a signal
 * changes that the failed code depended on.
 */
function connect<T>(block: Block, source: Source<T>, target: Target<T>): void {
  // It is let go after the first step.
  let { hydration } = block;
  let isFirst = true;
  let value: T;
  const apply = () => {
    if (!isFirst) {
      if (target.update) {
        target.update(value);
      } else {
        target.write(value);
      }

      return;
    }

    isFirst = false;

    if (hydration) {
      target.hydrate(value, hydration);
      hydration = undefined;
    } else {
      target.write(value);
    }
  };

  if (typeof source !== 'function') {
    value = source;
    apply();
    return;
  }

  const run = () => {
    value = (source as () => T)();
    // A custom element may read signals when it is written to, and a fragment when it
    // is made. The effect doesn't depend on them.
    untracked(apply);
  };

  block.onEnd(
    engineEffect(() => {
      if (isFirst) {
        try {
          run();
        } catch (error) {
          block.mount.noteFailedRead(source as () => T);
          throw error;
        }
      } else {
        noteRerun();

        if (!attempt(block, run)) {
          block.mount.repeatFailedReads();
        }
      }
    }),
  );
}

/** Connects the next hole, an attribute. */
export function attribute(
  block: Block,
  name: string,
  source: Source<AttributeValue>,
): void {
  connect(block, source, new AttributePart(block.nodes.element(), name));
}

/** A property that the user can change. Its later values wait for the end of the update. */
class EditableTarget<T> implements Target<T>, EditableProperty, WaitingWrite {
  readonly owner: Block;
  readonly element: Element;
  readonly #name: string;
  readonly #part: PropertyPart;
  /** The model's value. */
  #last: T | undefined;

  constructor(block: Block, element: Element, hole: PropertyHole) {
    this.owner = block;
    this.element = element;
    this.#name = hole.name;
    this.#part = new PropertyPart(element, hole);
  }

  isChanged(): boolean {
    return (
      (this.element as Element & Record<string, unknown>)[this.#name] !==
      this.#last
    );
  }

  hydrate(value: T, hydration: Hydration): void {
    this.#last = value;

    if (this.#part.hydrate(value, hydration)) {
      hydration.addChanged(this.element, this.owner);
    }
  }

  write(value: T): void {
    this.#last = value;
    this.#part.write(value);
  }

  update(value: T): void {
    this.#last = value;
    writeLater(this);
  }

  writeLast(): void {
    this.#part.write(this.#last);
  }
}

/**
 * Connects the next hole, a property.
 *
 * An update of one that the user can change is written at the end, when the other
 * attributes and properties of its element have their new values. In the first
 * render, the order of the holes decides. So its hole comes after the ones that it
 * depends on, as `value` of a range does after `min`, `max` and `step`.
 */
export function property<T>(
  block: Block,
  hole: PropertyHole,
  source: Source<T>,
): void {
  const element = block.nodes.element();

  if (hole.editable) {
    const target = new EditableTarget<T>(block, element, hole);
    block.addEditable(target);
    connect(block, source, target);
  } else {
    connect(block, source, new PropertyPart(element, hole));
  }
}

/** A place that keeps what it shows while it gets the same fragment. */
class ContentTarget implements Target<PlaceValue> {
  readonly #block: Block;
  readonly #part: ContentPart;
  #shown: PlaceValue;

  constructor(block: Block) {
    this.#block = block;
    this.#part = new ContentPart(block.nodes.place());
  }

  hydrate(value: PlaceValue, hydration: Hydration): void {
    this.#part.hydrate(this.#toContent(value), hydration);
    this.#shown = value;
  }

  write(value: PlaceValue): void {
    if (value !== this.#shown) {
      this.#part.write(this.#toContent(value));
      // Only now, because a fragment that throws leaves the place as it was.
      this.#shown = value;
    }
  }

  #toContent(value: PlaceValue): Content {
    return typeof value === 'object' && value
      ? (cursor) => value.create(this.#block, cursor as Hydration | undefined)
      : value;
  }
}

/** Connects the next hole, the content of an element or a place among other nodes. */
export function content(block: Block, source: Source<PlaceValue>): void {
  connect(block, source, new ContentTarget(block));
}

/**
 * Connects the next hole, a place that shows a fragment made anew for each key.
 *
 * @param key - Computes the key.
 */
export function keyed(
  block: Block,
  key: () => unknown,
  { create }: Fragment,
): void {
  const current = computed(key);

  content(block, () => {
    // The computed signal tells only of another key.
    subscribeTo(current);
    return { create };
  });
}

/**
 * Connects the next hole, a place or content that is a list.
 *
 * @param getKey - Two items never have the same key.
 * @param createRow - Gets the item as a signal, which changes while the key stays.
 * @param refs - The refs inside the rows.
 */
export function list<T>(
  block: Block,
  source: Source<readonly T[]>,
  getKey: (item: T) => unknown,
  createRow: (item: ReadonlySignal<T>) => Fragment,
  refs: ReadonlyArray<RowRefs<unknown, Element>> = [],
): void {
  const part = new ListPart<T>(block.nodes.place(), getKey, (first, cursor) => {
    const item = signal(first);
    return createRow(item).create(block, cursor as Hydration | undefined, item);
  });
  const orderRefs = (items: readonly T[]) => {
    for (const ref of refs) {
      ref.order(block, items.map(getKey));
    }
  };

  connect(block, source, {
    hydrate(items, hydration) {
      part.hydrate(items, hydration);
      orderRefs(items);
    },
    write(items) {
      part.write(items);
      orderRefs(items);
    },
  });
}
