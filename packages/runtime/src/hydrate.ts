import {
  create,
  hydrate as hydrateTemplate,
  Mismatch,
  type Group,
} from '@opastinjs/parts';
import type { Component } from './component.ts';
import { instance, type BrowserComponent } from './instance.ts';
import { Root, type RenderOptions } from './root.ts';
import { untracked } from './signals.ts';

/**
 * Attaches a component to the HTML that `renderToString` gave for the same props and
 * contexts. Matching HTML keeps every element.
 *
 * Where the HTML doesn't match, an attribute, a property that the user can't change or the
 * whole text of an element is corrected. For another difference, the smallest piece of a
 * view around it that has one root element and an element in the HTML gets new elements.
 * When there is none, the whole host does. The instances stay, and each difference goes to
 * `reportError`.
 *
 * What the user changed in a field before the call stays, unless something in the same row
 * of a list differs. When every `runtime` has
 * run, the field gets one `input` and one `change` event. For a choice among options, the
 * `select` gets them, and among radio buttons the one that is checked.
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
    /** The elements that the user changed before. */
    const changed: Element[] = [];

    try {
      const { template } = instance(
        component as unknown as BrowserComponent,
        props as Record<string, unknown>,
      ).create(root.scope);
      let group: Group;

      try {
        group = hydrateTemplate(host, template, (difference) => {
          if ('reason' in difference) {
            reportError(difference.reason);
          } else if (difference.kind === 'kept') {
            changed.push(difference.element);
          }
        });
      } catch (error) {
        if (!(error instanceof Mismatch)) {
          throw error;
        }

        group = create(template);
        host.replaceChildren();
        group.insert(host);
        reportError(error);
      }

      return root.run(group, changed);
    } catch (error) {
      root.scope.end();
      throw error;
    }
  });
}
