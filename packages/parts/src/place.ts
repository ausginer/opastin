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

/** Removes the neighbors from `first` to `last`. */
export function removeNodes(first: ChildNode, last: ChildNode): void {
  if (first !== last) {
    while (first.nextSibling !== last) {
      first.nextSibling!.remove();
    }

    last.remove();
  }

  first.remove();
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
  /** The element whose whole content the place is. Its child nodes are the place. */
  readonly #element: Element | null;
  /** What a place among other nodes holds. An element's content doesn't keep it. */
  #nodes: PlaceNodes | null;

  /** @internal */
  constructor(element: Element | null, nodes: PlaceNodes | null) {
    this.#element = element;
    this.#nodes = nodes;
  }

  /** @internal */
  get first(): ChildNode {
    return this.#element ? this.#element.firstChild! : firstNode(this.#nodes!);
  }

  /** @internal */
  get last(): ChildNode {
    return this.#element ? this.#element.lastChild! : lastNode(this.#nodes!);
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
   * Removes the nodes of the place, and lets others be inserted.
   *
   * @param nodes - What the place holds from now on.
   * @param insert - Inserts them before a child of the parent, or at its end.
   * @internal
   */
  replace(
    nodes: PlaceNodes,
    insert: (parent: Node, before: ChildNode | null) => void,
  ): void {
    if (this.#element) {
      this.#element.textContent = '';
      insert(this.#element, null);
      return;
    }

    const { first, last } = this;
    const parent = first.parentNode!;
    this.#nodes = nodes;

    if (first !== last && !first.previousSibling && !last.nextSibling) {
      // One call removes many rows faster than a loop.
      parent.textContent = '';
      insert(parent, null);
      return;
    }

    insert(parent, first);

    removeNodes(first, last);
  }

  /**
   * Shows a text, which isn't empty.
   *
   * @param isText - Whether the place holds a text already.
   * @internal
   */
  write(text: string, isText: boolean): void {
    // The parser may have split the server's text into several nodes.
    if (isText && this.first === this.last) {
      // This costs the browser less than another node.
      (this.first as Text).data = text;
    } else if (this.#element) {
      this.#element.textContent = text;
    } else {
      this.insert(document.createTextNode(text));
    }
  }

  /**
   * Removes the nodes of the place and marks it as empty.
   *
   * @internal
   */
  clear(): void {
    this.insert(document.createComment(''));
  }

  /**
   * Replaces the nodes of the place with one.
   *
   * @internal
   */
  insert(node: ChildNode): void {
    this.replace(node, (parent, before) => {
      parent.insertBefore(node, before);
    });
  }
}
