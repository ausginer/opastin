import type { Part, PartHole } from './template.ts';

/** Writes one property of an element. */
export class PropertyPart implements Part<unknown> {
  /** Nothing after the end. */
  #element: (Element & Record<string, unknown>) | null;
  readonly #name: string;
  readonly #editable: boolean | undefined;
  #value: unknown;

  constructor(element: Element, { name, editable }: PartHole, value?: unknown) {
    this.#element = element as Element & Record<string, unknown>;
    this.#name = name;
    this.#editable = editable;
    this.#value = value;
  }

  /**
   * Writes a value that the property doesn't have yet. For a property that the
   * user can change, that is read from the element.
   */
  write(value: unknown): void {
    const element = this.#element;

    if (
      element &&
      value !== (this.#editable ? element[this.#name] : this.#value)
    ) {
      this.#value = value;
      element[this.#name] = value;

      // The setter of a custom element may have written another value, and set its own
      // field after that.
      if (this.#value !== value) {
        element[this.#name] = this.#value;
      }
    }
  }

  [Symbol.dispose](): void {
    this.#element = null;
  }
}
