/** An attribute's whole value. */
export type AttributeHole = Readonly<{ kind: 'attribute'; name: string }>;

/** A property of an element. */
export type PropertyHole = Readonly<{
  kind: 'property';
  /** The property's name, such as `value`. */
  name: string;
  /**
   * What the server writes for the property: an attribute, the whole text of
   * the element, or nothing, when HTML can't express the value.
   */
  server: Readonly<{ attribute: string }> | 'text' | 'nothing';
  /**
   * Whether the user can change the property, as `value` of an `input`. Such a
   * property needs a value that it reads back unchanged: a string for `value`,
   * and not a number.
   */
  editable?: boolean;
}>;

/** The whole content of an element: nothing, text, a template or a list. */
export type ContentHole = Readonly<{ kind: 'content' }>;

/** A place among other nodes, which holds what a {@link ContentHole} holds. */
export type PlaceHole = Readonly<{ kind: 'place' }>;

/** The element itself, for a reference. The server writes nothing for it. */
export type RefHole = Readonly<{ kind: 'ref' }>;

export type Hole =
  | AttributeHole
  | PropertyHole
  | ContentHole
  | PlaceHole
  | RefHole;

/**
 * Static HTML with typed holes. One value describes the template for the server
 * and for the browser, and has one root or several.
 *
 * ```ts
 * const template: Template = {
 *   chunks: ['<li', '>', '</li>'],
 *   holes: [{ kind: 'attribute', name: 'class' }, { kind: 'content' }],
 * };
 * ```
 *
 * Nothing checks these conditions.
 *
 * The HTML has one form:
 *
 * - There is one chunk more than there are holes, and the holes are in the order
 *   of the HTML.
 * - The hole of an attribute, a property or a reference is inside the element's
 *   start tag, where an attribute can be. The hole of an element's content, and
 *   of a property that the server writes as text, is the only thing between the
 *   start tag and the end tag.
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
export type Template = Readonly<{
  /** The static HTML before, between and after the holes. */
  chunks: readonly string[];
  holes: readonly Hole[];
}>;
