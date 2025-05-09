import { type Directive, directive } from '../directive.js';

export function val(value: unknown): Directive {
  return directive((part) => part.set(value));
}
