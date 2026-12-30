import type { Committable, HasValue } from './utils.ts';

export abstract class Part<T = unknown> implements HasValue<T>, Committable {
  #value: T;
  #dirty = false;

  protected constructor(defaultValue: T) {
    this.#value = defaultValue;
  }

  get isCommitted(): boolean {
    return !this.#dirty;
  }

  get value(): T {
    return this.#value;
  }

  set value(value: T) {
    this.#value = value;
    this.#dirty = true;
  }

  commit(): void {
    this.#dirty = false;
  }
}
