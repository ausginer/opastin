import type { AttributeHole, PropertyHole } from './template.ts';
import type { AttributeValue } from './values.ts';

/** What the server writes for an attribute or a property. */
export function getServerValue({
  Part,
  value,
}: AttributeHole | PropertyHole): AttributeValue {
  return 'toAttribute' in Part
    ? (Part.toAttribute as (value: unknown) => AttributeValue)(value)
    : (value as AttributeValue);
}
