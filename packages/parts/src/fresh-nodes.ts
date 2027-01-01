import { parseTemplate } from './parsed-template.ts';
import { firstNode, lastNode, Place, type PlaceNodes } from './place.ts';
import type { TemplateNodes } from './template-nodes.ts';
import type { Template } from './template.ts';

type HolePath = Readonly<{
  /** The index among the child nodes, at each level from the root. */
  path: readonly number[];
  kind: 'element' | 'content' | 'place';
}>;

type Blueprint = Readonly<{
  root: Element | DocumentFragment;
  paths: readonly HolePath[];
  /** The holes of the places at the two ends of several roots, or -1. */
  firstPlace: number;
  lastPlace: number;
}>;

const cache = new WeakMap<Template, Blueprint>();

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

function createBlueprint(template: Template): Blueprint {
  const { root, nodes } = parseTemplate(template);
  const blueprint: Blueprint = {
    root,
    paths: template.holes.map(({ kind }, index) => ({
      path: findPath(root, nodes[index]!),
      kind: kind === 'content' || kind === 'place' ? kind : 'element',
    })),
    firstPlace: findPlace(nodes, root.firstChild),
    lastPlace: findPlace(nodes, root.lastChild),
  };
  cache.set(template, blueprint);
  return blueprint;
}

/**
 * New nodes of a template.
 *
 * A custom element in the template is upgraded before the caller gets it, so a
 * written property reaches its accessor. Its definition must come before this
 * call.
 */
export class FreshNodes implements TemplateNodes {
  readonly root: Element | DocumentFragment;
  readonly #holes: ReadonlyArray<Element | Place>;
  readonly #first: PlaceNodes;
  readonly #last: PlaceNodes;
  #index = 0;

  constructor(template: Template) {
    const blueprint = cache.get(template) ?? createBlueprint(template);
    // `cloneNode` would leave custom elements without their class, because the
    // template is in a document of its own.
    this.root = document.importNode(blueprint.root, true);
    // All holes are found before a part writes, because nodes that a part adds
    // would change the paths.
    this.#holes = blueprint.paths.map(({ path, kind }) => {
      let node: Node = this.root;

      for (const index of path) {
        node = node.firstChild!;

        for (let i = 0; i < index; i++) {
          node = node.nextSibling!;
        }
      }

      return kind === 'place'
        ? new Place(null, node as Comment)
        : kind === 'content'
          ? new Place(node as Element, null)
          : (node as Element);
    });

    if (this.root instanceof Element) {
      this.#first = this.root;
      this.#last = this.root;
    } else {
      this.#first = this.#holes[blueprint.firstPlace] ?? this.root.firstChild!;
      this.#last = this.#holes[blueprint.lastPlace] ?? this.root.lastChild!;
    }
  }

  get first(): ChildNode {
    return firstNode(this.#first);
  }

  get last(): ChildNode {
    return lastNode(this.#last);
  }

  element(): Element {
    return this.#next() as Element;
  }

  place(): Place {
    return this.#next() as Place;
  }

  #next(): Element | Place {
    const hole = this.#holes[this.#index]!;
    this.#index += 1;
    return hole;
  }
}
