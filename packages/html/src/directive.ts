export interface Disconnectable {
  hostDisconnected?(): void;
}

const $directive: unique symbol = Symbol('directive');

export type Directive = Readonly<{
  brand: typeof $directive;
  call(node: Node): Disconnectable | undefined;
}>;

export function directive(
  callback: (node: Node) => Disconnectable | undefined,
): Directive {
  return {
    brand: $directive,
    call: callback,
  };
}

export function isDirective(value: unknown): value is Directive {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Directive).brand === $directive
  );
}
