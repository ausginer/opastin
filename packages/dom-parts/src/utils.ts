export type CustomElement = Element & Record<string, unknown>;

export interface Committable {
  readonly isCommitted: boolean;
  commit(): void;
}

export interface HasValue<T = unknown> {
  value: T;
}

export type ProtectedProperty<T = unknown> = {
  (instance: object): T;
  (instance: object, value: T): void;
};

export function createProtectedProperty<T = unknown>(
  defaultValue: T,
): ProtectedProperty<T> {
  const map = new WeakMap<object, unknown>();

  return ((instance, value) => {
    if (value !== undefined) {
      map.set(instance, value);
      return undefined;
    }

    return map.get(instance) ?? defaultValue;
  }) as ProtectedProperty<T>;
}
