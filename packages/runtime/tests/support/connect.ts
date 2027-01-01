import type {
  Block,
  Fragment,
  PlaceValue,
  RowRefs,
  Source,
  Template,
} from '../../src/generated.ts';
import * as generated from '../../src/generated.ts';
import type { ReadonlySignal } from '../../src/signals.ts';

// The rows write a literal and its values apart: a constant with the kind of each hole,
// and a function that connects the holes one after another. This module puts them
// together, as the compiler will write them.

export {
  instance,
  renderComponent,
  type Block,
  type Fragment,
  type PlaceValue,
} from '../../src/generated.ts';

/** A property without its value. */
export type PropertyHole = Readonly<{
  kind: 'property';
  name: string;
  /** What the server writes for it: an attribute, the text of the element, or nothing. */
  server: Readonly<{ attribute: string }> | 'text' | 'nothing';
  editable?: boolean;
}>;

export type HoleKind =
  | Readonly<{ kind: 'attribute'; name: string }>
  | PropertyHole
  | Readonly<{ kind: 'content' | 'place' | 'ref' }>;

/** A literal without the values of its holes. */
export type Literal = Readonly<{
  chunks: TemplateStringsArray;
  holes: readonly HoleKind[];
}>;

type GeneratedHole = Template['holes'][number];

/** An element that isn't there yet. */
class WaitingElement {
  take: ((element: Element) => void) | null = null;
}

const holesByBlock = new WeakMap<Block, GeneratedHole[]>();

function add(block: Block, hole: GeneratedHole): void {
  holesByBlock.get(block)!.push(hole);
}

function toOptions({ editable = false, server }: PropertyHole): {
  attribute: string;
} {
  // The type has only one of the forms, and each of the functions takes all.
  return {
    editable,
    ...(server === 'nothing'
      ? {}
      : server === 'text'
        ? { text: true }
        : server),
  } as unknown as { attribute: string };
}

/** Runs `connect`, and gives the literal with the holes that it has added. */
export function join(
  { chunks }: Literal,
  block: Block,
  connect: (block: Block) => unknown,
  refs: Record<string, unknown> = {},
): Template {
  const holes: GeneratedHole[] = [];
  holesByBlock.set(block, holes);

  for (const [name, ref] of Object.entries(connect(block) ?? {})) {
    refs[name] = ref;

    if (ref instanceof WaitingElement) {
      ref.take = (element) => {
        refs[name] = element;
      };
    }
  }

  return generated.html(chunks, ...holes);
}

/** A server's template from a literal and its values. */
export function joinValues(
  { chunks, holes }: Literal,
  values: readonly unknown[],
): Template {
  return generated.html(
    chunks,
    ...holes.map((hole, index): GeneratedHole => {
      const value = values[index] as string;

      switch (hole.kind) {
        case 'attribute':
          return generated.serverAttribute(hole.name, value);
        case 'property':
          return generated.serverProperty(hole.name, value, toOptions(hole));
        case 'ref':
          return generated.serverRef();
        case 'content':
        case 'place':
        default:
          return Array.isArray(value)
            ? generated.serverList(
                value.map((row, key) =>
                  generated.serverRow(key, toTemplate(row) as Template),
                ),
              )
            : generated.serverContent(toTemplate(value) as Template);
      }
    }),
  );
}

function toTemplate(value: unknown): unknown {
  return typeof value === 'object' && value !== null && 'values' in value
    ? joinValues(
        (value as unknown as { template: Literal }).template,
        value.values as readonly unknown[],
      )
    : value;
}

export function attribute(
  block: Block,
  ...options: Parameters<typeof generated.attribute> extends [
    Block,
    ...infer Rest,
  ]
    ? Rest
    : never
): void {
  add(block, generated.attribute(block, ...options));
}

export function property(
  block: Block,
  hole: PropertyHole,
  source: Source<unknown>,
): void {
  add(block, generated.property(block, hole.name, source, toOptions(hole)));
}

export function content(block: Block, source: Source<PlaceValue>): void {
  add(block, generated.content(block, source));
}

export function keyed(block: Block, key: () => unknown, shown: Fragment): void {
  add(block, generated.keyed(block, key, shown));
}

export function list<T>(
  block: Block,
  source: Source<readonly T[]>,
  getKey: (item: T) => unknown,
  createRow: (item: ReadonlySignal<T>) => Fragment,
  refs?: ReadonlyArray<RowRefs<unknown, Element>>,
): void {
  add(block, generated.list(block, source, getKey, createRow, refs));
}

/** The element of the next hole. `connect` can only return it as a ref. */
export function elementRef(block: Block): unknown {
  const waiting = new WaitingElement();
  add(
    block,
    generated.ref(block, (element) => {
      waiting.take?.(element);
    }),
  );
  return waiting;
}

export function fragment(
  literal: Literal,
  connect: (block: Block) => void,
): Fragment {
  return generated.fragment((block) => join(literal, block, connect));
}
