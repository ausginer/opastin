import { create } from '@opastinjs/parts';
import type { Component } from './component.ts';
import { instance, type BrowserComponent } from './instance.ts';
import { Root, type RenderOptions } from './root.ts';
import { untracked } from './signals.ts';

/**
 * Renders a component into a host, and replaces what the host holds.
 *
 * An error in `init` or in a view leaves the call, and the host stays as it was.
 *
 * Called inside a batch or an effect, the writes of every `runtime` reach the document
 * only when that ends.
 *
 * The caller guarantees that:
 *
 * - the host is in the document;
 * - the custom elements of the views are defined before the call;
 * - the props are values that JSON keeps, so there is no function among them.
 *
 * @param props - They don't change later. What changes is in the model or in a
 *   context.
 * @returns A function that ends every instance and empties the host. Call it once.
 */
export function mount<P extends object>(
  component: Component<P>,
  props: P,
  host: Element,
  options?: RenderOptions,
): () => void {
  return untracked(() => {
    const root = new Root(host, options);

    try {
      const group = create(
        instance(
          component as unknown as BrowserComponent,
          props as Record<string, unknown>,
        ).create(root.scope).template,
      );
      host.replaceChildren();
      group.insert(host);
      return root.run(group);
    } catch (error) {
      root.scope.end();
      throw error;
    }
  });
}
