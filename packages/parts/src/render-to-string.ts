import { getServerValue } from './server-value.ts';
import {
  TemplateValue,
  type Content,
  type Hole,
  type Template,
} from './template.ts';
import {
  toAttribute,
  toText,
  type AttributeValue,
  type TextValue,
} from './values.ts';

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

function appendContent(output: Output, content: Content): void {
  if (content instanceof TemplateValue) {
    appendTemplate(output, content);
  } else {
    appendText(output, content);
  }
}

/** @returns Whether the hole is in a start tag. */
function appendHole(output: Output, hole: Hole): boolean {
  if (hole.kind === 'content') {
    appendContent(output, hole.value);
    return false;
  }

  if (hole.kind === 'list') {
    for (const row of hole.value) {
      appendTemplate(output, row);
    }

    return false;
  }

  if (hole.kind === 'attribute') {
    appendAttribute(output, hole.name, getServerValue(hole));
  } else if (hole.kind === 'property') {
    if (hole.text) {
      appendText(output, getServerValue(hole));
      return false;
    }

    if (hole.attribute !== undefined) {
      appendAttribute(output, hole.attribute, getServerValue(hole));
    }
  }

  return true;
}

function appendTemplate(output: Output, { chunks, holes }: Template): void {
  append(output, chunks[0]!, chunks[0]!);

  for (const [index, hole] of holes.entries()) {
    const chunk = chunks[index + 1]!;

    if (appendHole(output, hole)) {
      output.html += chunk;
      output.end += chunk;
    } else {
      append(output, chunk, chunk);
    }
  }
}

/**
 * Renders a template to HTML. It needs no DOM. The string has no comment and no
 * attribute for the framework, and the parser gives back the exact value of each text
 * and each attribute.
 *
 * The caller guarantees that no value contains a NUL character or a lone
 * surrogate, and that a URL in an attribute is safe: `javascript:` isn't filtered.
 */
export function renderToString(template: Template): string {
  const output = { html: '', end: '' };
  appendTemplate(output, template);
  return output.html;
}
