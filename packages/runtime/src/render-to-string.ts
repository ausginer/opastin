import {
  renderToString as renderTemplate,
  type TemplateContent,
} from '@opastinjs/parts';
import type { Component } from './component.ts';
import { createUse, type Provided, type Use } from './context.ts';
import { isSignal } from './signals.ts';

/** A component as the compiler writes it for the server. */
export type ServerComponent = Readonly<{
  init?: (props: any, use: Use) => object;
  /** The view as the author wrote it, with its templates and their values. */
  view: (props: any, model: any, use: Use) => TemplateContent;
}>;

/** What `renderToString` takes beside the component. */
export type ServerOptions = Readonly<{
  /**
   * The contexts of the whole tree, each from `provide`. The signals in them belong
   * to one request.
   */
  contexts?: readonly Provided[];
}>;

/** Renders a component inside another one. */
export function renderComponent(
  { init, view }: ServerComponent,
  props: object,
  use: Use,
): TemplateContent {
  const model = Object.fromEntries(
    Object.entries(init?.(props, use) ?? {}).map(
      ([name, value]: [string, unknown]) => [
        name,
        isSignal(value) ? value.value : value,
      ],
    ),
  );

  return view(props, model, use);
}

/**
 * Renders a component to HTML. It needs no DOM, and gives the component's HTML alone:
 * the application writes the page around it. An error in `init` or in a view leaves
 * the call.
 *
 * The caller guarantees that:
 *
 * - no text contains a NUL character or a lone surrogate;
 * - a URL in an attribute is safe. `javascript:` isn't filtered;
 * - the HTML parser makes exactly the elements and the texts of the views, nested as they
 *   are written, also where a component is inside another. So a `tr` is in a `tbody`, and
 *   there is no `div` in a `p`, no `a` in an `a` and no `li` in an `li`, also with another
 *   element between them. An `li` may be in a list of its own inside the outer `li`;
 * - the element that gets the HTML has nothing else in it, not even white space, when
 *   `hydrate` takes it.
 *
 * @param props - For `hydrate`, they are values that JSON keeps.
 */
export function renderToString<P extends object>(
  component: Component<P>,
  props: P,
  { contexts }: ServerOptions = {},
): string {
  return renderTemplate(
    renderComponent(
      component as unknown as ServerComponent,
      props,
      createUse(contexts),
    ),
  );
}

/**
 * Turns the props of the root into text for a
 * `<script type="application/json">` element. No text in them can end the element.
 * The browser reads it with `JSON.parse`.
 *
 * @param props - Values that JSON keeps: no `undefined` in an array, no `Date`, no
 *   `Map` and no function.
 */
export function stringifyProps(props: object): string {
  return JSON.stringify(props).replaceAll('<', String.raw`\u003c`);
}
