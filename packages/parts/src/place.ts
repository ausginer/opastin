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
 * Removes the neighbors from `first` to `last`.
 *
 * Chromium fires `blur` while it removes the element with the focus, and a listener can
 * remove the same nodes. So the next one is found before.
 */
export function removeNodes(first: ChildNode, last: ChildNode): void {
  let node: ChildNode | null = first;

  while (node) {
    const next: ChildNode | null = node === last ? null : node.nextSibling;

    try {
      node.remove();
    } catch {
      // Chromium throws when the listener has removed the node.
    }

    node = next;
  }
}

/** Whether the focus is inside, so that a removal can run a listener. */
function hasFocus(parent: Node): boolean {
  const { activeElement } =
    parent.getRootNode() as Partial<DocumentOrShadowRoot>;
  return !!activeElement && parent.contains(activeElement);
}

/**
 * Where a part puts its nodes: among other nodes, or as the whole content of an
 * element.
 *
 * A place among other nodes always has a node. When it is empty, that is an empty
 * comment, which keeps its position. The comment isn't content: no slot is assigned it,
 * and `:empty` still matches. An empty text node would be assigned to the slot and
 * hide its fallback content.
 *
 * Its nodes always have a parent too, also while they change. So code that runs in
 * between can remove what is around the place.
 */
export class Place implements NodeRange {
  /** The element whose whole content the place is. */
  readonly element: Element | null;
  /** What a place among other nodes holds. */
  #nodes: PlaceNodes | null;

  constructor(element: Element | null, nodes: PlaceNodes | null) {
    this.element = element;
    this.#nodes = nodes;
  }

  get first(): ChildNode {
    return this.element ? this.element.firstChild! : firstNode(this.#nodes!);
  }

  get last(): ChildNode {
    return this.element ? this.element.lastChild! : lastNode(this.#nodes!);
  }

  /** Takes the nodes that hydration found here. */
  adopt(nodes: PlaceNodes): void {
    this.#nodes = nodes;
  }

  /**
   * Puts other nodes in the place of those from `first` to `last`.
   *
   * @param first - The first node until now. The caller reads the two ends before it
   *   changes what it holds.
   * @param last - The last node until now.
   * @param inserted - The new node, or a fragment of them.
   * @param nodes - What the place holds from now on.
   */
  replace(
    first: ChildNode,
    last: ChildNode,
    inserted: Node,
    nodes: PlaceNodes,
  ): void {
    if (this.element) {
      this.element.replaceChildren(inserted);
      return;
    }

    const parent = first.parentNode!;
    this.#nodes = nodes;

    if (
      first !== last &&
      !first.previousSibling &&
      !last.nextSibling &&
      !hasFocus(parent)
    ) {
      // One call removes many rows faster than a loop. It would also remove what a
      // listener for `blur` has put there.
      parent.replaceChildren(inserted);
    } else {
      parent.insertBefore(inserted, first);
      removeNodes(first, last);
    }
  }

  /** Removes the nodes, for a part that has ended while it changed them. */
  remove(): void {
    if (!this.element) {
      removeNodes(this.first, this.last);
    }
  }

  /**
   * Shows a text or nothing.
   *
   * @param isText - Whether the place holds a text already.
   */
  show(text: string, isText: boolean): void {
    if (this.element && !(text && isText)) {
      this.element.textContent = text;
      return;
    }

    const { first, last } = this;

    // The parser may have split the server's text into several nodes.
    if (text && isText && first === last) {
      // This costs the browser less than another node.
      (first as Text).data = text;
    } else {
      const node = text
        ? document.createTextNode(text)
        : document.createComment('');
      this.replace(first, last, node, node);
    }
  }
}
