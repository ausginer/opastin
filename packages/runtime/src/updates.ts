import { engineEffect, signal, untracked, subscribeTo } from './signals.ts';

// An update is everything that one write, or one batch of writes, sets off. Three
// things wait until its effects have run: the writes of properties that the user can
// change, errors, and the `runtime` of new instances. Code inside a condition or a
// row may run with values that no longer fit before the same update removes it, so
// only the end of the update shows which of them still count.

/** What a waiting thing belongs to. It is dropped when its owner has ended. */
export type Owner = Readonly<{ ended: boolean }>;

/** An instance whose `runtime` waits, or a scope around it. */
export interface Instance extends Owner {
  readonly outer: Instance | null;
}

/** A write that waits. It has the last value of the update. */
export interface WaitingWrite {
  readonly owner: Owner;
  writeLast(): void;
}

type Failure = Readonly<{ owner: Owner; error: unknown }>;

const writes = new Set<WaitingWrite>();
/** By the function that failed, which may run again in the same update. */
const failures = new Map<() => void, Failure>();
const runtimes = new Map<Instance, () => void>();

/** How many times {@link settle} ran since an effect or a `runtime` did. */
let quietRounds = 0;
const round = signal(0);

/** @returns Whether {@link settle} runs again after the effects that are notified. */
function requestRound(): boolean {
  try {
    untracked(() => {
      round.value += 1;
    });
    return true;
  } catch {
    // The engine allows a limited number of rounds in one update, and refuses each
    // write after them. An effect that never stops notifying itself gets there.
    return false;
  }
}

/** Runs a function of a component, whose error nobody else can handle. */
export function runReported(run: () => void): void {
  try {
    run();
  } catch (error) {
    reportError(error);
  }
}

function settle(): void {
  if (writes.size === 0 && failures.size === 0 && runtimes.size === 0) {
    return;
  }

  // The engine runs the effect that was notified first as the last one. So this
  // comes before the work below, whose effects then run before the next round.
  const hasNextRound = requestRound();

  // An effect that was notified before this one in the last round still comes after
  // it in this one. So one quiet round isn't enough.
  if (hasNextRound && quietRounds < 2) {
    quietRounds += 1;
    return;
  }

  if (writes.size > 0) {
    const waiting = [...writes];
    writes.clear();

    for (const write of waiting) {
      if (!write.owner.ended) {
        runReported(() => {
          write.writeLast();
        });
      }
    }

    // The setter of a custom element can change the model.
    if (hasNextRound) {
      return;
    }
  }

  const failed = [...failures.values()];
  failures.clear();

  for (const { owner, error } of failed) {
    if (!owner.ended) {
      reportError(error);
    }
  }

  // A `runtime` waits while one inside its instance does, so it finds what that one has
  // written in the document. The others run together, because a round for each would
  // reach the engine's limit in a list.
  const around = new Set<Instance>();

  for (const instance of runtimes.keys()) {
    let { outer } = instance;

    while (outer && !around.has(outer)) {
      around.add(outer);
      ({ outer } = outer);
    }
  }

  // An effect of the engine alone can pass on what they write, and it doesn't call
  // `noteRerun`. So the count starts again here.
  quietRounds = 0;

  for (const [instance, run] of [...runtimes]) {
    if (!around.has(instance)) {
      runtimes.delete(instance);

      if (!instance.ended) {
        run();
      }
    }
  }

  if (!hasNextRound) {
    settle();
  }
}

engineEffect(() => {
  // Only this subscribes.
  subscribeTo(round);
  untracked(settle);
});

function wait(): void {
  quietRounds = 0;

  if (!requestRound()) {
    untracked(settle);
  }
}

/** Writes at the end of the update. */
export function writeLater(waiting: WaitingWrite): void {
  writes.add(waiting);
  wait();
}

/** Starts the `runtime` of a new instance at the end of the update. */
export function startLater(instance: Instance, run: () => void): void {
  runtimes.set(instance, run);
  wait();
}

/** Forgets the error of a function that has ended. */
export function forgetFailure(run: () => void): void {
  failures.delete(run);
}

/** Every effect of the package calls it when it runs again. */
export function noteRerun(): void {
  quietRounds = 0;
}

/**
 * Runs a function, and keeps its error until the end of the update. The error is
 * dropped when the function runs again before.
 *
 * @returns Whether the function returned without an error.
 */
export function attempt(owner: Owner, run: () => void): boolean {
  // This runs with every effect, and the lookup costs more than the check.
  if (failures.size > 0) {
    failures.delete(run);
  }

  try {
    run();
    return true;
  } catch (error) {
    failures.set(run, { owner, error });
    wait();
    return false;
  }
}
