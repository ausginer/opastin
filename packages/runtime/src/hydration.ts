import {
  FreshNodes,
  Mismatch,
  ServerCursor,
  ServerNodes,
  type Template,
  type TemplateNodes,
} from '@opastinjs/parts';
import type { Block } from './scope.ts';

/** One walk through the server's nodes of a host. */
export class Hydration extends ServerCursor {
  /** The elements that the user changed before the walk, with their blocks. */
  readonly #changed = new Map<Element, Block>();
  /** The components that were rendered again. */
  readonly #repaired = new Map<Block, Mismatch>();

  /** The elements whose value the model doesn't know, without the dropped ones. */
  get changed(): readonly Element[] {
    return [...this.#changed]
      .filter(([, { ended }]) => !ended)
      .map(([element]) => element);
  }

  createNodes(template: Template): TemplateNodes {
    return new ServerNodes(template, this);
  }

  addChanged(element: Element, block: Block): void {
    this.#changed.set(element, block);
  }

  /**
   * Makes a component, and makes it again with new nodes when the server's don't
   * match. The new element replaces the server's. Without exactly one root element,
   * nothing tells which of the server's nodes belong to the component, so the
   * `Mismatch` goes to the component outside.
   *
   * @param create - Ends what it has made when it throws.
   */
  repair(template: Template, create: (hydration?: Hydration) => Block): Block {
    // The walk changes it.
    const start = this.next;

    try {
      return create(this);
    } catch (error) {
      if (
        !(error instanceof Mismatch) ||
        !(start instanceof Element) ||
        !(new FreshNodes(template).root instanceof Element)
      ) {
        throw error;
      }

      const block = create();
      start.replaceWith(block.nodes.root!);
      this.#repaired.set(block, error);
      return block;
    }
  }

  /** Reports each mismatch whose repair is still in the page. */
  reportRepairs(): void {
    for (const [{ ended }, error] of this.#repaired) {
      if (!ended) {
        reportError(error);
      }
    }
  }
}
