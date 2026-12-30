import type { Part } from './parts.ts';
import type { Unsubscribe } from './utils.ts';

const $directive: unique symbol = Symbol('directive');

export type Directive = Readonly<{
  brand: typeof $directive;
  // oxlint-disable-next-line typescript/no-invalid-void-type
  call(part: Part): Unsubscribe | undefined | void;
}>;

export function directive(callback: Directive['call']): Directive {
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
