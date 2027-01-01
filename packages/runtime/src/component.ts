import type { Use } from './context.ts';
import type { JSX } from './jsx-runtime.ts';
import type { ReadonlySignal, Signal } from './signals.ts';

/** The model as the view reads it: a field that is a signal gives its value. */
export type ModelValues<M> = {
  readonly [K in keyof M]: M[K] extends ReadonlySignal<infer V> ? V : M[K];
};

/**
 * The model as `runtime` gets it. Each field is a signal, and one that was a
 * signal already is that same signal.
 */
export type ModelSignals<M> = {
  readonly [K in keyof M]: M[K] extends ReadonlySignal<unknown>
    ? M[K]
    : Signal<M[K]>;
};

/**
 * The props as `runtime` gets them. Each is a signal, also one that the parent
 * left out.
 */
export type PropSignals<P> = {
  readonly [K in keyof P]-?: ReadonlySignal<P[K]>;
};

/**
 * The refs as `runtime` gets them. What can change is a signal: an element that a
 * condition shows, and the elements of a list's rows by key.
 */
export type LiveRefs<R> = {
  readonly [K in keyof R]: R[K] extends ReadonlyMap<unknown, unknown>
    ? ReadonlySignal<R[K]>
    : null extends R[K]
      ? ReadonlySignal<R[K]>
      : R[K];
};

/** A component, as a JSX tag and as what a render takes. */
export type Component<P> = (props: P) => JSX.Element;

/**
 * What a function returns that can leave something to end. An `async` function
 * returns something else, and is refused.
 */
// oxlint-disable-next-line typescript/no-invalid-void-type -- with `undefined`, `() => log()` would be refused
export type Cleanup = void | (() => void);

/** The functions of a component. Only `view` is required. */
export type ComponentDefinition<P, M, R> = Readonly<{
  /**
   * Returns the model: a plain object with the starting state. It runs once per
   * instance, on the server and in the browser, and gives the same result on both.
   * So it reads its parameters and the module's constants, and no clock, random
   * number or storage.
   *
   * A field that copies a prop keeps the prop's first value. A field that is a
   * signal already, such as one from a context, stays that signal.
   */
  init?: (props: P, use: Use) => M;
  /**
   * Returns the JSX for the props and the model. It is pure. In the browser, each
   * expression in it runs again when a value that it reads changes.
   *
   * The author guarantees that:
   *
   * - two rows of a list don't have the same key;
   * - no text contains a NUL character or a lone surrogate;
   * - a URL in an attribute is safe. `javascript:` isn't filtered;
   * - the HTML parser makes exactly the elements and the texts of the views, nested as
   *   they are written, also where a component is inside another. So a `tr` is in a
   *   `tbody`, and a `table` has no text directly in it. There is no `div` in a `p`, no
   *   `a` in an `a` and no `li` in an `li`, also when a `span` or a custom element is
   *   between them. An `li` may be in a `ul` or an `ol` of its own inside the outer `li`;
   * - no expression is inside `script`, `style` or another element whose text the parser
   *   doesn't decode, and none is inside a `template`;
   * - there is no `noscript`, not even without an expression, and no `template` with
   *   `shadowrootmode`;
   * - `value` of a field gets what the field reads back unchanged, such as a string for
   *   an `input`;
   * - a `select` that has options and neither `multiple` nor `size` has one with
   *   `selected`. Otherwise the page shows the first one, and the model can have another
   *   value;
   * - in a group of radio buttons, each has `checked` or none has. A button that alone
   *   has none isn't shown as chosen when the model has its value.
   */
  view: (props: P, model: ModelValues<M>, refs: R) => JSX.Element;
  /**
   * Attaches listeners and changes the model, in the browser only. It runs once per
   * instance, when the nodes are in the document, as one batch. It
   * subscribes to nothing. What it writes is in the document when the `runtime` of a
   * component around it runs. Components that aren't inside each other, such as two
   * rows, can't rely on each other's writes.
   *
   * The effects that it makes end with the instance. It can return a function,
   * which runs once after the nodes have left the document.
   */
  runtime?: (
    props: PropSignals<P>,
    model: ModelSignals<M>,
    refs: LiveRefs<R>,
  ) => Cleanup;
}>;
