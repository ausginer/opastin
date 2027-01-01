// The declarations that the plan proposes, as far as the question needs them.
export type ReadonlySignal<T> = { readonly value: T; peek(): T };
export type Signal<T> = { value: T; peek(): T };

/** What the view gets: a field that is a signal already is read. */
export type Values<M> = { readonly [K in keyof M]: M[K] extends ReadonlySignal<infer V> ? V : M[K] };
/** What `runtime` gets: a field that is a signal already stays itself. */
export type Signals<M> = { readonly [K in keyof M]-?: M[K] extends ReadonlySignal<unknown> ? M[K] : Signal<M[K]> };
export type PropSignals<P> = { readonly [K in keyof P]-?: ReadonlySignal<P[K]> };
export type Live<R> = {
  readonly [K in keyof R]: R[K] extends ReadonlyMap<unknown, unknown>
    ? ReadonlySignal<R[K]>
    : null extends R[K]
      ? ReadonlySignal<R[K]>
      : R[K];
};

export interface Context<T> {
  readonly fallback: T;
}
export declare function createContext<T>(fallback: T): Context<T>;
export type Use = <T>(context: Context<T>) => T;

export type Component<P> = (props: P) => JSX.Element;
export declare function component<P = {}, M = {}, R = {}>(definition: {
  init?: (props: P, use: Use) => M;
  view: (props: P, model: Values<M>, refs: R) => JSX.Element;
  runtime?: (props: PropSignals<P>, model: Signals<M>, refs: Live<R>) => void | (() => void);
}): Component<P>;
export declare function effect(run: () => void | (() => void)): () => void;

import type { JSX } from './jsx-runtime.js';
