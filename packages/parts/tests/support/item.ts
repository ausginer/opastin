import {
  attribute,
  content,
  element,
  html,
  keyed,
  list,
  property,
  setup,
  type AttributeValue,
  type Hole,
  type Row,
  type Template,
  type TextValue,
  type WrittenProperty,
} from '../../src/index.ts';
import type { HoleKind } from './holes.ts';

/** A literal without the values of its holes. */
export type Literal = Readonly<{
  chunks: readonly string[];
  holes: readonly HoleKind[];
}>;

/** A literal with its values, and a key when it is a row. */
export type Item = Readonly<{
  template: Literal;
  values: readonly unknown[];
  key?: unknown;
}>;

export type Value = TextValue | Item | readonly Item[];

/** What the package tells its caller. */
export type Log = Readonly<{
  /** The items whose groups have ended. */
  ended: Item[];
  /** The names of the properties that the user changed before hydration. */
  changed: string[];
}>;

export function createLog(): Log {
  return { ended: [], changed: [] };
}

function isItem(value: unknown): value is Item {
  return typeof value === 'object' && value !== null && 'template' in value;
}

function toHole(hole: HoleKind, value: unknown, log: Log): Hole {
  switch (hole.kind) {
    case 'attribute':
      return attribute(hole.name, value as AttributeValue);
    case 'property':
      return property(
        hole.name,
        value as AttributeValue,
        hole as WrittenProperty,
      );
    case 'element':
      return element();
    case 'content':
    case 'place':
    default:
      return Array.isArray(value)
        ? list(value.map((row: Item) => toTemplate(row, log) as Row))
        : content(
            isItem(value) ? toTemplate(value, log) : (value as TextValue),
          );
  }
}

/** The template that the package takes. */
export function toTemplate(item: Item, log: Log = createLog()): Template {
  const { template, values, key } = item;
  return setup(
    keyed(
      key,
      html(
        template.chunks as TemplateStringsArray,
        ...template.holes.map((hole, index) =>
          toHole(hole, values[index], log),
        ),
      ),
    ),
    () => () => {
      log.ended.push(item);
    },
  );
}
