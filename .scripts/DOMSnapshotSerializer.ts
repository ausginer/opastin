import type { SnapshotSerializer } from 'vitest';

function* protoChain(obj: object) {
  let current = obj;

  do {
    yield current;
  } while ((current = Object.getPrototypeOf(current)) != null);
}

export default {
  serialize(val, config, indentation, depth, refs, printer) {
    return val.outerHTML;
  },
  test(val) {
    return (
      val &&
      protoChain(val).some((proto) => proto.constructor.name === 'HTMLElement')
    );
  },
} satisfies SnapshotSerializer;
