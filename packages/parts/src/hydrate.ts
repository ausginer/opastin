import { getBlueprint } from './blueprint.ts';
import { TemplateGroup, type Group } from './group.ts';
import { Mismatch, type Difference } from './mismatch.ts';
import { Place, type PlaceNodes } from './place.ts';
import { getServerValue } from './server-value.ts';
import {
  TemplateValue,
  type Template,
  type AttributeHole,
  type Hole,
  type PropertyHole,
  type Row,
} from './template.ts';
import { toAttribute, toText, writeAttribute } from './values.ts';

function isText(node: ChildNode | null): node is Text {
  return node?.nodeType === Node.TEXT_NODE;
}

function mismatch(expected: string, found: ChildNode | null): never {
  throw new Mismatch(expected, found ? found.nodeName : 'nothing');
}

/** What waits for the end of the walk, because a {@link Mismatch} may come until then. */
type Step = Readonly<{
  /** What the caller is told. */
  difference?: Difference;
  /** Makes new nodes, and changes nothing in the page. */
  prepare?: () => void;
  /** Changes the page. */
  run?: () => void;
  /** Puts the server's element back. */
  undo?: () => void;
  /** Gives a property that keeps the user's value the one of the template. */
  reset?: () => void;
}>;

/**
 * Goes through the server's nodes of a host in document order, and compares them with
 * a template. Each part is made when its nodes are known.
 *
 * Until {@link finish}, no element changes. Only a text that the parser joined is split,
 * and an empty place is marked.
 */
class Walk {
  #parent: Node;
  #next: ChildNode | null;
  #steps: Step[] = [];
  /** Every group that took the server's nodes, from the inside out. */
  readonly #groups: TemplateGroup[] = [];
  #isInRow = false;
  /** How often something differed. */
  #differenceCount = 0;

  constructor(host: Element | ShadowRoot) {
    this.#parent = host;
    this.#next = host.firstChild;
  }

  /** Takes the nodes of the template, which are everything in the host. */
  start(template: Template): TemplateGroup {
    const group = this.#group(template);

    if (this.#next) {
      mismatch('the end', this.#next);
    }

    return group;
  }

  /** Makes every change that waited, and tells the caller of each difference. */
  finish(report: (difference: Difference) => void): void {
    try {
      // New nodes come first, because their elements can throw.
      for (const { prepare } of this.#steps) {
        prepare?.();
      }

      for (const { run } of this.#steps) {
        run?.();
      }

      // Nobody has a part before, so no step overwrites a later write.
      for (const group of this.#groups) {
        group.setUp();
      }

      for (const { difference } of this.#steps) {
        if (difference) {
          report(difference);
        }
      }
    } catch (error) {
      for (const { undo } of this.#steps) {
        undo?.();
      }

      throw error;
    }
  }

  /** Ends every group that it has made since there were `count` of them. */
  end(count = 0): void {
    for (const group of this.#groups.splice(count)) {
      group.finish();
    }
  }

  /**
   * Takes the nodes of a template. When they differ, the template is made again and
   * replaces its element. Without one root element, nothing tells which of the
   * server's nodes belong to it, so the template outside is made again.
   */
  #group(template: Template): TemplateGroup {
    // The walk changes them.
    const parent = this.#parent;
    const start = this.#next;
    const stepCount = this.#steps.length;
    const groupCount = this.#groups.length;
    const group = new TemplateGroup(template);

    try {
      this.#compareTemplate(group);
      this.#groups.push(group);
      return group;
    } catch (error) {
      group.finish();
      this.end(groupCount);

      if (
        !(error instanceof Mismatch) ||
        !(start instanceof Element) ||
        !(getBlueprint(template).root instanceof Element)
      ) {
        throw error;
      }

      this.#steps.length = stepCount;
      this.#parent = parent;
      this.#next = start.nextSibling;
      return this.#remake(template, start, error);
    }
  }

