import type { Cleanup } from './component.ts';
import { createModel, engineEffect } from './signals.ts';
import {
  attempt,
  forgetFailure,
  noteRerun,
  runReported,
  type Owner,
} from './updates.ts';

/**
 * Runs a function, and has every effect of the engine that is made while it runs,
 * also the one inside an `asyncComputed`.
 */
const Captured = createModel((run: () => void) => {
  run();
  return {};
});

/** @returns A function that ends the effects that the other one has made. */
export function captureEffects(run: () => void): () => void {
  const captured = new Captured(run);

  return () => {
    captured[Symbol.dispose]();
  };
}

// An effect forgets its error when it ends, so nobody else has to look.
const OWNER: Owner = { ended: false };

/**
 * Runs a function now, and again when a signal that it read changes.
 *
 * In `runtime`, it ends with the instance. Elsewhere, such as in a listener or after
 * an `await`, it runs until the returned function is called. An effect that is made
 * inside an effect ends before that one runs again.
 *
 * An error goes to `reportError`, and never to the code that writes a signal. It isn't
 * reported when the effect runs again or ends in the same update.
 *
 * @param run - Can return a function, which runs before the next run and at the end.
 * @returns A function that ends the effect.
 */
export function effect(run: () => Cleanup): () => void {
  let isFirst = true;

  return engineEffect(() => {
    if (isFirst) {
      isFirst = false;
    } else {
      noteRerun();
    }

    let cleanup: Cleanup;
    const runOnce = () => {
      cleanup = run();
    };
    const endInner = captureEffects(() => {
      attempt(OWNER, runOnce);
    });

    return () => {
      forgetFailure(runOnce);
      endInner();

      if (cleanup) {
        runReported(cleanup);
      }
    };
  });
}
