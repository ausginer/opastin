import type { Component, ComponentDefinition } from './component.ts';

export type {
  Cleanup,
  Component,
  ComponentDefinition,
  LiveRefs,
  ModelSignals,
  ModelValues,
  PropSignals,
} from './component.ts';
export {
  createContext,
  provide,
  type Context,
  type Provided,
  type Use,
} from './context.ts';
export { effect } from './effect.ts';
export { hydrate } from './hydrate.ts';
export { mount } from './mount.ts';
export {
  renderToString,
  stringifyProps,
  type ServerOptions,
} from './render-to-string.ts';
export type { RenderOptions } from './root.ts';

/**
 * Defines a component. The compiler replaces the call, so the package has no value of
 * this name: a module that the compiler didn't see can't be linked.
 *
 * Annotate the props in the first function of the call that has a parameter, and the
 * refs in `view`. The other types follow from them. `runtime` is written last, because
 * the types of its parameters come from the functions before it.
 *
 * ```tsx
 * export const Counter = component({
 *   init: ({ start = 0 }: { start?: number }) => ({ count: start }),
 *   view: (_, { count }, refs: { button: HTMLButtonElement }) => (
 *     <button type="button" ref={refs.button}>
 *       {count}
 *     </button>
 *   ),
 *   runtime: (_, { count }, { button }) => {
 *     button.addEventListener('click', () => {
 *       count.value += 1;
 *     });
 *   },
 * });
 * ```
 */
export declare function component<P = {}, M = {}, R = {}>(
  definition: ComponentDefinition<P, M, R>,
): Component<P>;
