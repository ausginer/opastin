import { signal, type Signal } from '@preact/signals-core';
import type { Part } from './parts.js';
import { walkTree } from './utils.js';

export default class Disconnector {
  readonly #signal: Signal<readonly MutationRecord[]> = signal([]);

  subscribe(part: Part, callback: () => void): void {
    this.#signal.subscribe((records: readonly MutationRecord[]) => {
      for (const record of records) {
        if (
          record.removedNodes
            .values()
            .flatMap((n) => walkTree(n, NodeFilter.SHOW_ELEMENT))
            .some((n) => n === part.host)
        ) {
          callback();
        }
      }
    });
  }

  observe(element: ParentNode): void {
    const observer = new MutationObserver((records) => {
      this.#signal.value = records;
    });

    observer.observe(element, {
      childList: true,
      subtree: true,
    });
  }
}
