import type {
  AttributeHole,
  ContentHole,
  PlaceHole,
  PropertyHole,
  RefHole,
} from '../../src/index.ts';

export const CONTENT: ContentHole = { kind: 'content' };
export const PLACE: PlaceHole = { kind: 'place' };
export const REF: RefHole = { kind: 'ref' };

/** `value` of an `input`, which the user can change. */
export const INPUT_VALUE: PropertyHole = {
  kind: 'property',
  name: 'value',
  server: { attribute: 'value' },
  editable: true,
};

export const CHECKED: PropertyHole = {
  kind: 'property',
  name: 'checked',
  server: { attribute: 'checked' },
  editable: true,
};

/** `value` of a `textarea`, which the server writes as its text. */
export const TEXTAREA_VALUE: PropertyHole = {
  kind: 'property',
  name: 'value',
  server: 'text',
  editable: true,
};

export function attribute(name: string): AttributeHole {
  return { kind: 'attribute', name };
}

/** A property that HTML can't express. */
export function unwritten(name: string): PropertyHole {
  return { kind: 'property', name, server: 'nothing' };
}
