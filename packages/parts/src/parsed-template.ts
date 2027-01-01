import type { Hole, Template } from './template.ts';

/** A template as the browser's parser reads it, in an inert document. */
export type ParsedTemplate = Readonly<{
  /** The root element, or the fragment that holds several roots. */
  root: Element | DocumentFragment;
  /** For each hole its element, or for a place the empty comment in it. */
  nodes: readonly Node[];
}>;

const MARK = 'opastin:';
const COMMENT_MARK = `<!--${MARK}`;

const cache = new WeakMap<Template, ParsedTemplate>();

function isInsideElement(hole: Hole): boolean {
  return (
    hole.kind === 'content' ||
    (hole.kind === 'property' && hole.server === 'text')
  );
}

function markHoles({ chunks, holes }: Template): string {
  let html = chunks[0]!;

  for (const [index, hole] of holes.entries()) {
    if (hole.kind === 'place') {
      html += `${COMMENT_MARK}${index}-->`;
    } else {
      // The start tag has just ended before a hole for the element's content, so
      // the mark goes back into it.
      html = isInsideElement(hole)
        ? `${html.slice(0, -1)} ${MARK}${index}>`
        : `${html} ${MARK}${index}`;
    }

    html += chunks[index + 1]!;
  }

  return html;
}

/**
 * Turns the mark inside a text into an empty comment. In `title` and `textarea`,
 * the parser reads a comment as text.
 */
function extractMark(text: Text, nodes: Node[]): Comment | undefined {
  const start = text.data.indexOf(COMMENT_MARK);

  if (start < 0) {
    return undefined;
  }

  const mark = start > 0 ? text.splitText(start) : text;
  const end = mark.data.indexOf('-->');

  if (end + 3 < mark.length) {
    mark.splitText(end + 3);
  }

  const comment = document.createComment('');
  nodes[Number(mark.data.slice(COMMENT_MARK.length, end))] = comment;
  mark.replaceWith(comment);
  return comment;
}

/**
 * Removes the mark that the node has, and keeps the node of its hole.
 *
 * @returns The node from which the walk goes on.
 */
function collectMark(node: Node, nodes: Node[]): Node {
  if (node instanceof Element) {
    for (const name of node.getAttributeNames()) {
      if (name.startsWith(MARK)) {
        nodes[Number(name.slice(MARK.length))] = node;
        node.removeAttribute(name);
      }
    }
  } else if (node instanceof Text) {
    return extractMark(node, nodes) ?? node;
  } else if (node instanceof Comment && node.data.startsWith(MARK)) {
    nodes[Number(node.data.slice(MARK.length))] = node;
    node.data = '';
  }

  return node;
}

/** Parses a template once, and gives the same result each time. */
export function parseTemplate(template: Template): ParsedTemplate {
  let parsed = cache.get(template);

  if (!parsed) {
    const container = document.createElement('template');
    container.innerHTML = markHoles(template);
    // A getter, and the walk and the root read the same fragment.
    const { content } = container;
    const nodes: Node[] = [];
    const walker = document.createTreeWalker(content);

    while (walker.nextNode()) {
      walker.currentNode = collectMark(walker.currentNode, nodes);
    }

    // A getter, which reads the child nodes.
    const only = content.firstChild;
    parsed = {
      root: only instanceof Element && !only.nextSibling ? only : content,
      nodes,
    };
    cache.set(template, parsed);
  }

  return parsed;
}
