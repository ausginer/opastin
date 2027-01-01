import type { Part } from '@opastinjs/parts';
import type { Block } from './scope.ts';
import { engineEffect, untracked } from './signals.ts';
import { attempt, noteRerun } from './updates.ts';

/**
 * A value, or a function that computes it from signals. The function runs again when
 * one of them changes. So a value that is a function itself needs a function that
 * returns it.
 */
export type Source<T> = T | (() => T);

/** Turns the values of a source into the ones of a hole. */
export interface Target<T, V> {
  /** Gives the value that stands in the template. */
  start(value: T): V;
  /** Gets the part, when the nodes are there. */
  connect?(part: Part<V>): void;
  /** Writes each later value. */
  write(part: Part<V>, value: T): void;
}

/**
 * Reads a source for the next hole of a block, and writes it each time that the source
 * gives a value again. The source runs before there are nodes, so its first value
 * stands in the template, for new nodes and for the server's.
 *
 * An error of the first time goes to the caller, who ends the block. A later one is
 * reported, and the hole keeps what it has. The source is tried again when a signal
 * changes that the failed code depended on.
 */
export function connect<T, V>(
  block: Block,
  source: Source<T>,
  target: Target<T, V>,
): V {
  let part: Part<V> | undefined;
  /** The last value from before there was a part, when it isn't the first one. */
  let waiting: readonly [value: T] | undefined;

  const connectPart = (made: unknown) => {
    part = made as Part<V>;
    target.connect?.(part);

    if (waiting) {
      target.write(part, waiting[0]);
      waiting = undefined;
    }
  };

  if (typeof source !== 'function') {
    block.addHole(connectPart);
    return target.start(source);
  }

  const read = source as () => T;
  block.addHole(connectPart, read);
  let isFirst = true;
  let first: V;
  const run = () => {
    const value = read();
    // A custom element may read signals when it is written to, and a fragment when it
    // is made. The effect doesn't depend on them.
    untracked(() => {
      if (isFirst) {
        first = target.start(value);
      } else if (part) {
        target.write(part, value);
      } else {
        waiting = [value];
      }
    });
  };

  block.onEnd(
    engineEffect(() => {
      if (isFirst) {
        try {
          run();
          isFirst = false;
        } catch (error) {
          block.mount.noteFailedRead(read);
          throw error;
        }
      } else {
        noteRerun();

        if (!attempt(block, run)) {
          block.mount.repeatFailedReads();
        }
      }
    }),
  );
  return first!;
}

/** A hole whose values are the ones of its source. */
export const PLAIN: Target<any, any> = {
  start: (value) => value,
  write(part, value) {
    part.write(value);
  },
};