  #remake(template: Template, old: Element, reason: Mismatch): TemplateGroup {
    const group = new TemplateGroup(template);
    this.#differenceCount += 1;
    this.#steps.push({
      difference: {
        kind: 'remade',
        get element() {
          return group.root!;
        },
        reason,
      },
      prepare() {
        group.create();
      },
      run() {
        old.replaceWith(group.root!);
      },
      undo() {
        group.root?.replaceWith(old);
        group.finish();
      },
    });
    return group;
  }

  #compareTemplate(group: TemplateGroup): void {
    const { root, nodes } = getBlueprint(group.template);
    /** The template's node that was compared last. */
    let current: Node = root;
    /** The server's element that was entered last. */
    let element: Element | null = null;
    let first: PlaceNodes | undefined;
    let last: PlaceNodes | undefined;

    /** Keeps the first and the last of the roots. */
    const markEnds = (node: Node, found: PlaceNodes) => {
      if (node === root || node.parentNode === root) {
        // For one root element, its child nodes don't count.
        if (root instanceof Element && node !== root) {
          return;
        }

        first ??= found;
        last = found;
      }
    };

    const compare = (node: Node) => {
      if (node instanceof Element) {
        element = this.#enter(node.localName);
        markEnds(node, element);
      } else {
        markEnds(
          node,
          node instanceof Text ? this.#text(node.data) : this.#comment(),
        );
      }
    };

    /**
     * Compares the nodes up to the next hole, or up to the end, in document order.
     * An element is entered when it is compared, and left after its last child.
     */
    const advance = (target: Node | null) => {
      while (current !== target) {
        let next: Node | null = current.firstChild;

        while (!next) {
          if (current instanceof Element) {
            this.#leave();
          }

          if (current === root) {
            return;
          }

          next = current.nextSibling;

          if (!next) {
            current = current.parentNode!;
          }
        }

        current = next;

        if (next !== target || next instanceof Element) {
          compare(next);
        }
      }
    };

    if (root instanceof Element) {
      compare(root);
    }

    const { holes } = group.template;

    for (let index = 0; index < holes.length; index++) {
      const hole = holes[index]!;
      const node = nodes[index]!;
      advance(node);

      if (hole.kind === 'content' || hole.kind === 'list') {
        const place = new Place(node instanceof Element ? element : null, null);

        if (!place.element) {
          markEnds(node, place);
        }

        group.parts.push(
          hole.kind === 'list'
            ? new hole.Part(
                place,
                hole,
                hole.value,
                this.#rows(hole.value, place),
              )
            : this.#content(hole, place),
        );
      } else {
        group.parts.push(this.#elementHole(hole, element!));
      }
    }

    advance(null);
    group.adopt(
      root instanceof Element ? (first as Element) : null,
      first!,
      last!,
    );
  }

  #elementHole(
    hole: Exclude<Hole, { kind: 'content' | 'list' }>,
    element: Element,
  ): unknown {
    return hole.kind === 'element'
      ? element
      : hole.kind === 'attribute'
        ? this.#attribute(hole, element)
        : this.#property(hole, element);
  }

  #attribute(hole: AttributeHole, element: Element): unknown {
    this.#compareAttribute(element, hole.name, hole);
    return new hole.Part(element, hole, hole.value);
  }

  /** @returns Whether the server wrote the same value. Another one is corrected. */
  #compareAttribute(
    element: Element,
    name: string,
    hole: AttributeHole | PropertyHole,
    write?: () => void,
  ): boolean {
    const expected = toAttribute(getServerValue(hole));
    const found = element.getAttribute(name);

    if (found === expected) {
      return true;
    }

    this.#correct(
      element,
      new Mismatch(
        `${name}=${JSON.stringify(expected)}`,
        JSON.stringify(found),
      ),
      () => {
        writeAttribute(element, name, expected);
        write?.();
      },
    );
    return false;
  }

  #property(hole: PropertyHole, element: Element): unknown {
    const { attribute, editable, name, text, value, Part } = hole;

    if (!text && attribute === undefined) {
      const part = new Part(element, hole);
      this.#steps.push({
        run() {
          part.write(value);
        },
      });
      return part;
    }

    if (editable) {
      // The attribute or the text doesn't tell who changed the property, because
      // some elements write the user's change into the attribute.
      if (text) {
        this.#next = null;
      }

      const part = new Part(element, hole, value);

      if ((element as Element & Record<string, unknown>)[name] !== value) {
        this.#steps.push({
          difference: { kind: 'kept', element, property: name },
          reset() {
            part.write(value);
          },
        });
      }

      return part;
    }

    let part = new Part(element, hole);
    const write = () => {
      part.write(value);
    };
    const isSame =
      attribute === undefined
        ? this.#compareText(element, toText(getServerValue(hole)), write) ===
          null
        : this.#compareAttribute(element, attribute, hole, write);

    if (isSame) {
      part = new Part(element, hole, value);
    }

    return part;
  }

  /**
   * Takes the whole content of an element, which should be a text or nothing. Another
   * text is corrected.
   *
   * @returns The other text, or `null`.
   */
  #compareText(
    element: Element,
    expected: string,
    write: () => void,
  ): string | null {
    let found = '';

    for (let node = this.#next; node; node = node.nextSibling) {
      if (!isText(node)) {
        mismatch(JSON.stringify(expected), node);
      }

      found += node.data;
    }

    this.#next = null;

    if (found === expected) {
      return null;
    }

    this.#correct(
      element,
      new Mismatch(JSON.stringify(expected), JSON.stringify(found)),
      () => {
        element.textContent = expected;
        write();
      },
    );
    return found;
  }

  #correct(element: Element, reason: Mismatch, run: () => void): void {
    this.#differenceCount += 1;
    this.#steps.push({
      difference: { kind: 'corrected', element, reason },
      run,
    });
  }

  #content(hole: Extract<Hole, { kind: 'content' }>, place: Place): unknown {
    const { Part, value } = hole;

    if (value instanceof TemplateValue) {
      const group = this.#group(value);
      place.adopt(group);
      return new Part(place, hole, value, group);
    }

    const text = toText(value);

    if (place.element) {
      this.#compareText(place.element, text, () => {});
    } else {
      place.adopt(text ? this.#text(text) : this.#empty());
    }

    return new Part(place, hole, value);
  }

  #rows(rows: readonly Row[], place: Place): readonly TemplateGroup[] {
    if (rows.length === 0 && !place.element) {
      place.adopt(this.#empty());
    }

    return rows.map((row) =>
      // A list inside a row can't shift without a difference in that row.
      this.#isInRow ? this.#group(row) : this.#outermostRow(row),
    );
  }

  /**
   * Takes a row. When something in it differs, its elements may be the ones of another
   * row, and then the user's values belong to that one.
   */
  #outermostRow(row: Row): TemplateGroup {
    const stepCount = this.#steps.length;
    const differenceCount = this.#differenceCount;
    this.#isInRow = true;

    try {
      return this.#group(row);
    } finally {
      this.#isInRow = false;

      if (this.#differenceCount > differenceCount) {
        for (let index = stepCount; index < this.#steps.length; index++) {
          const { difference, reset } = this.#steps[index]!;

          if (reset) {
            this.#steps[index] = {
              difference: {
                ...(difference as Extract<Difference, { property: string }>),
                kind: 'replaced',
              },
              run: reset,
            };
          }
        }
      }
    }
  }

  /** Takes an element and goes to its first child node. */
  #enter(localName: string): Element {
    // The field is written below.
    const element = this.#next;

    if (!(element instanceof Element) || element.localName !== localName) {
      mismatch(`<${localName}>`, element);
    }

    this.#parent = element;
    this.#next = element.firstChild;
    return element;
  }

  /** Goes behind the element whose child nodes have all been taken. */
  #leave(): void {
    if (this.#next) {
      mismatch('the end of an element', this.#next);
    }

    this.#next = (this.#parent as Element).nextSibling;
    this.#parent = this.#parent.parentNode!;
  }

  /**
   * Takes a text. The parser joins neighboring texts into one node, and may split
   * a long one into several.
   */
  #text(text: string): PlaceNodes {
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

  /** Takes a comment that the template has. */
  #comment(): ChildNode {
    // The field is written below.
    const comment = this.#next;

    if (comment?.nodeType !== Node.COMMENT_NODE) {
      mismatch('a comment', comment);
    }

    this.#next = comment.nextSibling;
    return comment;
  }

  /** Marks an empty place here. */
  #empty(): Comment {
    const comment = document.createComment('');
    this.#parent.insertBefore(comment, this.#next);
    return comment;
  }
}

