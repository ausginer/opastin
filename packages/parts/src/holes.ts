import { AttributePart } from './attribute-part.ts';
import { ContentPart } from './content-part.ts';
import { ListPart } from './list-part.ts';
import { PropertyPart } from './property-part.ts';
import type {
  AttributeHole,
  Content,
  ContentHole,
  ElementHole,
  ListHole,
  Part,
  PartClass,
  PropertyHole,
  Row,
  ServerForm,
  UnwrittenProperty,
  WrittenProperty,
} from './template.ts';
import type { AttributeValue } from './values.ts';

const ELEMENT: ElementHole = { kind: 'element' };
const UNWRITTEN: UnwrittenProperty = {};

/**
 * An attribute's whole value.
 *
 * @param type - A class of your own that writes the value. When an attribute can't take
 *   the value as it is, the class has a static `toAttribute`.
 */
export function attribute(
  name: string,
  value: AttributeValue,
): AttributeHole<AttributeValue>;
export function attribute<V, P extends Part<V>>(
  name: string,
  value: V,
  type: PartClass<V, P> & ServerForm<V>,
): AttributeHole<V, P>;
export function attribute(
  name: string,
  value: unknown,
  type: PartClass<any> = AttributePart,
): AttributeHole {
  return { kind: 'attribute', name, value, Part: type };
}

/**
 * A property of an element, such as `value` of an `input`:
 *
 * ```ts
 * property('value', text, { attribute: 'value', editable: true });
 * ```
 *
 * @param options - What the server writes for the property, and whether the user can
 *   change it.
 * @param type - A class of your own that writes the value. When the server writes the
 *   property and an attribute can't take the value as it is, the class has a static
 *   `toAttribute`. When the user can change the property, the class compares a value
 *   with the element before it writes.
 */
export function property<V>(
  name: string,
  value: V,
  options?: UnwrittenProperty,
): PropertyHole<V>;
export function property(
  name: string,
  value: AttributeValue,
  options: WrittenProperty,
): PropertyHole<AttributeValue>;
export function property<V, P extends Part<V>>(
  name: string,
  value: V,
  options: UnwrittenProperty,
  type: PartClass<V, P>,
): PropertyHole<V, P>;
export function property<V, P extends Part<V>>(
  name: string,
  value: V,
  options: WrittenProperty,
  type: PartClass<V, P> & ServerForm<V>,
): PropertyHole<V, P>;
export function property(
  name: string,
  value: unknown,
  {
    attribute: attributeName,
    editable,
    text,
  }: UnwrittenProperty | WrittenProperty = UNWRITTEN,
  type: PartClass<any> = PropertyPart,
): PropertyHole {
  return {
    kind: 'property',
    name,
    value,
    attribute: attributeName,
    text,
    editable,
    Part: type,
  };
}

/**
 * Nothing, text or a template, as the whole content of an element or among other
 * nodes. It can change between them.
 */
export function content(value: Content): ContentHole {
  return { kind: 'content', value, Part: ContentPart };
}

/**
 * A list, as the whole content of an element or among other nodes. A row whose key
 * stays keeps its elements, and the fewest possible rows move.
 *
 * A row that is the same object as in the last write isn't compared. So a caller can
 * keep the templates of the rows that didn't change.
 *
 * @param rows - Each from `keyed`. No two have the same key.
 */
export function list(rows: readonly Row[]): ListHole {
  return { kind: 'list', value: rows, Part: ListPart };
}

/** The element itself. Its part is the element, and the server writes nothing. */
export function element<E extends Element = Element>(): ElementHole<E> {
  return ELEMENT as ElementHole<E>;
}
