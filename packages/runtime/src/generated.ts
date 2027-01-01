/**
 * What the compiler's output imports. It isn't public: it changes together with the
 * compiler.
 *
 * @module
 */
export type { PropertyHole, Template, TemplateContent } from '@opastinjs/parts';
export {
  attribute,
  content,
  keyed,
  list,
  property,
  type PlaceValue,
  type Source,
} from './bindings.ts';
export { fragment, type Fragment } from './fragment.ts';
export { instance, type BrowserComponent } from './instance.ts';
export { elementRef, OptionalRef, rootElement, RowRefs } from './refs.ts';
export { renderComponent, type ServerComponent } from './render-to-string.ts';
export type { Block } from './scope.ts';
export { computed } from './signals.ts';
