/**
 * What the compiler's output imports. It isn't public: it changes together with the
 * compiler.
 *
 * @module
 */
// A server's view has the values themselves in its holes.
export {
  attribute as serverAttribute,
  content as serverContent,
  element as serverRef,
  html,
  keyed as serverRow,
  list as serverList,
  property as serverProperty,
  type Template,
} from '@opastinjs/parts';
export {
  attribute,
  content,
  keyed,
  list,
  property,
  ref,
  type PlaceValue,
} from './bindings.ts';
export type { Source } from './connect.ts';
export { fragment, type Fragment } from './fragment.ts';
export { instance, type BrowserComponent } from './instance.ts';
export { OptionalRef, rootElement, RowRefs } from './refs.ts';
export { renderComponent, type ServerComponent } from './render-to-string.ts';
export type { Block } from './scope.ts';
export { computed } from './signals.ts';
