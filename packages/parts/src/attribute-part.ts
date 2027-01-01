import { compareAttribute } from './mismatch.ts';
import { toAttribute, type AttributeValue } from './values.ts';

/** Writes one attribute of an element. */
export class AttributePart {
  readonly #element: Element;
  readonly #name: string;
  #value: AttributeValue;

  constructor(element: Element, name: string) {
    this.#element = element;
    this.#name = name;
  }

  /** Takes the value that the server wrote, and throws when it is another one. */
  hydrate(value: AttributeValue): void {
    compareAttribute(this.#element, this.#name, value);
    this.#value = value;
  }

  write(value: AttributeValue): void {
    if (value === this.#value) {
      return;
    }

    this.#value = value;
    const text = toAttribute(value);

    if (text === null) {
      this.#element.removeAttribute(this.#name);
    } else {
      this.#element.setAttribute(this.#name, text);
    }
  }
}
