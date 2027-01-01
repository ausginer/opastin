import type { Hole, Template } from './template.ts';

/** A literal as the browser's parser reads it, in an inert document. */
export type Blueprint = Readonly<{
  /** The root element, or the fragment that holds several roots. */
  root: Element | DocumentFragment;
  /**
   * For each hole its element, or the empty comment of a place among other nodes. For
   * a place that is the whole content of an element, it is that element.
   */
  nodes: readonly Node[];
  /** For each hole the index among the child nodes, at each level from the root. */
  paths: ReadonlyArray<readonly number[]>;
  /** The holes of the places at the two ends of several roots, or -1. */
  firstPlace: number;
  lastPlace: number;
}>;

const MARK = 'opastin:';
const COMMENT_MARK = `<!--${MARK}`;

const cache = new WeakMap<TemplateStringsArray, Blueprint>();

function isInStartTag(hole: Hole): boolean {
  return (
    hole.kind === 'attribute' ||
    hole.kind === 'element' ||
    (hole.kind === 'property' && !hole.text)
  );
}

function markHoles({ chunks, holes }: Template): string {
  let html = chunks[0]!;

  for (const [index, hole] of holes.entries()) {
    html += isInStartTag(hole)
      ? ` ${MARK}${index}`
      : `${COMMENT_MARK}${index}-->`;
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

function findPath(root: Node, node: Node): number[] {
  const path: number[] = [];

  for (let current = node; current !== root; current = current.parentNode!) {
    let index = 0;

    for (
      let sibling = current.previousSibling;
      sibling;
      sibling = sibling.previousSibling
    ) {
      index += 1;
    }

    path.unshift(index);
  }

  return path;
}

function findPlace(nodes: readonly Node[], node: Node | null): number {
  return node instanceof Comment ? nodes.indexOf(node) : -1;
}

/** Parses a literal once, and gives the same result each time. */
export function getBlueprint(template: Template): Blueprint {
  let blueprint = cache.get(template.chunks);

  if (!blueprint) {
    const container = document.createElement('template');
    container.innerHTML = markHoles(template);
    // A getter, and the walk and the root read the same fragment.
    const { content } = container;
    const nodes: Node[] = [];
    const walker = document.createTreeWalker(content);

    while (walker.nextNode()) {
      walker.currentNode = collectMark(walker.currentNode, nodes);
    }

    for (const [index, node] of nodes.entries()) {
      // A getter, and the comment leaves its parent below.
      const { parentNode } = node;

      if (
        node instanceof Comment &&
        parentNode instanceof Element &&
        !node.previousSibling &&
        !node.nextSibling
      ) {
        nodes[index] = parentNode;
        node.remove();
      }
    }

    // A getter, which reads the child nodes.
    const only = content.firstChild;
    const root = only instanceof Element && !only.nextSibling ? only : content;
    blueprint = {
      root,
      nodes,
      paths: nodes.map((node) => findPath(root, node)),
      firstPlace: findPlace(nodes, root.firstChild),
      lastPlace: findPlace(nodes, root.lastChild),
    };
    cache.set(template.chunks, blueprint);
  }

  return blueprint;
}
