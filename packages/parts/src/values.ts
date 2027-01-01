/** A value that a place shows as text. Nothing and a boolean show no text. */
export type TextValue = string | number | boolean | null | undefined;

/**
 * An attribute's value. Nothing and `false` leave the attribute out, and `true`
 * writes it empty.
 */
export type AttributeValue = string | number | boolean | null | undefined;

export function toText(value: TextValue): string {
  return value == null || typeof value === 'boolean' ? '' : String(value);
}

export function toAttribute(value: AttributeValue): string | null {
  return value == null || value === false
    ? null
    : value === true
      ? ''
      : String(value);
}

/** Writes an attribute, or removes it. */
export function writeAttribute(
  element: Element,
  name: string,
  text: string | null,
): void {
  if (text === null) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, text);
  }
}
