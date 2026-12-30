import type { Committable, HasValue } from './utils.ts';

let setDirty: (group: PartGroup) => void;
let setGroup: (fragment: PartFragment, group: PartGroup) => void;

export class PartFragment<T = unknown> implements HasValue<T> {
  static {
    setGroup = (fragment: PartFragment, group: PartGroup): void => {
      fragment.#group = group;
    };
  }

  #group?: PartGroup<T>;
  #value: T;

  constructor(defaultValue: T) {
    this.#value = defaultValue;
  }

  get group(): PartGroup<T> | undefined {
    return this.#group;
  }

  get value(): T {
    return this.#value;
  }

  set value(value: T) {
    this.#value = value;

    if (this.#group) {
      setDirty(this.#group);
    }
  }
}

export abstract class PartGroup<T = unknown> implements Committable {
  static {
    setDirty = (group: PartGroup): void => {
      group.#dirty = true;
    };
  }

  readonly #fragments: ReadonlyArray<PartFragment<T>>;
  #dirty = false;

  protected constructor(fragments: ReadonlyArray<PartFragment<T>>) {
    this.#fragments = fragments;
    fragments.forEach((fragment) => setGroup(fragment, this));
  }

  get fragments(): readonly PartFragment[] {
    return this.#fragments;
  }

  get isCommitted(): boolean {
    return !this.#dirty;
  }

  commit(): void {
    this.#dirty = false;
  }
}
