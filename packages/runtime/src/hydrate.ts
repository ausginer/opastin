import { Mismatch, type Template } from '@opastinjs/parts';
import { content } from './bindings.ts';
import type { Component } from './component.ts';
import { createBlock } from './fragment.ts';
import { Hydration } from './hydration.ts';
import { instance, type BrowserComponent } from './instance.ts';
import { Root, type RenderOptions } from './root.ts';
import type { Block } from './scope.ts';
import { untracked } from './signals.ts';

// A component can have several roots or none. So the host holds it as a place.
const HOST: Template = { chunks: ['', ''], holes: [{ kind: 'place' }] };

/**
 * Attaches a component to the HTML that `renderToString` gave for the same props and
 * contexts. Matching HTML keeps every element.
 *
 * Where the HTML doesn't match, a component is rendered again: the nearest one that
 * has one root element in its view and an element in the HTML. When there is none, the
 * whole host is. The mismatch goes to `reportError`.
 *
 * What the user changed in a field before the call stays. When every `runtime` has
 * run, the field gets one `input` and one `change` event. For a choice among options, the
 * `select` gets them, and among radio buttons the one that is checked. The events come
 * only for a field whose `value` or `checked` the view writes, or for a `select` with
 * `selected` on its options. Any other field, and a group of radio buttons without
 * `checked`, keeps what the user did, and no event tells the model.
 *
 * An error in `init` or in a view leaves the call, and the host has the elements that it
 * had before.
 *
 * Called inside a batch or an effect, the writes of every `runtime` reach the document
 * only when that ends.
 *
 * The caller guarantees that:
 *
 * - the host is in the document, and the HTML of the component fills it. There is no
 *   white space around;
 * - the custom elements of the views are defined before the call. Until then, the page
 *   is the server's HTML;
 * - the props are the ones of the server, read with `JSON.parse`. So they are values that
 *   JSON keeps.
 *
 * `view` of `ComponentDefinition` lists what the author of a view guarantees.
 *
 * @param props - They don't change later. What changes is in the model or in a
 *   context.
 * @returns A function that ends every instance and empties the host. Call it once.
 */
export function hydrate<P extends object>(
  component: Component<P>,
  props: P,
  host: Element,
  options?: RenderOptions,
): () => void {
  return untracked(() => {
    const root = new Root(host, options);
    const hydration = new Hydration(host);
    const create = (walk?: Hydration): Block =>
      createBlock(
        HOST,
        (block) => {
          content(
            block,
            instance(
              component as unknown as BrowserComponent,
              props as Record<string, unknown>,
            ),
          );
        },
        root.scope,
        walk,
      );

    try {
      let attempt: Block | undefined;

      try {
        attempt = create(hydration);
        hydration.finish();
      } catch (error) {
        attempt?.end();

        if (!(error instanceof Mismatch)) {
          throw error;
        }

        host.replaceChildren(create().nodes.root!);
        reportError(error);
      }
    } catch (error) {
      hydration.undoRepairs();
      throw error;
    }

    hydration.reportRepairs();
    return root.run(hydration.changed);
  });
}
