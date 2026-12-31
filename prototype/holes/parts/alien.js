// alien-signals keeps getter-setter functions; this wraps them into the .value shape the runtime sees.
import { signal as s, computed as c, effect, setActiveSub, startBatch, endBatch } from 'alien-signals';
class Value { constructor(f) { this.f = f; } get value() { return this.f(); } set value(v) { this.f(v); } peek() { const p = setActiveSub(undefined); try { return this.f(); } finally { setActiveSub(p); } } }
class Derived { constructor(f) { this.f = f; } get value() { return this.f(); } }
const untracked = (fn) => { const p = setActiveSub(undefined); try { return fn(); } finally { setActiveSub(p); } };
export const alien = {
  signal: (v) => new Value(s(v)),
  computed: (fn) => new Derived(c(fn)),
  effect: (fn) => untracked(() => effect(fn)), // created outside any effect, so a rerun of the list does not dispose rows
  untracked,
  batch: (fn) => { startBatch(); try { fn(); } finally { endBatch(); } },
  isSignal: (x) => x instanceof Value || x instanceof Derived,
};
