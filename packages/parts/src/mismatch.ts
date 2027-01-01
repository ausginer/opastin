import { toAttribute, type AttributeValue } from './values.ts';

/**
 * The server's HTML isn't what the template and its values give. Hydration throws
 * it before it has changed an element, and repairs nothing: the caller decides
 * how much to render again.
 */
export class Mismatch extends Error {
  constructor(expected: string, found: string) {
    super(`Expected ${expected}, found ${found}`);
  }
}

/** Throws when the server wrote another value into the attribute. */
export function compareAttribute(
  element: Element,
  name: string,
  value: AttributeValue,
): void {
  const expected = toAttribute(value);
  const found = element.getAttribute(name);

  if (found !== expected) {
    throw new Mismatch(
      `${name}=${JSON.stringify(expected)}`,
      JSON.stringify(found),
    );
  }
}
