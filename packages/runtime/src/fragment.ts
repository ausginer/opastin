import type { Template } from '@opastinjs/parts';
import { Block, type Scope } from './scope.ts';
import type { Signal } from './signals.ts';

/** What the list gives to a row. */
export type RowOptions = Readonly<{ key: unknown; item: Signal<unknown> }>;

/**
 * Makes one piece of a view, as often as it is shown. A place keeps what it shows
 * while it gets the same fragment.
 */
export type Fragment = Readonly<{
  /**
   * Reads the sources, and makes no node. The nodes come when a place gets the template
   * of the block.
   */
  create: (outer: Scope, row?: RowOptions) => Block;
}>;

/**
 * Makes a block. When that throws, everything that was made has ended.
 *
 * @param render - Returns the literal, with a hole of the block at each place.
 */
export function createBlock(
  render: (block: Block) => Template,
  outer: Scope,
  row?: RowOptions,
): Block {
  const block = new Block(outer, row);

  try {
    block.render(render);
  } catch (error) {
    block.end();
    throw error;
  }

  return block;
}

/**
 * A fragment with a template of its own.
 *
 * @param render - Returns the literal, with a hole of the block at each place.
 */
export function fragment(render: (block: Block) => Template): Fragment {
  return {
    create: (outer, row) => createBlock(render, outer, row),
  };
}
