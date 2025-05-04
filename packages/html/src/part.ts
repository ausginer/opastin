const $part = Symbol('part');

export type Part<T = unknown> = Readonly<{
  brand: typeof $part;
  value: T;
}>;

export function part<T>(value: T): Part<T> {
  return {
    brand: $part,
    value,
  };
}

export function isPart(value: unknown): value is Part {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Part).brand === $part
  );
}
