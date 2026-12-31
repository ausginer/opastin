import { signal, computed, effect, untracked, batch, Signal } from '@preact/signals-core';
export const preact = { signal, computed, effect, untracked, batch, isSignal: (x) => x instanceof Signal };
