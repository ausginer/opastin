import { Mismatch } from './mismatch.ts';
import type { PlaceNodes } from './place.ts';
import type { Group } from './template-nodes.ts';

function isText(node: ChildNode | null): node is Text {
  return node?.nodeType === Node.TEXT_NODE;
}

function mismatch(expected: string, found: ChildNode | null): never {
  throw new Mismatch(expected, found ? found.nodeName : 'nothing');
}

/**
 * The position of hydration in the server's nodes. One cursor goes through the
 * whole content of `host`, in document order, and every template, part and group
 * inside takes its nodes from it.
 *
 * ```ts
 * const cursor = new ServerCursor(host);
 * hydrateTheTemplateIn(cursor);
 * cursor.finish();
 * ```
 */
export class ServerCursor {
  readonly #host: Element;
  #parent: Node;
  #next: ChildNode | null;
  readonly #writes: Array<Readonly<{ element: Element; write: () => void }>> =
    [];

  constructor(host: Element) {
    this.#host = host;
    this.#parent = host;
    this.#next = host.firstChild;
  }

  /**
   * The server's node that comes next. At the start of a group, it is the group's
   * first node. A group that caught a {@link Mismatch} of its own replaces its
   * nodes from here on, and hydration goes on after the group that it returns.
   */
  get next(): ChildNode | null {
    return this.#next;
  }

  /**
   * Ends hydration: nothing may be left in the host. Only now are the properties
   * set that the server couldn't write, because a {@link Mismatch} may come until
   * here. An element that a repair has removed from the host gets none.
   */
  finish(): void {
    if (this.#next) {
      mismatch('the end', this.#next);
    }

    for (const { element, write } of this.#writes) {
      if (this.#host.contains(element)) {
        write();
      }
    }
  }

  /**
   * Takes an element and goes to its first child node.
   *
   * @internal
   */
  enter(localName: string): Element {
    // The field is written below.
    const element = this.#next;

    if (!(element instanceof Element) || element.localName !== localName) {
      mismatch(`<${localName}>`, element);
    }

    this.#parent = element;
    this.#next = element.firstChild;
    return element;
  }

  /**
   * Goes behind the element whose child nodes have all been taken.
   *
   * @internal
   */
  leave(): void {
    if (this.#next) {
      mismatch('the end of an element', this.#next);
    }

    this.#next = (this.#parent as Element).nextSibling;
    this.#parent = this.#parent.parentNode!;
  }

  /**
   * Takes all child nodes that are left in the element, whatever they are.
   *
   * @internal
   */
  skip(): void {
    this.#next = null;
  }

  /**
   * Takes a text. The parser joins neighboring texts into one node, and may split
   * a long one into several.
   *
   * @internal
   */
  text(text: string): PlaceNodes {
    const first = this.#next;
    let last = first;
    let length = 0;

    for (;;) {
      if (!isText(last)) {
        mismatch(JSON.stringify(text), last);
      }

      if (last.length > text.length - length) {
        last.splitText(text.length - length);
      }

      if (!text.startsWith(last.data, length)) {
        mismatch(JSON.stringify(text), last);
      }

      length += last.length;

      if (length === text.length) {
        this.#next = last.nextSibling;
        return first === last ? last : { first: first!, last };
      }

      last = last.nextSibling;
    }
  }

  /**
   * Takes a comment that the template has.
   *
   * @internal
   */
  comment(): ChildNode {
    // The field is written below.
    const comment = this.#next;

    if (comment?.nodeType !== Node.COMMENT_NODE) {
      mismatch('a comment', comment);
    }

    this.#next = comment.nextSibling;
    return comment;
  }

  /**
   * Marks an empty place here.
   *
   * @internal
   */
  empty(): Comment {
    const comment = document.createComment('');
    this.#parent.insertBefore(comment, this.#next);
    return comment;
  }

  /**
   * Hydrates a group and goes behind its last node, wherever a {@link Mismatch}
   * that the group repaired has left the cursor.
   *
   * @internal
   */
  group<T extends Group>(create: (cursor: ServerCursor) => T): T {
    // The group moves the cursor.
    const parent = this.#parent;
    const group = create(this);
    this.#parent = parent;
    this.#next = group.nodes.last.nextSibling;
    return group;
  }

  /**
   * Keeps a write that changes the element until the whole walk has succeeded.
   *
   * @internal
   */
  defer(element: Element, write: () => void): void {
    this.#writes.push({ element, write });
  }
}
