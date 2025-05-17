import { signal, Signal } from '@preact/signals-core';
import { type Directive, directive } from '../directive.js';
import type { TemplateResult } from '../html.js';
import { PartType, type ChildPart } from '../parts.js';
import { assert, type Unsubscribe } from '../utils.js';

export type KeyProvider<T> = (item: T, index: number) => unknown;
export type TemplateProvider<T> = (item: T, index: number) => TemplateResult;

class Repeater<T> {
  readonly #signal = signal(true);
  readonly #map = signal(new Map<string, Signal<TemplateResult>>());
  readonly #part: ChildPart;

  constructor(part: ChildPart) {
    this.#part = part;
  }

  render(
    items: readonly T[],
    keyProvider: KeyProvider<T>,
    templateProvider: TemplateProvider<T>,
  ) {
    if (this.#map.value.size > 0) {
    } else {
      for (let i = 0; i < items.length; i++) {
        const key = keyProvider(items[i], i);
        const template = templateProvider(items[i], i);
      }
    }
  }

  subscribe(callback: Unsubscribe): void {
    this.#signal.subscribe(callback);
  }

  unsubscribe(): void {
    this.#signal.value = false;
  }
}

export function repeat<T>(
  items: readonly T[] | Signal<readonly T[]>,
  keyProvider: KeyProvider<T>,
  templateProvider: TemplateProvider<T>,
): Directive {
  return directive((part: ChildPart) => {
    assert(
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      part.type === PartType.CHILD,
      'repeat() can only be used in text expressions',
    );

    const repeater = new Repeater<T>(part);

    if (items instanceof Signal) {
      repeater.subscribe(
        items.subscribe((value) => {
          repeater.render(value, keyProvider, templateProvider);
        }),
      );
    } else {
      repeater.render(items, keyProvider, templateProvider);
    }

    return () => repeater.unsubscribe();
  });
}
