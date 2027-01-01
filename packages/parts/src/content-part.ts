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
  #text: Text | null = null;
  #group: Group | null = null;

  constructor(place: Place) {
    this.#place = place;
  }

  /** Takes the server's nodes. The function for a template gets the cursor. */
  hydrate(value: Content, cursor: ServerCursor): void {
    this.#value = value;

    if (typeof value === 'function') {
      this.#group = cursor.group(value);
      this.#place.adopt(this.#group.nodes);
      return;
    }

    const text = toText(value);
    const nodes = text ? cursor.text(text) : cursor.empty();
    this.#place.adopt(nodes);
    this.#text = nodes instanceof Text ? nodes : null;
  }

  write(value: Content): void {
    if (value === this.#value) {
      return;
    }

    // The old group is told only after its nodes have gone.
    const group = this.#group;
    const isEmpty = !group && !toText(this.#value as TextValue);
    this.#value = value;

    if (typeof value === 'function') {
      this.#group = value();
      this.#text = null;
      this.#place.replace(this.#group.nodes, this.#group.nodes.root!);
    } else {
      const text = toText(value);
      this.#group = null;

      if (text) {
        if (this.#text) {
          this.#text.data = text;
        } else {
          this.#text = document.createTextNode(text);
          this.#place.replace(this.#text, this.#text);
        }
      } else if (!isEmpty) {
        this.#text = null;
        this.#place.clear();
      }
    }

    group?.dispose();
  }

  /** Tells the template that the place holds, when the place itself goes away. */
  dispose(): void {
    this.#group?.dispose();
  }
}
