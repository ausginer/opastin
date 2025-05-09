import type { Part } from './parts.js';
import type { Unsubscribe } from './utils.js';

const $directive: unique symbol = Symbol('directive');

export type Directive = Readonly<{
  brand: typeof $directive;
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
