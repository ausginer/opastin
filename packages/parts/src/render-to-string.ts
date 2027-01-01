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
 * template with its values, or the rows of a list.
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
  /<(?:pre|listing|textarea)(?:[\s/](?:"[^"]*"|'[^']*'|[^"'<>])*)?>$/iu;

type Output = {
  html: string;
  /**
   * The template's own HTML at the end, back to the last place or content. A start
   * tag never goes beyond it. The whole string isn't searched, because that would
   * make the time quadratic.
   */
  end: string;
};

/**
 * Adds HTML after a place or content, or from one. Only here can a line feed come
 * first in an element without being the first in the template, where the parser
 * drops it on both sides. So it is written twice.
 *
 * @param end - The template's own HTML at the end from now on.
 */
function append(output: Output, html: string, end: string): void {
  if (html) {
    if (html.startsWith('\n') && DROPS_LINE_FEED.test(output.end)) {
      output.html += '\n';
    }

    output.html += html;
    output.end = end;
  }
}

function appendText(output: Output, value: TextValue): void {
  append(output, escape(toText(value)), '');
}

function appendAttribute(
  output: Output,
  name: string,
  value: AttributeValue,
): void {
  const text = toAttribute(value);

  if (text !== null) {
    output.html += ` ${name}="${escape(text)}"`;
  }
}

function appendContent(output: Output, content: PlaceContent): void {
  if (content === null || typeof content !== 'object') {
    appendText(output, content);
  } else if ('template' in content) {
    appendTemplate(output, content);
  } else {
    for (const row of content) {
      appendTemplate(output, row);
    }
  }
}

/** @returns Whether the hole is in a start tag. */
function appendHole(output: Output, hole: Hole, value: unknown): boolean {
  if (hole.kind === 'content' || hole.kind === 'place') {
    appendContent(output, value as PlaceContent);
    return false;
  }

  if (hole.kind === 'attribute') {
    appendAttribute(output, hole.name, value as AttributeValue);
  } else if (hole.kind === 'property' && hole.server !== 'nothing') {
    if (hole.server === 'text') {
      appendText(output, value as TextValue);
      return false;
    }

    appendAttribute(output, hole.server.attribute, value as AttributeValue);
  }

  return true;
}

function appendTemplate(
  output: Output,
  { template: { chunks, holes }, values }: TemplateContent,
): void {
  append(output, chunks[0]!, chunks[0]!);

  for (const [index, hole] of holes.entries()) {
    const chunk = chunks[index + 1]!;

    if (appendHole(output, hole, values[index])) {
      output.html += chunk;
      output.end += chunk;
    } else {
      append(output, chunk, chunk);
    }
  }
}

/**
 * Renders a template with its values to HTML. It needs no DOM. The string has no
 * comment and no attribute for the framework, and the parser gives back the
 * exact value of each text and each attribute.
 *
 * The caller guarantees that no value contains a NUL character or a lone
 * surrogate, and that a URL in an attribute is safe: `javascript:` isn't filtered.
 */
export function renderToString(content: TemplateContent): string {
  const output = { html: '', end: '' };
  appendTemplate(output, content);
  return output.html;
}
