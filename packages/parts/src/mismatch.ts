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
