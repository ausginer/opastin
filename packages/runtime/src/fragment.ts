import { FreshNodes, type ServerNodes, type Template } from '@opastinjs/parts';
import type { Hydration } from './hydration.ts';
import { Block, type Scope } from './scope.ts';
import type { Signal } from './signals.ts';

/**
 * Makes one piece of a view, as often as it is shown. A place keeps what it shows
 * while it gets the same fragment.
 */
export type Fragment = Readonly<{
  /**
   * @param hydration - Gives the server's nodes. Without it, the nodes are new.
   * @param item - The item of a row.
   */
  create: (
    outer: Scope,
    hydration?: Hydration,
    item?: Signal<unknown>,
  ) => Block;
}>;

/**
 * Makes the nodes of a template and connects its holes. When that throws, everything
 * that was made has ended.
 */
export function createBlock(
  template: Template,
  connect: (block: Block) => void,
  outer: Scope,
  hydration?: Hydration,
  item?: Signal<unknown>,
): Block {
  const nodes = hydration?.createNodes(template) ?? new FreshNodes(template);
  const block = new Block(outer, nodes, hydration, item);

  try {
    connect(block);

    if (hydration) {
      // Compares what comes after the last hole.
      (nodes as ServerNodes).end();
    }
  } catch (error) {
    block.end();
    throw error;
  }

  block.finishHydration();
  return block;
}

/**
 * A fragment with a template of its own.
 *
 * @param connect - Connects each hole, in the order of the template.
 */
export function fragment(
  template: Template,
  connect: (block: Block) => void,
): Fragment {
  return {
    create: (outer, hydration, item) =>
      createBlock(template, connect, outer, hydration, item),
  };
}
