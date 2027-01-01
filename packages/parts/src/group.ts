import { getBlueprint } from './blueprint.ts';
import { OrderedWriter } from './ordered-writer.ts';
import {
  firstNode,
  lastNode,
  Place,
  removeNodes,
  type NodeRange,
  type PlaceNodes,
} from './place.ts';
import type { Created, Hole, Part, Template } from './template.ts';

/**
 * The nodes of a template in the document, with the parts that write them. It is
 * inserted, moved and removed as a whole.
 */
export type Group<H extends readonly Hole[] = readonly Hole[]> = Created<H> &
  Readonly<{
    /**
     * Writes every value, in the order of the holes.
     *
     * @param template - From the same literal as the one that the group was made of.
     */
    write(template: Template<H>): void;
    /** Inserts the nodes, or moves them, before a child of the parent or at its end. */
    insert(parent: Node, before?: Node | null): void;
  }> &
  // Removes the nodes, and then ends the groups inside and the parts.
  Disposable;

/** A group as the modules of the package see it. */
export class TemplateGroup
  extends OrderedWriter<Template>
  implements NodeRange
{
  /** For a hole that is the element itself, the element. */
  readonly parts: unknown[] = [];
  #template: Template;
  #root: Element | null = null;
  #first: PlaceNodes | undefined;
  #last: PlaceNodes | undefined;
  /** Holds several new roots until they are inserted, and is empty then. */
  #fragment: DocumentFragment | null = null;
  #cleanups: Array<() => void> | undefined;

  constructor(template: Template) {
    super();
    this.#template = template;
  }

  get template(): Template {
    return this.#template;
  }

  get root(): Element | null {
    return this.#root;
  }

  get first(): ChildNode {
    return firstNode(this.#first!);
  }

  get last(): ChildNode {
    return lastNode(this.#last!);
  }

  /** Takes the server's nodes. Their parts are in {@link parts} already. */
  adopt(root: Element | null, first: PlaceNodes, last: PlaceNodes): void {
    this.#root = root;
    this.#first = first;
    this.#last = last;
  }

  /**
   * Makes new nodes, and writes the values. When that throws, everything that it has
   * made has ended.
   *
   * A custom element is upgraded before a part writes to it, when it is defined before
   * this call.
   */
  create(): void {
    const { holes } = this.#template;
    const { root, paths, firstPlace, lastPlace } = getBlueprint(this.#template);
    // `cloneNode` would leave custom elements without their class, because the
    // template is in a document of its own.
    const copy = document.importNode(root, true);
    // All holes are found before a part writes, because nodes that a part adds
    // would change the paths.
    const targets = paths.map((path, index) => {
      let node: Node = copy;

      for (const position of path) {
        node = node.firstChild!;

        for (let i = 0; i < position; i++) {
          node = node.nextSibling!;
        }
      }

      const { kind } = holes[index]!;
      return kind !== 'content' && kind !== 'list'
        ? (node as Element)
        : node instanceof Element
          ? new Place(node, null)
          : new Place(null, node as Comment);
    });

    if (copy instanceof Element) {
      this.adopt(copy, copy, copy);
    } else {
      this.#fragment = copy;
      this.adopt(
        null,
        targets[firstPlace] ?? copy.firstChild!,
        targets[lastPlace] ?? copy.lastChild!,
      );
    }

    try {
      for (let index = 0; index < holes.length; index++) {
        const hole = holes[index]!;
        const target = targets[index]!;

        if (hole.kind === 'element') {
          this.parts.push(target);
        } else {
          const part: Part<unknown> = new hole.Part(target as any, hole as any);
          this.parts.push(part);
          part.write(hole.value);
        }
      }

      this.setUp();
    } catch (error) {
      this.finish();
      throw error;
    }
  }

  /** Runs the functions that want the parts. */
  setUp(): void {
    for (const run of this.#template.setups) {
      const cleanup = run(this);

      if (cleanup) {
        (this.#cleanups ??= []).push(cleanup);
      }
    }
  }

  insert(parent: Node, before: Node | null = null): void {
    if (this.#fragment?.firstChild) {
      parent.insertBefore(this.#fragment, before);
      return;
    }

    // Getters, and a move changes the neighbors.
    const { first, last } = this;
    let node = first;

    while (node !== last) {
      const next = node.nextSibling!;
      parent.insertBefore(node, before);
      node = next;
    }

    parent.insertBefore(last, before);
  }

  /** The new nodes as one, for a place that inserts them. */
  get inserted(): Node {
    return this.#fragment ?? this.#root!;
  }

  [Symbol.dispose](): void {
    if (!this.isEnded) {
      removeNodes(this.first, this.last);
      this.finish();
    }
  }

  protected override apply(template: Template): void {
    this.#template = template;

    const { holes } = template;

    for (let index = 0; index < holes.length; index++) {
      if (this.isEnded) {
        return;
      }

      const hole = holes[index]!;

      if (hole.kind !== 'element') {
        (this.parts[index] as Part<unknown>).write(hole.value);
      }
    }
  }

  protected override end(): void {
    const { parts } = this;

    for (let index = 0; index < parts.length; index++) {
      if (this.#template.holes[index]!.kind !== 'element') {
        (parts[index] as Part<unknown>)[Symbol.dispose]?.();
      }
    }

    for (const cleanup of this.#cleanups ?? []) {
      cleanup();
    }
  }
}

export function createGroup(template: Template): TemplateGroup {
  const group = new TemplateGroup(template);
  group.create();
  return group;
}

/**
 * Makes new nodes of a template.
 *
 * ```ts
 * const group = create(item(tea));
 * group.insert(list);
 *
 * const [state, name, count] = group.parts;
 * count.write(4);
 * group.write(item(otherTea));
 * ```
 *
 * When it throws, everything that it has made has ended. The custom elements of the
 * template are defined before the call.
 */
export function create<H extends readonly Hole[]>(
  template: Template<H>,
): Group<H> {
  return createGroup(template) as unknown as Group<H>;
}
