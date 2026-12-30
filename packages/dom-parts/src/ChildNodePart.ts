import { Part } from './Part.ts';

const $partsByNodes = new WeakMap<Node, ChildNodePart>();

function transformToNode(value: unknown) {
  if (Array.isArray(value)) {
    const fragment = document.createDocumentFragment();
    for (const item of value) {
      const node = transformToNode(item);

      if (node != null) {
        fragment.append(node);
      }
    }

    return fragment;
  }

  if (value instanceof Node) {
    return value;
  }

  if (value == null) {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  return document.createTextNode(String(value));
}

export class ChildNodePart extends Part {
  readonly #element: Element;

  #controlledNodes: readonly Node[];

  constructor(node: Node) {
    super(null);

    if (!node.parentElement) {
      throw new TypeError('Node must be connected to a parent element');
    }

    this.#element = node.parentElement;
    this.#controlledNodes = [node];
    $partsByNodes.set(node, this);
  }

  get element(): Node {
    return this.#element;
  }

  get previousSibling(): Node | ChildNodePart | null {
    const { previousSibling } = this.#controlledNodes[0]!;

    if (!previousSibling) {
      return null;
    }

    return $partsByNodes.get(previousSibling) ?? previousSibling;
  }

  get nextSibling(): Node | ChildNodePart | null {
    const { nextSibling } = this.#controlledNodes.at(-1)!;

    if (!nextSibling) {
      return null;
    }

    return $partsByNodes.get(nextSibling) ?? nextSibling;
  }

  override commit(): void {
    const element = this.#element;

    const value = transformToNode(this.value);
    const marker = this.#controlledNodes[0]!;

    if (marker.parentNode !== element) {
      throw new Error('Element children were modified outside of the part.');
    }

    this.#controlledNodes
      .values()
      // Skipping the first node, which is the marker.
      // We'll remove it later.
      .drop(1)
      .forEach((node) => {
        element.removeChild(node);
      });

    if (value == null) {
      const newMarker = document.createTextNode('');
      this.#controlledNodes = [newMarker];
      element.replaceChild(newMarker, marker);
    } else {
      this.#controlledNodes =
        value instanceof DocumentFragment ? [...value.childNodes] : [value];

      element.replaceChild(value, marker);
    }
  }
}
