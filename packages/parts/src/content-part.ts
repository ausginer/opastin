import type { Place } from './place.ts';
import type { ServerCursor } from './server-cursor.ts';
import type { Group } from './template-nodes.ts';
import { toText, type TextValue } from './values.ts';

/**
 * Makes the nodes of a template for a place: from the server's nodes when there is
 * a cursor, and fresh otherwise.
 */
export type GroupFactory = (cursor?: ServerCursor) => Group;

/**
 * What a place holds: nothing, text, or a template. A place keeps its template
 * while it gets the same function, and the owner of the group updates the values
 * inside.
 */
export type Content = TextValue | GroupFactory;

/** Writes nothing, text or a template into a place. */
export class ContentPart {
  readonly #place: Place;
  #value: Content;
  #group: Group | null = null;

  constructor(place: Place) {
    this.#place = place;
  }

  /**
   * Takes the server's nodes. The function for a template gets the cursor. When
   * hydration throws, the caller disposes of every group that it made in it.
   */
  hydrate(value: Content, cursor: ServerCursor): void {
    this.#value = value;

    if (typeof value === 'function') {
      this.#group = cursor.group(value);
      this.#place.adopt(this.#group.nodes);
      return;
    }

    const text = toText(value);
    this.#place.adopt(text ? cursor.text(text) : cursor.empty());
  }

  /**
   * Writes what the place holds from now on. When the function for a template
   * throws, the place keeps its nodes, and the next write works as usual.
   */
  write(value: Content): void {
    if (value === this.#value) {
      return;
    }

    // It comes first, because it may throw. The part then keeps what it holds.
    const next = typeof value === 'function' ? value() : null;
    const group = this.#group;
    const oldText = group ? '' : toText(this.#value as TextValue);
    this.#value = value;
    this.#group = next;

    if (next) {
      this.#place.replace(next.nodes, (parent, before) => {
        parent.insertBefore(next.nodes.root!, before);
      });
    } else {
      const text = toText(value as TextValue);

      if (text) {
        this.#place.write(text, oldText !== '');
      } else if (group || oldText) {
        this.#place.clear();
      }
    }

    // The owner is told only after the nodes have gone.
    group?.dispose();
  }

  /** Tells the template that the place holds, when the place itself goes away. */
  dispose(): void {
    this.#group?.dispose();
  }
}
