import type { Hole, Template } from './template.ts';
import {
  toAttribute,
  toText,
  type AttributeValue,
  type TextValue,
} from './values.ts';

/** A template with its values. */
export type TemplateContent = Readonly<{
  template: Template;
  /**
   * One value for each hole, in the order of the holes:
   *
   * - for an attribute, an {@link AttributeValue};
   * - for a property, the value that the server writes as its attribute or text;
   * - for an element's content and for a place, a {@link PlaceContent};
   * - for a reference, anything. It is ignored.
   */
  values: readonly unknown[];
}>;

/**
 * What an element's content or a place holds on the server: text or nothing, a
 * template with its values, or the rows of a list. The template of a row has one
 * root element.
 */
export type PlaceContent =
  | TextValue
  | TemplateContent
  | readonly TemplateContent[];

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  // The parser reads a carriage return of the source as a line feed.
  '\r': '&#13;',
};

function escape(text: string): string {
  return text.replace(/[&<>"\r]/gu, (character) => ESCAPES[character]!);
}

// The start tag of an element whose first line feed the parser drops.
const DROPS_LINE_FEED =
  /<(?:pre|listing|textarea)(?:\s(?:"[^"]*"|'[^']*'|[^"'>])*)?>$/iu;

/**
 * Adds HTML after a hole or from one. Only here can a line feed come first in an
 * element without being the first in the template, where the parser drops it on
 * both sides. So it is written twice.
 */
function append(html: string, next: string): string {
  return next.startsWith('\n') && DROPS_LINE_FEED.test(html)
    ? `${html}\n${next}`
    : html + next;
}

function appendAttribute(
  html: string,
  name: string,
  value: AttributeValue,
): string {
  const text = toAttribute(value);
  return text === null ? html : `${html} ${name}="${escape(text)}"`;
}

function appendContent(html: string, content: PlaceContent): string {
  if (content === null || typeof content !== 'object') {
    return append(html, escape(toText(content)));
  }

  return 'template' in content
    ? appendTemplate(html, content)
    : content.reduce(appendTemplate, html);
}

function appendHole(html: string, hole: Hole, value: unknown): string {
  if (hole.kind === 'attribute') {
    return appendAttribute(html, hole.name, value as AttributeValue);
  }

  if (hole.kind === 'property') {
    if (hole.server === 'nothing') {
      return html;
    }

    return hole.server === 'text'
      ? append(html, escape(toText(value as TextValue)))
      : appendAttribute(html, hole.server.attribute, value as AttributeValue);
  }

  return hole.kind === 'ref'
    ? html
    : appendContent(html, value as PlaceContent);
}

function appendTemplate(
  html: string,
  { template: { chunks, holes }, values }: TemplateContent,
): string {
  let result = append(html, chunks[0]!);

  for (const [index, hole] of holes.entries()) {
    result = append(
      appendHole(result, hole, values[index]),
      chunks[index + 1]!,
    );
  }

  return result;
}

/**
 * Renders a template with its values to HTML. It needs no DOM. The string has no
 * comment and no attribute for the framework, and the parser gives back the
 * exact value of each text and each attribute.
 *
 * The caller guarantees that no value contains a NUL character and that a URL in
 * an attribute is safe: `javascript:` isn't filtered.
 */
export function renderToString(content: TemplateContent): string {
  return appendTemplate('', content);
}
