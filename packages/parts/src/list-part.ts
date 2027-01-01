import { createGroup, type TemplateGroup } from './group.ts';
import { OrderedWriter } from './ordered-writer.ts';
import { removeNodes, type NodeRange, type Place } from './place.ts';
import type { ListHole, Row } from './template.ts';

type KeyedRow = Readonly<{ group: TemplateGroup }> & {
  /** The position before the current write, or -1 when the row isn't in place. */
  index: number;
};

function isSameRow(row: KeyedRow, { key, chunks }: Row): boolean {
  const { template } = row.group;
  return template.key === key && template.chunks === chunks;
}

/**
 * Finds the rows between the ones that stay at the start and at the end, because most
 * writes change few rows. Only the rows between them are looked up by key.
 */
function findChange(
  before: readonly KeyedRow[],
  templates: readonly Row[],
): Readonly<{ start: number; endBefore: number; endAfter: number }> {
  let start = 0;
  let endBefore = before.length;
  let endAfter = templates.length;

  while (
    start < endBefore &&
    start < endAfter &&
    isSameRow(before[start]!, templates[start]!)
  ) {
    start += 1;
  }

  while (
    endBefore > start &&
    endAfter > start &&
    isSameRow(before[endBefore - 1]!, templates[endAfter - 1]!)
  ) {
    endBefore -= 1;
    endAfter -= 1;
  }

  return { start, endBefore, endAfter };
}

/**
 * Finds the longest sequence of rows whose order is the same before and after the
 * write, and gives every other row the index of a new one. So the fewest possible
 * rows move, and a row that stays keeps the focus.
 */
function releaseMovedRows(rows: readonly KeyedRow[]): void {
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
 * Inserts each row that isn't in place. At least one row is.
 *
 * @param isEnded - Whether code of a row that was inserted has ended the list.
 */
function insertRows(rows: readonly KeyedRow[], isEnded: () => boolean): void {
  const { first } = rows.find(({ index }) => index >= 0)!.group;
  const parent = first.parentNode!;
  // The rows before the first one are not in place yet.
  const outside = first.previousSibling;

  for (let position = 0; position < rows.length; position++) {
    if (isEnded()) {
      return;
    }

    const { group, index } = rows[position]!;

    if (index < 0) {
      const previous = position > 0 ? rows[position - 1]!.group.last : outside;
      group.insert(parent, previous ? previous.nextSibling : parent.firstChild);
    }
  }
}

/**
 * Writes a list of rows into a place. A row whose key stays keeps its elements, and
 * the fewest possible rows move.
 */
export class ListPart extends OrderedWriter<readonly Row[]> {
  readonly #place: Place;
  /**
   * While the list writes, the rows that stay where they are, or all new ones. So
   * {@link #range} has an end at each side that is in place, whatever code runs.
   */
  #rows: readonly KeyedRow[] = [];
  readonly #range: NodeRange;

  constructor(
    place: Place,
    _hole: ListHole,
    _value?: readonly Row[],
    groups: readonly TemplateGroup[] = [],
  ) {
    super();
    this.#place = place;
    const getRows = () => this.#rows;
    this.#range = {
      get first() {
        return getRows()[0]!.group.first;
      },
      get last() {
        return getRows().at(-1)!.group.last;
      },
    };

    if (groups.length > 0) {
      this.#keep(groups.map((group) => ({ group, index: -1 })));
      place.adopt(this.#range);
    }
  }

  [Symbol.dispose](): void {
    this.finish();
  }

  /**
   * Updates the rows that stay, makes the new ones, and removes the others. When a new
   * row throws, the place keeps its rows, and the other new ones have ended. Rows that
   * stay may have their new values already.
   */
  protected override apply(templates: readonly Row[]): void {
    const before = this.#rows;
    const { start, endBefore, endAfter } = findChange(before, templates);
    const middle = new Map<unknown, KeyedRow>();

    if (endAfter > start) {
      for (let index = start; index < endBefore; index++) {
        const row = before[index]!;
        middle.set(row.group.template.key, row);
      }
    }

    /** Which of the rows in the map stay. */
    const isKept: boolean[] = [];
    const rows: KeyedRow[] = [];
    let kept = 0;
    let lastIndex = -1;
    let isOrdered = true;

    try {
      for (let position = 0; position < templates.length; position++) {
        const template = templates[position]!;
        const isMiddle = position >= start && position < endAfter;
        let row = isMiddle
          ? middle.get(template.key)
          : before[
              position < start ? position : position - endAfter + endBefore
            ];

        if (row?.group.template.chunks === template.chunks) {
          // A caller can keep the template of a row that hasn't changed.
          if (row.group.template !== template) {
            row.group.write(template);
          }

          if (isMiddle) {
            isKept[row.index - start] = true;
          }

          kept += 1;
          isOrdered &&= row.index > lastIndex;
          lastIndex = row.index;
        } else {
          row = { group: createGroup(template), index: -1 };
        }

        rows.push(row);

        if (this.isEnded) {
          break;
        }
      }
    } catch (error) {
      // Only the list knows the rows that it has made for this write.
      for (const { group, index } of rows) {
        if (index < 0) {
          group.finish();
        }
      }

      throw error;
    }

    const removed = before
      .slice(start, endBefore)
      .filter((_, index) => !isKept[index]);

    if (!this.isEnded) {
      if (kept === 0) {
        this.#replaceAll(rows);
      } else {
        this.#replaceSome(rows, removed, isOrdered);
      }
    }

    if (this.isEnded) {
      // What ended the list didn't know every row that was in the document.
      this.#place.remove();

      for (const { group } of [...before, ...rows]) {
        removeNodes(group.first, group.last);
        group.finish();
      }

      return;
    }

    this.#keep(rows);

    for (const { group } of removed) {
      group.finish();
    }
  }

  protected override end(): void {
    for (const { group } of this.#rows) {
      group.finish();
    }
  }

  #replaceAll(rows: readonly KeyedRow[]): void {
    if (rows.length === 0) {
      if (this.#rows.length > 0) {
        this.#place.show('', false);
      }

      return;
    }

    const { first, last } = this.#place;
    const fragment = document.createDocumentFragment();

    for (const { group } of rows) {
      group.insert(fragment);
    }

    this.#rows = rows;
    this.#place.replace(first, last, fragment, this.#range);
  }

  /** Removes the rows that go, and puts the others in order around the ones that stay. */
  #replaceSome(
    rows: readonly KeyedRow[],
    removed: readonly KeyedRow[],
    isOrdered: boolean,
  ): void {
    if (removed.length > 0) {
      const gone = new Set(removed);
      this.#rows = this.#rows.filter((row) => !gone.has(row));

      for (const { group } of removed) {
        removeNodes(group.first, group.last);
      }
    }

    if (!isOrdered) {
      releaseMovedRows(rows);
      this.#rows = rows.filter(({ index }) => index >= 0);
    }

    if (this.#rows.length < rows.length) {
      try {
        insertRows(rows, () => this.isEnded);
      } catch (error) {
        // A listener for `blur` of a moved row can remove the row after it.
        if (!this.isEnded) {
          throw error;
        }
      }
    }
  }

  #keep(rows: readonly KeyedRow[]): void {
    this.#rows = rows;

    for (let index = 0; index < rows.length; index++) {
      rows[index]!.index = index;
    }
  }
}
