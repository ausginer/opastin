/**
 * The server's HTML isn't what the template and its values give.
 *
 * `hydrate` throws it when it can't make a part of the page again, and has changed no
 * element then. In a {@link Difference}, it tells what was there.
 */
export class Mismatch extends Error {
  constructor(expected: string, found: string) {
    super(`Expected ${expected}, found ${found}`);
  }
}

/** Where the server's HTML differed, and what `hydrate` did. */
export type Difference =
  | Readonly<{
      /**
       * - `corrected`: an attribute, a property or the whole text of `element` has the
       *   value of the template now.
       * - `remade`: `element` is the new root of a template that was made again.
       */
      kind: 'corrected' | 'remade';
      element: Element;
      reason: Mismatch;
    }>
  | Readonly<{
      /**
       * The user can change `property`, and it had another value. That is the user's
       * value, or an old one of the server.
       *
       * - `kept`: the element still has it.
       * - `replaced`: the element has the value of the template, because something in
       *   the same row of a list differed. The value may belong to another row.
       */
      kind: 'kept' | 'replaced';
      element: Element;
      property: string;
    }>;
