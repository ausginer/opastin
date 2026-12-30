import { type Directive, directive } from '../directive.ts';

export function val(value: unknown): Directive {
  return directive((part) => part.set(value));
}
