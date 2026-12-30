import type { SnapshotSerializer } from 'vitest';

/** Prints an element in a snapshot as its HTML. */
const serializer: SnapshotSerializer = {
  serialize(value: Element) {
    return value.outerHTML;
  },
  test(value: unknown) {
    return value instanceof Element;
  },
};

export default serializer;
