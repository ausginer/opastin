import type { Part, PartHole } from './template.ts';
import { toAttribute, writeAttribute, type AttributeValue } from './values.ts';

/** Writes one attribute of an element. */
export class AttributePart implements Part<AttributeValue> {
  /** Nothing after the end. */
  #element: Element | null;
  readonly #name: string;
  #value: AttributeValue;

  constructor(element: Element, { name }: PartHole, value?: AttributeValue) {
    this.#element = element;
    this.#name = name;
    this.#value = value;
  }

  write(value: AttributeValue): void {
    if (value !== this.#value && this.#element) {
      this.#value = value;
      writeAttribute(this.#element, this.#name, toAttribute(value));
    }
  }

  [Symbol.dispose](): void {
    this.#element = null;
  }
}
