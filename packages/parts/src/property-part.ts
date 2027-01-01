import { compareAttribute } from './mismatch.ts';
import type { ServerCursor } from './server-cursor.ts';
import type { PropertyHole } from './template.ts';
import { toText, type AttributeValue, type TextValue } from './values.ts';

/** Writes one property of an element. */
export class PropertyPart {
  readonly #element: Element & Record<string, unknown>;
  readonly #hole: PropertyHole;
  #value: unknown;

  constructor(element: Element, hole: PropertyHole) {
    this.#element = element as Element & Record<string, unknown>;
    this.#hole = hole;
  }

  /**
   * Takes what the server wrote, and writes nothing. A property that the server
   * left out is set when the cursor finishes. For a property that the user can't
   * change, another attribute or text of the server is a `Mismatch`.
   *
   * @returns Whether a property that the user can change has another value. That
   *   is the user's value, or an old one of the server, and it stays.
   */
  hydrate(value: unknown, cursor: ServerCursor): boolean {
    const { editable, name, server } = this.#hole;

    if (server === 'nothing') {
      cursor.defer(this.#element, () => {
        this.write(value);
      });
      return false;
    }

    this.#value = value;

    if (editable) {
      // The attribute or the text doesn't tell who changed the property, because
      // some elements write the user's change into the attribute.
      if (server === 'text') {
        cursor.skip();
      }

      return this.#element[name] !== value;
    }

    if (server === 'text') {
      const text = toText(value as TextValue);

      // A text that is left where none should be is found at the element's end.
      if (text) {
        cursor.text(text);
      }
    } else {
      compareAttribute(
        this.#element,
        server.attribute,
        value as AttributeValue,
      );
    }

    return false;
  }

  /**
   * Writes a value that the property doesn't have yet. For a property that the
   * user can change, that is read from the element.
   *
   * A property that depends on others of its element is written after them, as
   * `value` of a range is after `min`, `max` and `step`.
   */
  write(value: unknown): void {
    const current = this.#hole.editable
      ? this.#element[this.#hole.name]
      : this.#value;

    if (value !== current) {
      this.#value = value;
      this.#element[this.#hole.name] = value;
    }
  }
}
