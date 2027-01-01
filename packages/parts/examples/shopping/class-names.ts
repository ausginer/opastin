import type { Part, PartHole } from '@opastinjs/parts';

/** Writes a list of class names, and leaves the classes of others alone. */
export class ClassNames implements Part<readonly string[]> {
  /** What the server writes. */
  static toAttribute(names: readonly string[]): string {
    return names.join(' ');
  }

  readonly #element: Element;
  #names: readonly string[];

  /** @param names - What the element has already, when the server wrote it. */
  constructor(target: Element, _hole: PartHole, names: readonly string[] = []) {
    this.#element = target;
    this.#names = names;
  }

  write(names: readonly string[]): void {
    this.#element.classList.remove(...this.#names);
    this.#element.classList.add(...names);
    this.#names = names;
  }
}
