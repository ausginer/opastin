type Attributes<E extends Element> = {
  ref?: E | ReadonlyMap<unknown, E> | null;
  key?: string | number;
  children?: unknown;
  lang?: string;
  [name: `aria-${string}`]: string | undefined;
  // A name with a hyphen is checked only when it is listed.
  'aria-pressed'?: 'true' | 'false' | 'mixed';
} & { [K in 'value' | 'checked' | 'type' | 'disabled' as K extends keyof E ? K : never]?: K extends keyof E ? E[K] : never };

type Elements = { [K in keyof HTMLElementTagNameMap]: Attributes<HTMLElementTagNameMap[K]> };

export namespace JSX {
  type Element = unknown;
  interface ElementChildrenAttribute {
    children: {};
  }
  interface IntrinsicAttributes {
    key?: string | number;
    ref?: globalThis.Element | ReadonlyMap<unknown, globalThis.Element> | null;
  }
  interface IntrinsicElements extends Elements {}
}
