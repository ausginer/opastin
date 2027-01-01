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

type KeyedRow<T> = Readonly<{
  key: unknown;
  row: Row<T>;
  root: Element;
}> & {
  /** The position before the current write, or -1 when the root isn't in place. */
  index: number;
};

function addRow<T>(
  rowsByKey: Map<unknown, KeyedRow<T>>,
  key: unknown,
  row: Row<T>,
): KeyedRow<T> {
  const keyed = { key, row, root: row.nodes.root as Element, index: -1 };
  rowsByKey.set(key, keyed);
  return keyed;
}

/**
 * Finds the longest sequence of rows whose order is the same before and after the
 * write, and gives every other row the index of a new one. So the fewest possible
 * rows move, and a row that stays keeps the focus.
 */
function releaseMovedRows(rows: ReadonlyArray<KeyedRow<unknown>>): void {
  // For each length, the position of the row with the lowest index that ends a
  // sequence of that length.
  const ends: number[] = [];
  const previous: number[] = [];

  for (let position = 0; position < rows.length; position++) {
    // Read once for the search below.
    const { index } = rows[position]!;

    if (index >= 0) {
      const last = ends.at(-1);
      let high = ends.length;
      // Most rows come after the one before them, and need no search.
      let low = last !== undefined && rows[last]!.index < index ? high : 0;

      while (low < high) {
        const middle = Math.floor((low + high) / 2);

        if (rows[ends[middle]!]!.index < index) {
          low = middle + 1;
        } else {
          high = middle;
        }
      }

      previous[position] = ends[low - 1] ?? -1;
      ends[low] = position;
    }
  }

  let staying = ends.at(-1);

  for (let position = rows.length - 1; position >= 0; position--) {
    if (position === staying) {
      staying = previous[position];
    } else {
      rows[position]!.index = -1;
    }
  }
}

/**
 * Inserts each row that isn't in place before the next one that is.
 *
 * @param end - The node after the list.
 */
function insertRows(
  parent: Node,
  rows: ReadonlyArray<KeyedRow<unknown>>,
  end: Node | null,
): void {
  let next = 0;

  for (let position = 0; position < rows.length; position++) {
    if (rows[position]!.index < 0) {
      while (next < rows.length && (next < position || rows[next]!.index < 0)) {
        next += 1;
      }

      parent.insertBefore(rows[position]!.root, rows[next]?.root ?? end);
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
  #rows: ReadonlyArray<KeyedRow<T>> = [];
  #rowsByKey: ReadonlyMap<unknown, KeyedRow<T>> = new Map();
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
    const getRows = () => this.#rows;
    this.#range = {
      get first() {
        return getRows()[0]!.root;
      },
      get last() {
        return getRows().at(-1)!.root;
      },
    };
  }

  /** Takes the server's nodes. The function for a row gets the cursor. */
  hydrate(items: readonly T[], cursor: ServerCursor): void {
    const rowsByKey = new Map<unknown, KeyedRow<T>>();

    this.#keep(
      items.map((item) => {
        const row = cursor.group((server) => this.#create(item, server));
        return addRow(rowsByKey, this.#getKey(item), row);
      }),
      rowsByKey,
    );
    this.#place.adopt(items.length > 0 ? this.#range : cursor.empty());
  }

  write(items: readonly T[]): void {
    const before = this.#rows;
    const rowsByKey = new Map<unknown, KeyedRow<T>>();
    let removed: ReadonlyArray<KeyedRow<T>> = [];
    let kept = 0;
    let lastIndex = -1;
    let isOrdered = true;
    const rows: Array<KeyedRow<T>> = [];

    for (const item of items) {
      const key = this.#getKey(item);
      const current = this.#rowsByKey.get(key);

      if (current) {
        current.row.update(item);
        rowsByKey.set(key, current);
        rows.push(current);
        kept += 1;
        isOrdered &&= current.index > lastIndex;
        lastIndex = current.index;
      } else {
        rows.push(addRow(rowsByKey, key, this.#create(item)));
      }
    }

    if (kept > 0) {
      const { first, last } = this.#range;
      const parent = first.parentNode!;
      // Read before the last row may go.
      const end = last.nextSibling;

      if (kept < before.length) {
        removed = before.filter(({ key }) => !rowsByKey.has(key));

        for (const { root } of removed) {
          root.remove();
        }
      }

      if (!isOrdered) {
        releaseMovedRows(rows);
      }

      insertRows(parent, rows, end);
    } else {
      removed = before;

      if (rows.length > 0) {
        this.#place.replace(this.#range, (parent, before) => {
          insertRows(parent, rows, before);
        });
      } else if (before.length > 0) {
        this.#place.clear();
      }
    }

    this.#keep(rows, rowsByKey);

    for (const { row } of removed) {
      row.dispose();
    }
  }

  /** Tells every row, when the place itself goes away. */
  dispose(): void {
    for (const { row } of this.#rows) {
      row.dispose();
    }
  }

  #keep(
    rows: ReadonlyArray<KeyedRow<T>>,
    rowsByKey: ReadonlyMap<unknown, KeyedRow<T>>,
  ): void {
    this.#rows = rows;
    this.#rowsByKey = rowsByKey;

    for (let index = 0; index < rows.length; index++) {
      rows[index]!.index = index;
    }
  }
}
