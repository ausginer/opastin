import type { Signal } from '@preact/signals-core';

export type CustomElement = HTMLElement & Record<string, unknown>;

export type Values = Readonly<Record<string, unknown>>;

export type Unsubscribe = () => void;

export const nothing: unique symbol = Symbol('nothing');

export type MaybeSignal<T> = Signal<T> | T;

export function* walkTree(
  node: Node,
  whatToShow?: number,
  filter?: NodeFilter,
): Generator<Node> {
  const walker = document.createTreeWalker(node, whatToShow, filter);
  while (walker.nextNode()) {
    yield walker.currentNode;
  }
}

export function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new TypeError(message);
  }
}
