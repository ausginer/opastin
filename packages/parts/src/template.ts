import type { AttributeValue, TextValue } from './values.ts';

/**
 * Writes one hole of a template in the document.
 *
 * You can write a class of your own for an attribute or a property, and name it in
 * the hole. An object of it is made for each element, with the element, the hole,
 * and the value when the element has it already. That is the case in the server's
 * HTML.
 *
 * ```ts
 * class ClassNames implements Part<readonly string[]> {
 *   static toAttribute(names: readonly string[]) {
 *     return names.join(' ');
 *   }
 *   readonly #element: Element;
 *   constructor(element: Element) {
 *     this.#element = element;
 *   }
 *   write(names: readonly string[]) {
 *     this.#element.className = names.join(' ');
 *   }
 * }
 *
 * html`<p${attribute('class', ['a', 'b'], ClassNames)}></p>`;
 * ```
 */
export interface Part<V> {
  write(value: V): void;
  /** Runs once, when the group of the part has ended. */
  [Symbol.dispose]?(): void;
}

/** What a class says when an attribute can't take its values as they are. */
export type ServerForm<V> = [V] extends [AttributeValue]
  ? unknown
  : Readonly<{
      /** Gives what the server writes for a value. */
      toAttribute: (value: V) => AttributeValue;
    }>;

/** What the class of a part gets of its hole. */
export type PartHole = Readonly<{
  /** The name of the attribute or the property. */
  name: string;
  /** Whether the user can change the property. */
  editable?: boolean | undefined;
}>;

/** The class of a part for a property, and with its {@link ServerForm} for an attribute. */
export type PartClass<V, P extends Part<V> = Part<V>> = new (
  element: Element,
  hole: PartHole,
  value?: V,
) => P;

export type AttributeHole<V = any, P extends Part<V> = Part<V>> = Readonly<{
  kind: 'attribute';
  name: string;
  value: V;
  Part: PartClass<V, P>;
}>;

type EditableOption = Readonly<{
  /**
   * Whether the user can change the property, as `value` of an `input`. Such a
   * property needs a value that it reads back unchanged: a string for `value`, and
   * not a number.
   */
  editable?: boolean;
}>;

/** For a property that the server writes. */
export type WrittenProperty = EditableOption &
  (
    | Readonly<{
        /** The attribute that the server writes for the property. */
        attribute: string;
        text?: undefined;
      }>
    | Readonly<{
        /** The server writes the property as the element's whole text. */
        text: true;
        attribute?: undefined;
      }>
  );

/** For a property that the server writes nothing for. `hydrate` sets it. */
export type UnwrittenProperty = EditableOption &
  Readonly<{ attribute?: undefined; text?: undefined }>;

export type PropertyHole<V = any, P extends Part<V> = Part<V>> = Readonly<{
  kind: 'property';
  name: string;
  value: V;
  attribute: string | undefined;
  text: boolean | undefined;
  editable: boolean | undefined;
  Part: PartClass<V, P>;
}>;

/** What a place holds: nothing, text or a template. */
export type Content = TextValue | Template;

export type ContentHole = Readonly<{
  kind: 'content';
  value: Content;
  Part: new (...args: any) => Part<Content>;
}>;

export type ListHole = Readonly<{
  kind: 'list';
  value: readonly Row[];
  Part: new (...args: any) => Part<readonly Row[]>;
}>;

/** The element itself. `E` exists only in the types. */
export type ElementHole<E extends Element = Element> = Readonly<{
  kind: 'element';
  element?: E;
}>;

export type Hole =
  | AttributeHole<any, any>
  | PropertyHole<any, any>
  | ContentHole
  | ListHole
  | ElementHole;

type PartOf<H> =
  H extends ElementHole<infer E>
    ? E
    : H extends Readonly<{ Part: new (...args: any) => infer P }>
      ? P
      : never;

/** The part of each hole, in the order of the holes. */
export type PartsOf<H extends readonly Hole[]> = {
  readonly [K in keyof H]: PartOf<H[K]>;
};

/** What was made of a template in the document. */
export type Created<H extends readonly Hole[] = readonly Hole[]> = Readonly<{
  /** The root element, when the template has exactly one root and it is an element. */
  root: Element | null;
  /** The part of each hole. For `element()`, it is the element. */
  parts: PartsOf<H>;
}>;

/** A function that can return another one, which runs when the nodes are gone. */
// oxlint-disable-next-line typescript/no-invalid-void-type -- with `undefined`, a function without `return` would need one
export type Setup<H extends readonly Hole[]> = (
  created: Created<H>,
  // oxlint-disable-next-line typescript/no-invalid-void-type -- as above
) => void | (() => void);

declare const IS_TEMPLATE: unique symbol;
declare const IS_KEYED: unique symbol;

const NO_SETUPS: ReadonlyArray<Setup<any>> = [];

/** What `html` returns, as the modules of the package see it. */
export class TemplateValue<H extends readonly Hole[] = readonly Hole[]> {
  /** The static HTML around the holes. Each run of a literal gives the same array. */
  readonly chunks: TemplateStringsArray;
  readonly holes: H;
  readonly key: unknown;
  readonly setups: ReadonlyArray<Setup<any>>;

