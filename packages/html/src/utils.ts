import { Signal } from '@preact/signals-core';
export type CustomElement = HTMLElement & Record<string, unknown>;

export type Values = Readonly<Record<string, unknown>>;

export type Observer = (record: MutationRecord) => void;

export type Unsubscribe = () => void;

export function* walkTree(node: Node, whatToShow?: number): Generator<Node> {
  const walker = document.createTreeWalker(node, whatToShow);
  do {
    yield walker.currentNode;
  } while (walker.nextNode());
}

export function observe(
  element: ParentNode,
  callbacks: readonly Observer[],
): void {
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const callback of callbacks) {
        callback(record);
      }
    }
  });

  observer.observe(element, {
    childList: true,
    subtree: true,
  });
}

export function isSignal(value: unknown): value is Signal<unknown> {
  return value instanceof Signal;
}
