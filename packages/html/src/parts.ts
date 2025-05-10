import { assert, type CustomElement, nothing } from './utils.js';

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

export type AttributePart = Part<
  typeof PartType.ATTRIBUTE,
  string | typeof nothing
>;

export type ChildPart = Part<
  typeof PartType.CHILD,
  Node | string | null | undefined | boolean | number | typeof nothing
>;

export type PropertyPart = Part<typeof PartType.PROPERTY>;

export type BooleanAttributePart = Part<
  typeof PartType.BOOLEAN_ATTRIBUTE,
  boolean | typeof nothing
>;

export type EventPart = Part<
  typeof PartType.EVENT,
  EventListener | typeof nothing
>;

export type ElementPart = Part<typeof PartType.ELEMENT, Element>;

const { freeze } = Object;

export function createAttributePart(base: Attr): AttributePart {
  return freeze({
    type: PartType.ATTRIBUTE,
    host: base.ownerElement!,
    set(newValue) {
      if (newValue === nothing) {
        return;
      }

      base.value = newValue;
    },
  });
}

export function createChildPart(base: Comment): ChildPart {
  const host = base.parentNode!;
  let currentNodes: Node[] = [];

  return freeze({
    type: PartType.CHILD,
    host,
    set(newValue) {
      if (newValue === nothing) {
        return;
      }

      currentNodes.forEach((node) => host.removeChild(node));

      if (newValue == null) {
        return;
      }

      let newNodes: Node;

      if (newValue instanceof Node) {
        newNodes = newValue;
      } else {
        newNodes = document.createTextNode(String(newValue));
      }

      currentNodes =
        newNodes instanceof DocumentFragment
          ? Array.from(newNodes.childNodes)
          : [newNodes];

      base.after(newNodes);
    },
  });
}

export function createPropertyPart(base: Attr): PropertyPart {
  const name = base.name.substring(1);
  const host = base.ownerElement as CustomElement;

  host.removeAttribute(base.name);
  return freeze({
    type: PartType.PROPERTY,
    host,
    set(newValue) {
      if (newValue === nothing) {
        return;
      }

      host[name] = newValue;
    },
  });
}

export function createBooleanAttributePart(base: Attr): BooleanAttributePart {
  const name = base.name.substring(1);
  const host = base.ownerElement!;

  host.removeAttribute(base.name);

  return freeze({
    type: PartType.BOOLEAN_ATTRIBUTE,
    host,
    set(newValue) {
      if (newValue === nothing) {
        return;
      }

      if (newValue) {
        host.setAttribute(name, '');
      } else {
        host.removeAttribute(name);
      }
    },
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

  return freeze({
    type: PartType.EVENT,
    host,
    set(newValue) {
      if (newValue === nothing) {
        return;
      }

      assert(
        typeof newValue === 'function',
        'Event listener must be a function',
      );
      listenerObject.handleEvent =
        newValue as EventListenerObject['handleEvent'];
    },
  });
}

export function createElementPart(base: Attr): ElementPart {
  const host = base.ownerElement!;

  host.removeAttribute(base.name);

  return freeze({
    type: PartType.ELEMENT,
    host,
    set() {},
  });
}