  constructor(
    chunks: TemplateStringsArray,
    holes: H,
    key?: unknown,
    setups: ReadonlyArray<Setup<any>> = NO_SETUPS,
  ) {
    this.chunks = chunks;
    this.holes = holes;
    this.key = key;
    this.setups = setups;
  }
}

/** Static HTML with the values of its holes. Only `html` makes one. */
export type Template<H extends readonly Hole[] = readonly Hole[]> =
  // No other object has the type.
  TemplateValue<H> & Readonly<{ [IS_TEMPLATE]: true }>;

/** A template with a key, from `keyed`. */
export type Row<H extends readonly Hole[] = readonly Hole[]> = Template<H> &
  Readonly<{ [IS_KEYED]: true }>;

/**
 * Makes a template: static HTML, and in each hole what stands there.
 *
 * ```ts
 * const item = ({ state, name, count }: Item) =>
 *   html`<li${attribute('class', state)}>${content(name)} <b>${content(count)}</b></li>`;
 * ```
 *
 * Write it in a function that gets the values. The browser parses a literal once,
 * however often the function runs. Each time, the holes of one literal have the same
 * kinds, names and classes, in the same order. A template has any number of roots.
 *
 * Nothing checks these conditions.
 *
 * The HTML has one form:
 *
 * - `attribute()`, `property()` and `element()` stand inside the element's start tag,
 *   where an attribute can be. A property that the server writes as text stands alone
 *   between the start tag and the end tag.
 * - A text and the value of an attribute are written as `renderToString`
 *   writes a value: `&`, `<`, `>`, `"` and a carriage return as `&amp;`, `&lt;`,
 *   `&gt;`, `&quot;` and `&#13;`, and every other character as itself.
 * - An attribute's value is in double quotes. An element has each attribute once,
 *   and the ones that its holes name count.
 * - Each element has its end tag in the same template, except one that never has
 *   an end tag, such as `br`, and one that ends with `/>` inside `svg` or `math`.
 * - The text of `script`, `style` or another element whose text the parser doesn't
 *   decode is written as it is, and no letter follows a `<` in it directly. A
 *   comment contains no `<`.
 * - The name in an attribute hole, and the attribute in a property hole, is the
 *   one that the parser gives the attribute: in lower case, except for the ones
 *   that SVG and MathML write otherwise, such as `viewBox`.
 * - No attribute hole inside `svg` or `math` is named `xmlns`, or has a name that
 *   starts with `xlink:`, `xml:` or `xmlns:`. Use `href` in place of `xlink:href`,
 *   and `lang` in place of `xml:lang`. As static HTML, such an attribute is fine.
 * - The hole of a property that depends on other attributes or properties of its
 *   element comes after theirs, as `value` of a range does after `min`, `max` and
 *   `step`. An update that changes both writes it last.
 * - The HTML has no NUL character and no lone surrogate.
 *
 * The browser's parser keeps its elements:
 *
 * - The parser makes exactly the elements and the texts that the HTML has, nested
 *   as they are written, also where one template is inside another. So a `table`
 *   has its `tbody` and no text directly in it. There is no `div` in a `p`, no `a`
 *   in an `a` and no `li` in an `li`, also when a `span` or a custom element is
 *   between them. An `li` may be in a `ul` or an `ol` of its own inside the outer
 *   `li`.
 * - No hole is inside `script`, `style` or another element whose text the parser
 *   doesn't decode, and none is inside a `template` element.
 * - The HTML has no `noscript` element, not even without a hole. A page with
 *   scripts reads its content as text, and a template may read it as elements.
 * - A root isn't an element that belongs inside `svg` or `math`. A whole `<svg>`
 *   is fine.
 * - The HTML has no declarative shadow root. One that a later step adds to the
 *   finished page is fine.
 */
export function html<const H extends readonly Hole[]>(
  chunks: TemplateStringsArray,
  ...holes: H
): Template<H> {
  return new TemplateValue(chunks, holes) as Template<H>;
}

/**
 * Gives a template a key. Each row of a list has one, and no other row of the list has
 * the same.
 *
 * A row or a place keeps its elements while it gets the same literal with the same
 * key. With another one, it gets new elements. In a place, the key is optional.
 */
export function keyed<T extends Template<any>>(
  key: unknown,
  { chunks, holes, setups }: T,
): Row<T['holes']> {
  return new TemplateValue(chunks, holes, key, setups) as Row<T['holes']>;
}

/**
 * Gives a template a function that gets its parts, such as to add a listener to a
 * button in a row. It runs once for each time that the nodes are made or hydrated, and
 * not when an update keeps them.
 *
 * New nodes may not be in the document yet when it runs. The function can return
 * another one, which runs once, when the nodes are gone.
 *
 * ```ts
 * const row = ({ id, name }: Item) =>
 *   setup(
 *     html`<li>${content(name)}<button${element()}>Remove</button></li>`,
 *     ({ parts: [name, button] }) => {
 *       button.addEventListener('click', () => remove(id));
 *     },
 *   );
 * ```
 */
export function setup<T extends Template<any>>(
  { chunks, holes, key, setups }: T,
  run: Setup<T['holes']>,
): T {
  return new TemplateValue(chunks, holes, key, [
    ...setups,
    run,
  ]) as unknown as T;
}
