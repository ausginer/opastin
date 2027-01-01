import { toAttribute, type AttributeValue } from '../../../../../packages/parts/src/values.ts';

/** Writes one attribute of an element. */
export class AttributePart {
  readonly #element: Element;
  readonly #name: string;
  #value: AttributeValue;

  constructor(element: Element, hole: any, value?: any) {
 this.#value=value;
    this.#element = element;
    this.#name = hole.name;
  }

  /** Takes the value that the server wrote, and throws when it is another one. */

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
