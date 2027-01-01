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
 * Nothing checks these conditions:
 *
 * - There is one chunk more than there are holes, and the holes are in the order
 *   of the HTML.
 * - The hole of an attribute, a property or a reference is inside the element's
 *   start tag, where an attribute can be. The hole of an element's content, and
 *   of a property that the server writes as text, is the only thing between the
 *   start tag and the end tag.
 * - No hole is inside `script`, `style` or another element whose text the parser
 *   doesn't decode, and none is inside a `template` element.
 * - The HTML has no `noscript` element, not even without a hole. A page with
 *   scripts reads its content as text, and a template may read it as elements.
 * - The HTML has the elements that the parser would add, such as `tbody`.
 * - In the static HTML, `<` only starts a tag or a comment. Write it as `&lt;` in
 *   a text and in the value of an attribute, and leave it out of a comment. Inside
 *   `script`, `style` or another element whose text the parser doesn't decode,
 *   `<` stays as it is, and no letter follows it directly.
 * - No start tag has a parse error. So an attribute value with a quote in it is
 *   quoted.
 * - The parser keeps the nesting of the elements, also where one template is
 *   inside another. There is no `div` in a `p`, no `a` in an `a` and no `li` in an
 *   `li`, also with another element between them, such as a `span` or a custom
 *   element. An `li` may be in a `ul` or an `ol` of its own inside the outer `li`.
 *   There is no text directly in a `table`.
 * - No attribute hole inside `svg` or `math` is named `xmlns`, or has a name that
 *   starts with `xlink:`, `xml:` or `xmlns:`. Use `href` in place of `xlink:href`,
 *   and `lang` in place of `xml:lang`. As static HTML, such an attribute is fine.
 * - The hole of a property that depends on other attributes or properties of its
 *   element comes after theirs, as `value` of a range does after `min`, `max` and
 *   `step`. An update that changes both writes it last.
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
