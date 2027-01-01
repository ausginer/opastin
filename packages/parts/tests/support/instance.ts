import {
  AttributePart,
  ContentPart,
  FreshNodes,
  ListPart,
  PropertyPart,
  ServerNodes,
  type AttributeValue,
  type Group,
  type Row,
  type ServerCursor,
  type Template,
  type TemplateContent,
  type TemplateNodes,
  type TextValue,
} from '../../src/index.ts';

/** A template with its values, and a key when it is a row. */
export type Item = TemplateContent & Readonly<{ key?: unknown }>;

export type Value = TextValue | Item | readonly Item[];

/** What the parts tell their caller. */
export type Log = Readonly<{
  /** The items whose groups were told that they are removed. */
  disposed: Item[];
  /** The names of the properties that the user changed before hydration. */
  changed: string[];
}>;

export function createLog(): Log {
  return { disposed: [], changed: [] };
}

function isItem(value: unknown): value is Item {
  return typeof value === 'object' && value !== null && 'template' in value;
}

/**
 * Writes the values of one template into parts, as generated code does. It gives
 * the browser the same description that `renderToString` takes.
 */
export class Instance implements Row<Item> {
  readonly nodes: TemplateNodes;
  readonly refs: Element[] = [];
  readonly #log: Log;
  readonly #updates: Array<(value: unknown) => void> = [];
  readonly #disposals: Array<() => void> = [];
  #item: Item;

  constructor(item: Item, log: Log, cursor?: ServerCursor) {
    this.#item = item;
    this.#log = log;

    if (cursor) {
      const nodes = new ServerNodes(item.template, cursor);
      this.nodes = nodes;
      this.#createParts(item, cursor);
      nodes.end();
    } else {
      this.nodes = new FreshNodes(item.template);
      this.#createParts(item);
    }
  }

  get template(): Template {
    return this.#item.template;
  }

  update(item: Item): void {
    this.#item = item;

    for (const [index, update] of this.#updates.entries()) {
      update(item.values[index]);
    }
  }

  dispose(): void {
    this.#log.disposed.push(this.#item);

    for (const dispose of this.#disposals) {
      dispose();
    }
  }

  #createParts({ template, values }: Item, cursor?: ServerCursor): void {
    for (const [index, hole] of template.holes.entries()) {
      const value = values[index];

      if (hole.kind === 'attribute') {
        const part = new AttributePart(this.nodes.element(), hole.name);

        if (cursor) {
          part.hydrate(value as AttributeValue);
        } else {
          part.write(value as AttributeValue);
        }

        this.#updates.push((next) => {
          part.write(next as AttributeValue);
        });
      } else if (hole.kind === 'property') {
        const part = new PropertyPart(this.nodes.element(), hole);

        if (!cursor) {
          part.write(value);
        } else if (part.hydrate(value, cursor)) {
          this.#log.changed.push(hole.name);
        }

        this.#updates.push((next) => {
          part.write(next);
        });
      } else if (hole.kind === 'ref') {
        this.refs.push(this.nodes.element());
        this.#updates.push(() => {});
      } else if (Array.isArray(value)) {
        this.#createList(value as readonly Item[], cursor);
      } else {
        this.#createContent(value as TextValue | Item, cursor);
      }
    }
  }

  #createList(items: readonly Item[], cursor?: ServerCursor): void {
    const part = new ListPart<Item>(
      this.nodes.place(),
      ({ key }) => key,
      (item, server) => new Instance(item, this.#log, server),
    );

    if (cursor) {
      part.hydrate(items, cursor);
    } else {
      part.write(items);
    }

    this.#updates.push((next) => {
      part.write(next as readonly Item[]);
    });
    this.#disposals.push(() => {
      part.dispose();
    });
  }

  #createContent(value: TextValue | Item, cursor?: ServerCursor): void {
    const part = new ContentPart(this.nodes.place());
    let group: Instance | undefined;
    const toContent = (next: TextValue | Item) =>
      isItem(next)
        ? (server?: ServerCursor): Group => {
            group = new Instance(next, this.#log, server);
            return group;
          }
        : next;

    if (cursor) {
      part.hydrate(toContent(value), cursor);
    } else {
      part.write(toContent(value));
    }

    this.#updates.push((next) => {
      // The same template gets new values. Another one replaces it.
      if (isItem(next) && group?.template === next.template) {
        group.update(next);
      } else {
        group = undefined;
        part.write(toContent(next as TextValue | Item));
      }
    });
    this.#disposals.push(() => {
      part.dispose();
    });
  }
}
