import type { Signal, ReadonlySignal } from '@preact/signals-core';
export type Signals<T> = { [K in keyof T]-?: T[K] extends Signal<infer V> ? Signal<V> : Signal<T[K]> };
export interface Context<T> { readonly fallback: T }
/** On the server use() returns the value; in the browser it may return a signal, and the model keeps it. */
export type Use = <T>(c: Context<T>) => T;
/** Refs as the author declares them: E is one element, Map<K, E> one per row of a list, E | null maybe absent.
 *  runtime() receives Live<Refs>: whatever can change arrives as a signal. */
export type Live<R> = {
  [K in keyof R]: R[K] extends ReadonlyMap<any, any> ? ReadonlySignal<R[K]> : null extends R[K] ? ReadonlySignal<R[K]> : R[K];
};
type Common<E extends Element> = {
  ref?: E | ReadonlyMap<unknown, E> | null;
  key?: string | number;
  children?: unknown;
  slot?: string;
  role?: string;
  [aria: `aria-${string}`]: string | undefined;
};
type El<E extends Element, P extends keyof E = never> = Partial<Pick<E, P>> & Common<E>;
declare global {
  namespace JSX {
    type Element = unknown;
    /** What a component receives between its tags arrives as its children prop. */
    interface ElementChildrenAttribute { children: {} }
    /** key and ref on a component belong to the parent: ref is the component's root element. */
    interface IntrinsicAttributes { key?: string | number; ref?: Element | ReadonlyMap<unknown, Element> | null }
    interface IntrinsicElements {
      main: El<HTMLElement>; section: El<HTMLElement>; h2: El<HTMLHeadingElement>; label: El<HTMLLabelElement>; p: El<HTMLParagraphElement>; span: El<HTMLSpanElement>;
      ul: El<HTMLUListElement>; li: El<HTMLLIElement>; button: El<HTMLButtonElement, 'type'>;
      input: El<HTMLInputElement, 'type' | 'value' | 'checked'>;
    }
  }
}
