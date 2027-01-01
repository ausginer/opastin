import type { PropertyHole } from '../../src/index.ts';

/** A hole without its value, so that a test can list a literal beside its values. */
export type HoleKind =
  | Readonly<{ kind: 'attribute'; name: string }>
  | (Readonly<{ kind: 'property' }> &
      Pick<PropertyHole, 'name'> &
      Partial<Pick<PropertyHole, 'attribute' | 'text' | 'editable'>>)
  | Readonly<{ kind: 'content' }>
  // The same hole of the package, among other nodes.
  | Readonly<{ kind: 'place' }>
  | Readonly<{ kind: 'element' }>;

export type PropertyKind = Extract<HoleKind, { kind: 'property' }>;

export const CONTENT: HoleKind = { kind: 'content' };
export const PLACE: HoleKind = { kind: 'place' };
export const REF: HoleKind = { kind: 'element' };

/** `value` of an `input`, which the user can change. */
export const INPUT_VALUE: PropertyKind = {
  kind: 'property',
  name: 'value',
  attribute: 'value',
  editable: true,
};

export const CHECKED: PropertyKind = {
  kind: 'property',
  name: 'checked',
  attribute: 'checked',
  editable: true,
};

/** `value` of a `textarea`, which the server writes as its text. */
export const TEXTAREA_VALUE: PropertyKind = {
  kind: 'property',
  name: 'value',
  text: true,
  editable: true,
};

export function attribute(name: string): HoleKind {
  return { kind: 'attribute', name };
}

/** A property that HTML can't express. */
export function unwritten(name: string): PropertyKind {
  return { kind: 'property', name };
}