/**
 * Attaches a template to the HTML that `renderToString` gave for the same one. The host
 * has nothing else in it, not even white space. Matching HTML keeps every element.
 *
 * What the user changed before the call stays, in a property with `editable`. A
 * property that the server wrote nothing for is set.
 *
 * Where the HTML differs:
 *
 * - an attribute, a property that the user can't change, and a text that is the whole
 *   content of an element get the value of the template;
 * - for every other difference, the smallest template around it that has one root element
 *   is made again. When there is none with an element of the server, the call throws
 *   {@link Mismatch}, and has changed no element;
 * - a row of a list that differs in any way gets the template's value in each of its
 *   fields, because the HTML may have the rows in other places.
 *
 * Static attributes aren't compared, and neither are attributes that the template doesn't
 * name. When the call throws, everything that it has made has ended, and the host has its
 * elements. The custom elements in the host are defined before the call.
 *
 * @param onDifference - Gets each difference, when the page is right and the parts are
 *   ready.
 */
export function hydrate<H extends readonly Hole[]>(
  host: Element | ShadowRoot,
  template: Template<H>,
  onDifference: (difference: Difference) => void = () => {},
): Group<H> {
  const walk = new Walk(host);

  try {
    const group = walk.start(template);
    walk.finish(onDifference);
    return group as unknown as Group<H>;
  } catch (error) {
    walk.end();
    throw error;
  }
}
