import {
  FreshNodes,
  Mismatch,
  ServerCursor,
  ServerNodes,
  type Template,
  type TemplateNodes,
} from '@opastinjs/parts';
import type { Block } from './scope.ts';

/** A component that was rendered again, and the server's element that it replaced. */
type Repair = Readonly<{ block: Block; element: Element; error: Mismatch }>;

/** One walk through the server's nodes of a host. */
export class Hydration extends ServerCursor {
  /** The elements that the user changed before the walk, with their blocks. */
  readonly #changed = new Map<Element, Block>();
  readonly #repairs: Repair[] = [];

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
      this.#repairs.push({ block, element: start, error });
      return block;
    }
  }

  /** Puts the server's elements back. Each is still where the new one was made for it. */
  undoRepairs(): void {
    for (const { block, element } of this.#repairs) {
      block.nodes.first.replaceWith(element);
    }
  }

  /** Reports each mismatch whose repair is still in the page. */
  reportRepairs(): void {
    for (const { block, error } of this.#repairs) {
      if (!block.ended) {
        reportError(error);
      }
    }
  }
}
