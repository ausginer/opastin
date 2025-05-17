import type { CustomElement } from './utils.js';

const $value = new WeakMap<Part, unknown>();

export abstract class Part {
  static batch(callback: () => void): void {
    requestAnimationFrame(() => {
      callback();
    });
  }

  #dirty = false;

  protected constructor(defaultValue: unknown) {
    $value.set(this, defaultValue);
  }

  get isCommitted(): boolean {
    return !this.#dirty;
  }

  get value(): unknown {
    return $value.get(this);
  }

  set value(value: unknown) {
    $value.set(this, value);
    this.#dirty = true;
  }

  commit(): void {
    this.#dirty = false;
  }
}

export class NodePart extends Part {
  readonly #node: Node;

  constructor(node: Node) {
    super(undefined);
    this.#node = node;
  }

  get node(): Node {
    return this.#node;
  }
}

export class AttributePart extends Part {
  readonly #qualifiedName: string;
  readonly #namespaceURI?: string;
  readonly #element: Element;

  constructor(element: Element, qualifiedName: string, namespace?: string) {
    super(element.getAttribute(qualifiedName));
    this.#element = element;
    this.#qualifiedName = qualifiedName;
    this.#namespaceURI = namespace;
  }

  get localName(): string {
    const name = this.#qualifiedName;
    const delimiterIndex = name.indexOf(':');
    return delimiterIndex >= 0
      ? name.substring(delimiterIndex, name.length - 1)
      : name;
  }

  get prefix(): string {
    const name = this.#qualifiedName;
    const delimiterIndex = name.indexOf(':');
    return delimiterIndex >= 0 ? name.substring(0, delimiterIndex) : name;
  }

  get namespaceURI(): string | undefined {
    return this.#namespaceURI;
  }

  override commit(): void {
    const value = $value.get(this);
    if (value == null) {
      this.#element.removeAttribute(this.#qualifiedName);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string
      this.#element.setAttribute(this.#qualifiedName, String(value));
    }
    super.commit();
  }
}

function intoNode(value: unknown) {
  if (Array.isArray(value)) {
    const fragment = document.createDocumentFragment();
    for (const item of value) {
      const node = intoNode(item);

      if (node != null) {
        fragment.append(node);
      }
    }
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
  readonly #previousSibling?: Node | ChildNodePart;
  readonly #nextSibling?: Node | ChildNodePart;

  #controlledNodes: readonly Node[];

  constructor(
    element: Element,
    previousSibling?: Node | ChildNodePart,
    nextSibling?: Node | ChildNodePart,
  ) {
    const node = document.createTextNode('{{}}');
    super(node);
    this.#element = element;
    this.#previousSibling = previousSibling;
    this.#nextSibling = nextSibling;
    this.#controlledNodes = [node];
  }

  get element(): Node {
    return this.#element;
  }

  get previousSibling(): Node | ChildNodePart | undefined {
    return this.#previousSibling;
  }

  get nextSibling(): Node | ChildNodePart | undefined {
    return this.#nextSibling;
  }

  override commit(): void {
    const element = this.#element;

    const value = intoNode($value.get(this));

    if (value == null) {
      this.#controlledNodes.forEach((node) => element.removeChild(node));
      this.#controlledNodes = [];
    } else {
      const previousSibling = this.#previousSibling;
      let node: Node | undefined;

      if (previousSibling instanceof Node) {
        node = previousSibling;
      } else if (previousSibling instanceof ChildNodePart) {
        node = previousSibling.#controlledNodes.at(-1);
      }

      element.insertBefore(value, node?.nextSibling ?? null);
    }
  }
}

export class PropertyPart extends Part {
  readonly #element: Element;
  readonly #propertyName: string;

  constructor(element: Element, propertyName: string, propertyValue?: unknown) {
    super(propertyValue);
    this.#element = element;
    this.#propertyName = propertyName;
  }

  get element(): Element {
    return this.#element;
  }

  get propertyName(): string {
    return this.#propertyName;
  }

  override commit(): void {
    (this.#element as CustomElement)[this.#propertyName] = $value.get(this);
    super.commit();
  }
}

export class EventListenerPart extends Part {
  readonly #element: Element;
  readonly #eventName: string;
  readonly #eventListener: EventListenerObject;

  constructor(element: Element, eventName: string) {
    const defaultEventListener = () => {};
    super(defaultEventListener);
    this.#element = element;
    this.#eventName = eventName;
    this.#eventListener = {
      handleEvent: defaultEventListener,
    };

    this.#element.addEventListener(eventName, this.#eventListener);
  }

  get element(): Element {
    return this.#element;
  }

  get eventName(): string {
    return this.#eventName;
  }

  override commit(): void {
    const value = $value.get(this);
    if (value == null) {
      this.#element.removeEventListener(this.#eventName, this.#eventListener);
    } else if (typeof value === 'function') {
      this.#eventListener.handleEvent =
        value as EventListenerObject['handleEvent'];
    } else {
      throw new TypeError('Event listener must be a function');
    }

    super.commit();
  }
}
