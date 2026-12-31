
export type Signal<T>={value:T; peek():T};
export type ReadonlySignal<T>={readonly value:T; peek():T};
export type Signals<T> = { [K in keyof T]-?: Signal<T[K]> };
export type Readables<T> = { [K in keyof T]-?: ReadonlySignal<T[K]> };
export type Live<R> = { [K in keyof R]: R[K] extends ReadonlyMap<any, any> ? ReadonlySignal<R[K]> : null extends R[K] ? ReadonlySignal<R[K]> : R[K] };
export interface Context<T>{readonly fallback:T}
export type Use=<T>(c:Context<T>)=>T;
export type Component<P>=(props:P)=>JSX.Element;
type Common<E>={ref?:E|ReadonlyMap<unknown,E>|null;key?:string|number;children?:unknown};
declare global{namespace JSX{ type Element=unknown; interface ElementChildrenAttribute{children:{}}
 interface IntrinsicAttributes{key?:string|number;ref?:globalThis.Element|ReadonlyMap<unknown,globalThis.Element>|null}
 interface IntrinsicElements{main:Common<HTMLElement>;ul:Common<HTMLUListElement>;li:Common<HTMLLIElement>;p:Common<HTMLParagraphElement>;input:Common<HTMLInputElement>&{type?:string;value?:string}}}}
