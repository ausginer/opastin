import { Signal, type ReadonlySignal } from '@preact/signals-core';

// The one module that knows the signal engine.
export {
  batch,
  computed,
  createModel,
  effect as engineEffect,
  signal,
  untracked,
  type ReadonlySignal,
  type Signal,
} from '@preact/signals-core';

/** Makes the running effect run again when a signal changes, without using its value. */
export function subscribeTo(source: ReadonlySignal): unknown {
  return source.value;
}

export function isSignal(value: unknown): value is Signal<unknown> {
  return value instanceof Signal;
}
