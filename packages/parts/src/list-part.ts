import type { NodeRange, Place } from './place.ts';
import type { ServerCursor } from './server-cursor.ts';
import type { Group } from './template-nodes.ts';

/** One row of a list. Its template has one root element. */
export interface Row<T> extends Group {
  /** Takes the item that has the row's key now. */
  update(item: T): void;
}

/**
 * Makes a row: from the server's nodes when there is a cursor, and fresh
 * otherwise.
 */
export type RowFactory<T> = (item: T, cursor?: ServerCursor) => Row<T>;

type OrderedRow = Readonly<{
  root: Element;
  /** The row's index before the write. */
  index: number;
  /** The row before this one in the sequence that ends here. */
  previous: OrderedRow | undefined;
}>;

/**
 * The longest sequence of rows whose order is the same before and after a write.
 * Only the other rows have to move.
 */
function findStaying(
  before: readonly Element[],
  after: readonly Element[],
): Element[] {
  const indexes = new Map(before.map((root, index) => [root, index]));
  // At each length, the sequence that ends with the lowest index.
  const ends: OrderedRow[] = [];

  for (const root of after) {
    const index = indexes.get(root);

    if (index !== undefined) {
      let low = 0;
      let high = ends.length;

      while (low < high) {
        const middle = Math.floor((low + high) / 2);

        if (ends[middle]!.index < index) {
          low = middle + 1;
        } else {
          high = middle;
        }
      }

      ends[low] = { root, index, previous: ends[low - 1] };
    }
  }

  const staying: Element[] = [];

  for (let row = ends.at(-1); row; row = row.previous) {
    staying.push(row.root);
  }

  return staying.reverse();
}

/**
 * Inserts new rows and moves the rows whose order has changed.
 *
 * @param before - The rows in the document, without the removed ones.
 * @param end - The node after the list.
 */
function arrange(
  parent: Node,
  before: readonly Element[],
  after: readonly Element[],
  end: Node | null,
): void {
  let start = 0;
  let beforeEnd = before.length;
  let afterEnd = after.length;

  while (start < beforeEnd && before[start] === after[start]) {
    start += 1;
  }

  while (beforeEnd > start && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd -= 1;
    afterEnd -= 1;
  }

  const changed = after.slice(start, afterEnd);
  const staying =
    beforeEnd > start
      ? findStaying(before.slice(start, beforeEnd), changed)
      : [];
  const last = after[afterEnd] ?? end;
  let index = 0;

  for (const root of changed) {
    if (root === staying[index]) {
      index += 1;
    } else {
      parent.insertBefore(root, staying[index] ?? last);
    }
  }
}

/**
 * Writes a list of rows into a place. A row whose key stays keeps its element, and
 * the fewest possible rows move.
 *
 * Two rows never have the same key.
 */
export class ListPart<T> {
  readonly #place: Place;
  readonly #getKey: (item: T) => unknown;
  readonly #create: RowFactory<T>;
  #rows: ReadonlyMap<unknown, Row<T>> = new Map();
  #roots: readonly Element[] = [];
  /** The place reads the rows that the list has at that moment. */
  readonly #range: NodeRange;

  constructor(
    place: Place,
    getKey: (item: T) => unknown,
    create: RowFactory<T>,
  ) {
    this.#place = place;
    this.#getKey = getKey;
    this.#create = create;
    const getRoots = () => this.#roots;
    this.#range = {
      get first() {
        return getRoots()[0]!;
      },
      get last() {
        return getRoots().at(-1)!;
      },
    };
  }

  /** Takes the server's nodes. The function for a row gets the cursor. */
  hydrate(items: readonly T[], cursor: ServerCursor): void {
    const rows = new Map<unknown, Row<T>>();

    for (const item of items) {
      rows.set(
        this.#getKey(item),
        cursor.group((server) => this.#create(item, server)),
      );
    }

    this.#rows = rows;
    this.#roots = Array.from(
      rows.values(),
      ({ nodes }) => nodes.root as Element,
    );
    this.#place.adopt(items.length > 0 ? this.#range : cursor.empty());
  }

  write(items: readonly T[]): void {
    const rows = new Map<unknown, Row<T>>();
    const roots: Element[] = [];
    let kept = 0;

    for (const item of items) {
      const key = this.#getKey(item);
      let row = this.#rows.get(key);

      if (row) {
        row.update(item);
        kept += 1;
      } else {
        row = this.#create(item);
      }

      rows.set(key, row);
      roots.push(row.nodes.root as Element);
    }

    const removed: Array<Row<T>> = [];

    if (kept === 0) {
      removed.push(...this.#rows.values());

      if (roots.length > 0) {
        const fragment = document.createDocumentFragment();

        for (const root of roots) {
          fragment.append(root);
        }

        this.#place.replace(this.#range, fragment);
      } else if (removed.length > 0) {
        this.#place.clear();
      }
    } else {
      const { first, last } = this.#range;
      const parent = first.parentNode!;
      const end = last.nextSibling;
      let before = this.#roots;

      if (kept < before.length) {
        const staying: Element[] = [];

        for (const [key, row] of this.#rows) {
          const root = row.nodes.root as Element;

          if (rows.has(key)) {
            staying.push(root);
          } else {
            root.remove();
            removed.push(row);
          }
        }

        before = staying;
      }

      arrange(parent, before, roots, end);
    }

    this.#rows = rows;
    this.#roots = roots;

    for (const row of removed) {
      row.dispose();
    }
  }

  /** Tells every row, when the place itself goes away. */
  dispose(): void {
    for (const row of this.#rows.values()) {
      row.dispose();
    }
  }
}
