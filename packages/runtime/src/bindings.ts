import {
  attribute as attributeHole,
  content as contentHole,
  element,
  list as listHole,
  property as propertyHole,
  type AttributeValue,
  type Content,
  type Hole,
  type Part,
  type Row,
  type TextValue,
  type UnwrittenProperty,
  type WrittenProperty,
} from '@opastinjs/parts';
import { connect, PLAIN, type Source, type Target } from './connect.ts';
import { EditableTarget, FieldPart } from './editable-property.ts';
import type { Fragment } from './fragment.ts';
import type { RowRefs } from './refs.ts';
import type { Block } from './scope.ts';
import {
  computed,
  signal,
  type ReadonlySignal,
  subscribeTo,
} from './signals.ts';

/** What a place shows: text, nothing or a fragment. */
export type PlaceValue = TextValue | Fragment;

/** An attribute. */
export function attribute(
  block: Block,
  name: string,
  source: Source<AttributeValue>,
): Hole {
  return attributeHole(name, connect(block, source, PLAIN) as AttributeValue);
}

/**
 * A property.
 *
 * An update of one that the user can change is written at the end, when the other
 * attributes and properties of its element have their new values. In the first
 * render, the order of the holes decides. So its hole comes after the ones that it
 * depends on, as `value` of a range does after `min`, `max` and `step`.
 */
export function property(
  block: Block,
  name: string,
  source: Source<unknown>,
  options: UnwrittenProperty | WrittenProperty = {},
): Hole {
  return options.editable
    ? propertyHole(
        name,
        connect(block, source, new EditableTarget(block)),
        options as UnwrittenProperty,
        FieldPart,
      )
    : propertyHole(
        name,
        connect(block, source, PLAIN) as unknown,
        options as UnwrittenProperty,
      );
}

/** The element itself. The function gets it when it is there. */
export function ref(block: Block, take: (target: any) => void): Hole {
  block.addHole(take);
  return element();
}

/** A place that keeps what it shows while it gets the same fragment. */
class ContentTarget implements Target<PlaceValue, Content> {
  readonly #block: Block;
  #shown: PlaceValue;
  /** What the fragment has made. */
  #inner: Block | null = null;

  constructor(block: Block) {
    this.#block = block;
  }

  start(value: PlaceValue): Content {
    this.#shown = value;
    this.#inner = this.#create(value);
    return this.#inner ? this.#inner.template : (value as TextValue);
  }

  write(part: Part<Content>, value: PlaceValue): void {
    if (value === this.#shown) {
      return;
    }

    const previous = this.#inner;
    const next = this.#create(value);

    try {
      part.write(next ? next.template : (value as TextValue));
    } catch (error) {
      next?.fail();
      throw error;
    }

    // Only now, because new nodes that throw leave the place as it was.
    this.#shown = value;
    this.#inner = next;
    // Its nodes have left the document.
    previous?.end();
  }

  #create(value: PlaceValue): Block | null {
    return typeof value === 'object' && value
      ? value.create(this.#block)
      : null;
  }
}

/** The content of an element, or a place among other nodes. */
export function content(block: Block, source: Source<PlaceValue>): Hole {
  return contentHole(connect(block, source, new ContentTarget(block)));
}

/**
 * A place that shows a fragment made anew for each key.
 *
 * @param key - Computes the key.
 */
export function keyed(
  block: Block,
  key: () => unknown,
  { create }: Fragment,
): Hole {
  const current = computed(key);

  return content(block, () => {
    // The computed signal tells only of another key.
    subscribeTo(current);
    return { create };
  });
}

/**
 * The rows of a list. A row that stays keeps its template, so the list doesn't compare
 * its values: the effects in the row write them.
 */
class ListTarget<T> implements Target<readonly T[], readonly Row[]> {
  readonly #block: Block;
  readonly #getKey: (item: T) => unknown;
  readonly #createRow: (item: ReadonlySignal<T>) => Fragment;
  readonly #refs: ReadonlyArray<RowRefs<unknown, Element>>;
  #rows: ReadonlyMap<unknown, Block> = new Map();

  constructor(
    block: Block,
    getKey: (item: T) => unknown,
    createRow: (item: ReadonlySignal<T>) => Fragment,
    refs: ReadonlyArray<RowRefs<unknown, Element>>,
  ) {
    this.#block = block;
    this.#getKey = getKey;
    this.#createRow = createRow;
    this.#refs = refs;
  }

  start(items: readonly T[]): readonly Row[] {
    const rows = this.#update(items);
    this.#keep(rows);
    return Array.from(rows.values(), ({ template }) => template);
  }

  write(part: Part<readonly Row[]>, items: readonly T[]): void {
    const before = this.#rows;
    const rows = this.#update(items);

    try {
      part.write(Array.from(rows.values(), ({ template }) => template));
    } catch (error) {
      for (const [key, row] of rows) {
        if (!before.has(key)) {
          row.fail();
        }
      }

      throw error;
    }

    this.#keep(rows);

    // Their nodes have left the document.
    for (const [key, row] of before) {
      if (!rows.has(key)) {
        row.end();
      }
    }
  }

  /** Gives the rows that stay their items, and makes the new ones. */
  #update(items: readonly T[]): ReadonlyMap<unknown, Block> {
    const rows = new Map<unknown, Block>();

    try {
      for (const item of items) {
        const key = this.#getKey(item);
        let row = this.#rows.get(key);

        if (row) {
          row.update(item);
        } else {
          const current = signal(item);
          row = this.#createRow(current).create(this.#block, {
            key,
            item: current,
          });
        }

        rows.set(key, row);
      }
    } catch (error) {
      // The failed row has noted what it read.
      for (const [key, row] of rows) {
        if (!this.#rows.has(key)) {
          row.end();
        }
      }

      throw error;
    }

    return rows;
  }

  #keep(rows: ReadonlyMap<unknown, Block>): void {
    this.#rows = rows;

    for (const refs of this.#refs) {
      refs.order(this.#block, [...rows.keys()]);
    }
  }
}

/**
 * A place or content that is a list.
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
): Hole {
  return listHole(
    connect(block, source, new ListTarget(block, getKey, createRow, refs)),
  );
}
