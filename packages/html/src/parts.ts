import type { Signal } from '@preact/signals-core';
import type { TemplateResult } from './html.js';
import {
  assert,
  type CustomElement,
  type MaybeSignal,
  type nothing,
} from './utils.js';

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

export type PartValue<P extends Part> =
  P extends Part<PartType, infer V> ? V : never;

export type StripExternalValueTypes<T> = Exclude<
  T,
  Signal | TemplateResult | readonly TemplateResult[] | typeof nothing
>;

export type SetterCreator<P extends Part> = (
  set: (newValue: StripExternalValueTypes<PartValue<P>>) => void,
) => (this: P, newValue: PartValue<P>) => void;

export type AttributePartValue = MaybeSignal<string | typeof nothing>;

export type AttributePart = Part<typeof PartType.ATTRIBUTE, AttributePartValue>;

export type ChildPartValue = MaybeSignal<
  | TemplateResult
  | readonly TemplateResult[]
  | Node
  | string
  | null
  | undefined
  | boolean
  | number
  | typeof nothing
>;

export type ChildPart = Part<typeof PartType.CHILD, ChildPartValue>;

export type PropertyPart = Part<typeof PartType.PROPERTY>;

export type BooleanAttributePartValue = MaybeSignal<boolean | typeof nothing>;

export type BooleanAttributePart = Part<
  typeof PartType.BOOLEAN_ATTRIBUTE,
  BooleanAttributePartValue
>;

export type EventPartValue = MaybeSignal<EventListener | typeof nothing>;

export type EventPart = Part<typeof PartType.EVENT, EventPartValue>;

export type ElementPart = Part<typeof PartType.ELEMENT, never>;

const { freeze } = Object;

export function createAttributePart(
  base: Attr,
  createSetter: SetterCreator<AttributePart>,
): AttributePart {
  return freeze({
    type: PartType.ATTRIBUTE,
    host: base.ownerElement!,
    set: createSetter((newValue) => {
      base.value = newValue;
    }),
  });
}

export function createChildPart(
  base: Comment,
  createSetter: SetterCreator<ChildPart>,
): ChildPart {
  const host = base.parentNode!;
  let currentNodes: Node[] = [];

  return freeze({
    type: PartType.CHILD,
    host,
    set: createSetter((newValue) => {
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
    }),
  });
}

export function createPropertyPart(
  base: Attr,
  createSetter: SetterCreator<PropertyPart>,
): PropertyPart {
  const name = base.name.substring(1);
  const host = base.ownerElement as CustomElement;

  host.removeAttribute(base.name);
  return freeze({
    type: PartType.PROPERTY,
    host,
    set: createSetter((newValue) => {
      host[name] = newValue;
    }),
  });
}

export function createBooleanAttributePart(
  base: Attr,
  createSetter: SetterCreator<BooleanAttributePart>,
): BooleanAttributePart {
  const name = base.name.substring(1);
  const host = base.ownerElement!;

  host.removeAttribute(base.name);

  return freeze({
    type: PartType.BOOLEAN_ATTRIBUTE,
    host,
    set: createSetter((newValue) => {
      if (newValue) {
        host.setAttribute(name, '');
      } else {
        host.removeAttribute(name);
      }
    }),
  });
}

export function createEventPart(
  base: Attr,
  createSetter: SetterCreator<EventPart>,
): EventPart {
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
    set: createSetter((newValue) => {
      assert(
        typeof newValue === 'function',
        'Event listener must be a function',
      );
      listenerObject.handleEvent =
        newValue as EventListenerObject['handleEvent'];
    }),
  });
}

export function createElementPart(
  base: Attr,
  createSetter: SetterCreator<ElementPart>,
): ElementPart {
  const host = base.ownerElement!;

  host.removeAttribute(base.name);

  return freeze({
    type: PartType.ELEMENT,
    host,
    set: createSetter(() => {}),
  });
}
