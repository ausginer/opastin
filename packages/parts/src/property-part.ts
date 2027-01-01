import type { ServerCursor } from './server-cursor.ts';
import type { PropertyHole } from './template.ts';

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
   * left out is set when the cursor finishes.
   *
   * @returns Whether the user changed the property before hydration. The user's
   *   value stays.
   */
  hydrate(value: unknown, cursor: ServerCursor): boolean {
    if (this.#hole.server === 'nothing') {
      cursor.defer(() => {
        this.write(value);
      });
      return false;
    }

    if (this.#hole.server === 'text') {
      // The text is the property's first value. The property itself tells whether
      // it is still the same.
      cursor.skip();
    }

    this.#value = value;
    return (
      this.#hole.editable === true && this.#element[this.#hole.name] !== value
    );
  }

  /**
   * Writes a value that the property doesn't have yet. For a property that the
   * user can change, that is read from the element.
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
