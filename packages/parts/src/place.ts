/**
 * Neighboring nodes of one parent, from the first to the last. The ends are read
 * when they are needed, because a place at an end changes its nodes.
 */
export interface NodeRange {
  readonly first: ChildNode;
  readonly last: ChildNode;
}

export type PlaceNodes = ChildNode | NodeRange;

export function firstNode(nodes: PlaceNodes): ChildNode {
  return 'nodeType' in nodes ? nodes : nodes.first;
}

export function lastNode(nodes: PlaceNodes): ChildNode {
  return 'nodeType' in nodes ? nodes : nodes.last;
}

/**
 * Where a part puts its nodes: among other nodes, or as the whole content of an
 * element. A template's nodes give it, and a part takes it.
 *
 * An empty place holds an empty comment, which keeps its position. The comment
 * isn't content: no slot is assigned it, and `:empty` still matches. An empty
 * text node would be assigned to the slot and hide its fallback content.
 */
export class Place {
  readonly #parent: Element | null;
  /** `null` only in an element that had no content yet, which needs no comment. */
  #nodes: PlaceNodes | null;

  /** @internal */
  constructor(parent: Element | null, nodes: PlaceNodes | null) {
    this.#parent = parent;
    this.#nodes = nodes;
  }

  /** @internal */
  get first(): ChildNode {
    return firstNode(this.#nodes!);
  }

  /** @internal */
  get last(): ChildNode {
    return lastNode(this.#nodes!);
  }

  /**
   * Takes the nodes that hydration found here.
   *
   * @internal
   */
  adopt(nodes: PlaceNodes): void {
    this.#nodes = nodes;
  }

  /**
   * Removes the nodes of the place, and inserts others.
   *
   * @param nodes - What the place holds from now on.
   * @param inserted - The node to insert: the same one, or a fragment with them.
   * @internal
   */
  replace(nodes: PlaceNodes, inserted: Node): void {
    if (this.#nodes) {
      const { first, last } = this;
      const parent = first.parentNode!;

      if (first === last) {
        first.replaceWith(inserted);
      } else if (!first.previousSibling && !last.nextSibling) {
        parent.replaceChildren(inserted);
      } else {
        parent.insertBefore(inserted, first);

        while (first.nextSibling !== last) {
          first.nextSibling!.remove();
        }

        first.remove();
        last.remove();
      }
    } else {
      this.#parent!.append(inserted);
    }

    this.#nodes = nodes;
  }

  /**
   * Removes the nodes of the place and marks it as empty.
   *
   * @internal
   */
  clear(): void {
    const comment = document.createComment('');
    this.replace(comment, comment);
  }
}
