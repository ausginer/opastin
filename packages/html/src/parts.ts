import { assert, type CustomElement, nothing } from './utils.js';

const noop = () => {};

export const PartType = {
  ATTRIBUTE: 1,
  CHILD: 2,
  PROPERTY: 3,
  BOOLEAN_ATTRIBUTE: 4,
  EVENT: 5,
  ELEMENT: 6,
} as const;

export type PartType = (typeof PartType)[keyof typeof PartType];

export type Part<T extends PartType = PartType, V = unknown> = Readonly<{
  type: T;
  host: ParentNode;
  set(value: V): void;
}>;

export type AttributePart = Part<typeof PartType.ATTRIBUTE, string>;

export type ChildPart = Part<
  typeof PartType.CHILD,
  Node | string | null | undefined | boolean | number | typeof nothing
>;

export type PropertyPart = Part<typeof PartType.PROPERTY>;

export type BooleanAttributePart = Part<
  typeof PartType.BOOLEAN_ATTRIBUTE,
  boolean
>;

export type EventPart = Part<typeof PartType.EVENT, EventListener>;

export type ElementPart = Part<typeof PartType.ELEMENT, Element>;

// eslint-disable-next-line @typescript-eslint/max-params
function createPart<T extends PartType, V>(
  type: T,
  host: ParentNode,
  setter: (value: V) => void = noop,
): Part<T, V> {
  return Object.freeze({
    type,
    host,
    set: setter,
  });
}

export function createAttributePart(base: Attr): AttributePart {
  return createPart(PartType.ATTRIBUTE, base.ownerElement!, (v) => {
    base.value = v;
  });
}

export function createChildPart(base: Comment): ChildPart {
  const host = base.parentNode!;
  let currentNodes: Node[] = [];

  return createPart(PartType.CHILD, host, (v) => {
    if (v === nothing) {
      return;
    }

    currentNodes.forEach((node) => host.removeChild(node));

    if (v == null) {
      return;
    }

    let newNodes: Node;

    if (v instanceof Node) {
      newNodes = v;
    } else {
      newNodes = document.createTextNode(String(v));
    }

    currentNodes =
      newNodes instanceof DocumentFragment
        ? Array.from(newNodes.childNodes)
        : [newNodes];

    base.after(newNodes);
  });
}

export function createPropertyPart(base: Attr): PropertyPart {
  const name = base.name.substring(1);
  const host = base.ownerElement as CustomElement;

  host.removeAttribute(base.name);
  return createPart(PartType.PROPERTY, host, (v) => {
    host[name] = v;
  });
}

export function createBooleanAttributePart(base: Attr): BooleanAttributePart {
  const name = base.name.substring(1);
  const host = base.ownerElement!;

  host.removeAttribute(base.name);
  return createPart(PartType.BOOLEAN_ATTRIBUTE, host, (v) => {
    if (v) {
      host.setAttribute(name, '');
    } else {
      host.removeAttribute(name);
    }
  });
}

export function createEventPart(base: Attr): EventPart {
  const name = base.name.substring(1);
  const host = base.ownerElement!;

  const listenerObject: EventListenerObject = {
    handleEvent(_: Event) {},
  };

  host.addEventListener(name, listenerObject);

  host.removeAttribute(base.name);
  return createPart(PartType.EVENT, host, (v) => {
    assert(typeof v === 'function', 'Event listener must be a function');
    listenerObject.handleEvent = v as EventListenerObject['handleEvent'];
  });
}

export function createElementPart(base: Attr): ElementPart {
  const host = base.ownerElement!;
  host.removeAttribute(base.name);
  return createPart(PartType.ELEMENT, host);
}
