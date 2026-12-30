import { Part } from './Part.ts';
import type { CustomElement } from './utils.ts';

export class PropertyPart extends Part {
  readonly #element: Element;
  readonly #propertyName: string;

  constructor(element: Element, propertyName: string, propertyValue?: unknown) {
    super(propertyValue);
    this.#element = element;
    this.#propertyName = propertyName;
  }

  get element(): Element {
    return this.#element;
  }

  get propertyName(): string {
    return this.#propertyName;
  }

  override commit(): void {
    (this.#element as CustomElement)[this.#propertyName] = this.value;
    super.commit();
  }
}
