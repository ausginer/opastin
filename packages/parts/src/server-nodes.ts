import { parseTemplate, type ParsedTemplate } from './parsed-template.ts';
import { firstNode, lastNode, Place, type PlaceNodes } from './place.ts';
import type { ServerCursor } from './server-cursor.ts';
import type { TemplateNodes } from './template-nodes.ts';
import type { Template } from './template.ts';

/**
 * The server's nodes of a template, which hydration finds while it compares them
 * with the template. They throw a `Mismatch` when the two differ.
 *
 * The position after a place is known only when its part has taken its nodes. So
 * the caller hydrates the part of each hole before it asks for the next hole, and
 * calls {@link end} after the last one.
 *
 * Static attributes and attributes that the template doesn't name aren't compared.
 * Custom elements in the host must be defined before hydration.
 */
export class ServerNodes implements TemplateNodes {
  readonly #template: ParsedTemplate;
  readonly #cursor: ServerCursor;
  /** The template's node that was compared last. */
  #current: Node;
  /** The server's element that was entered last. */
  #element: Element | null = null;
  #index = 0;
  #first: PlaceNodes | undefined;
  #last: PlaceNodes | undefined;

  constructor(template: Template, cursor: ServerCursor) {
    this.#template = parseTemplate(template);
    this.#cursor = cursor;
    this.#current = this.#template.root;

    if (this.#current instanceof Element) {
      this.#compare(this.#current);
    }
  }

  get root(): Element | null {
    return this.#template.root instanceof Element
      ? (this.first as Element)
      : null;
  }

  get first(): ChildNode {
    return firstNode(this.#first!);
  }

  get last(): ChildNode {
    return lastNode(this.#last!);
  }

  element(): Element {
    this.#advance(this.#template.nodes[this.#index]!);
    this.#index += 1;
    return this.#element!;
  }

  place(): Place {
    const node = this.#template.nodes[this.#index]!;
    this.#advance(node);
    this.#index += 1;

    if (node instanceof Element) {
      return new Place(this.#element, null);
    }

    const place = new Place(null, null);
    this.#markEnds(node, place);
    return place;
  }

  /** Compares what comes after the last hole. */
  end(): void {
    this.#advance(null);
  }

  /**
   * Compares the nodes up to the next hole, or up to the end, in document order.
   * An element is entered when it is compared, and left after its last child.
   */
  #advance(target: Node | null): void {
    while (this.#current !== target) {
      let next: Node | null = this.#current.firstChild;

      while (!next) {
        if (this.#current instanceof Element) {
          this.#cursor.leave();
        }

        if (this.#current === this.#template.root) {
          return;
        }

        next = this.#current.nextSibling;

        if (!next) {
          this.#current = this.#current.parentNode!;
        }
      }

      this.#current = next;

      if (next !== target || next instanceof Element) {
        this.#compare(next);
      }
    }
  }

  #compare(node: Node): void {
    if (node instanceof Element) {
      this.#element = this.#cursor.enter(node.localName);
      this.#markEnds(node, this.#element);
    } else {
      this.#markEnds(
        node,
        node instanceof Text
          ? this.#cursor.text(node.data)
          : this.#cursor.comment(),
      );
    }
  }

  /** Keeps the first and the last of the roots. */
  #markEnds(node: Node, nodes: PlaceNodes): void {
    const { root } = this.#template;

    if (root instanceof Element ? node === root : node.parentNode === root) {
      this.#first ??= nodes;
      this.#last = nodes;
    }
  }
}
