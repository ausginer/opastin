# @opastinjs/parts

HTML templates for the server and the browser. A template becomes a string in Node, and the browser then attaches to that HTML and keeps its elements. It can also make the elements itself, and it updates single places of them.

The package knows no component and no signal: you decide when to write a value. It has no dependency, and it isn't released.

There is a whole page in [`examples/shopping`](examples/shopping/page.ts). `aube exec just demo` serves it.

## A template

Write a function that gets your values and returns a literal with a hole for each of them:

```ts
import { attribute, content, html } from '@opastinjs/parts';

type Item = Readonly<{ id: number; state: string; name: string; count: number }>;

const item = ({ state, name, count }: Item) =>
  html`<li${attribute('class', state)}>${content(name)} <b>${content(count)}</b></li>`;
```

| Hole | What it is | Its part |
| --- | --- | --- |
| `attribute(name, value)` | An attribute's whole value. `false` and nothing leave it out, `true` writes it empty | Has `write(value)` |
| `property(name, value, options)` | A property of an element. `{ attribute: 'value' }` or `{ text: true }` says what the server writes for it. Without one of them, it writes nothing, and `hydrate` sets the property | The same |
| `content(value)` | Nothing, text or another template, as the whole content of an element or among other nodes | The same |
| `list(rows)` | Rows, each from `keyed(key, template)` | The same |
| `element()` | The element itself. Give its type as `element<HTMLButtonElement>()` | The element |

## On the server

```ts
renderToString(item({ id: 1, state: 'new', name: 'Tea & milk', count: 3 }));
// <li class="new">Tea &amp; milk <b>3</b></li>
```

## In the browser

`create` makes the elements, and `hydrate` takes the ones of the server. Both return a group:

```ts
const group = create(item(tea));
group.insert(list);

const page = hydrate(host, item(tea));
```

- **`group.write(item(other))` writes every value** in the order of the holes. Only a value that changed reaches the document.
- **`group.parts` has the part of each hole,** in the same order. `group.parts[2].write(4)` writes the count alone.
- **`group[Symbol.dispose]()` removes the elements** and ends everything inside. A later write does nothing.
- **When a write starts during another one** of the same group or part, such as from a custom element, it waits for it. So the last one wins.

### Rows and places

A row, and a template in a place, keeps its elements while it gets the same literal with the same key. With another literal or another key, it gets new elements. In a list, the fewest possible rows move.

To reach the parts of a row, give its template a function. It runs once for each time that the elements are made or hydrated. What it returns runs when they are gone:

```ts
const row = (item: Item) =>
  keyed(
    item.id,
    setup(
      html`<li>${content(item.name)}<button${element()}>Remove</button></li>`,
      ({ parts: [name, button] }) => {
        button.addEventListener('click', () => remove(item.id));
      },
    ),
  );
```

### A part of your own

An attribute and a property can take a class of yours, such as for an attribute that is a list of names:

```ts
html`<p${attribute('class', ['a', 'b'], ClassNames)}></p>`;
```

The class has `write(value)`, and a static `toAttribute(value)` for the server. [`class-names.ts`](examples/shopping/class-names.ts) is one.

### A field that the user changes

Mark its property with `editable: true`, as `value` and `checked` of an `input`. Then `hydrate` keeps what the user typed before the script loaded, and a write compares with the element and not with the last value.

### When the HTML doesn't match

`hydrate` repairs the page, and tells you each difference when the page is right:

```ts
hydrate(host, page, (difference) => { … });
```

| `kind` | What happened |
| --- | --- |
| `corrected` | An attribute, a property or the whole text of an element had another value. `reason` says which |
| `remade` | The smallest template around the difference that has one root element was made again. `element` is the new one |
| `kept` | The user's value of a field stayed. `element` and `property` say where it is |
| `replaced` | The field got the template's value, because something in its row differed. The text may have belonged to another row |

When no template around a difference has one root element, `hydrate` throws `Mismatch`, and the page has its elements. Attributes that the template writes as static HTML, or doesn't name, aren't compared.

## What you guarantee

Nothing checks these conditions.

**The static HTML of a template has one form.** Code that generates templates can write it in this form everywhere:

- A text and the value of an attribute are written as `renderToString` writes a value: `&`, `<`, `>`, `"` and a carriage return as `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#13;`, and every other character as itself.
- An attribute's value is in double quotes. An element has each attribute once, and the ones that its holes name count.
- Each element has its end tag in the same template, except one that never has an end tag, such as `br`, and one that ends with `/>` inside `svg` or `math`.
- The text of `script`, `style` or another element whose text the parser doesn't decode is written as it is, and no letter follows a `<` in it directly. A comment contains no `<`.
- The name in an attribute hole, and the attribute in a property hole, is the one that the parser gives the attribute: in lower case, except for the ones that SVG and MathML write otherwise, such as `viewBox`.
- No attribute hole inside `svg` or `math` is named `xmlns`, or has a name that starts with `xlink:`, `xml:` or `xmlns:`. Use `href` in place of `xlink:href`, and `lang` in place of `xml:lang`. As static HTML, such an attribute is fine.

**The browser's parser keeps the elements of a template:**

- The parser makes exactly the elements and the texts that the HTML has, nested as they are written, also where one template is inside another. So a `table` has its `tbody` and no text directly in it. There is no `div` in a `p`, no `a` in an `a` and no `li` in an `li`, also when a `span` or a custom element is between them. An `li` may be in a `ul` or an `ol` of its own inside the outer `li`.
- No hole is inside `script`, `style` or another element whose text the parser doesn't decode, and none is inside a `template` element.
- A template has no `noscript` element, not even without a hole. A page with scripts reads its content as text, and a template may read it as elements.
- A template's root isn't an element that belongs inside `svg` or `math`. A whole `<svg>` is fine.
- A template has no declarative shadow root. One that a later step adds to the finished page is fine.

**The values and their use:**

- No value contains a NUL character or a lone surrogate, and neither does the static HTML.
- A URL in an attribute is safe. `javascript:` isn't filtered.
- An editable property gets a value that the property reads back unchanged, such as a string for `value` of an `input`.
- A property that depends on other attributes or properties of its element is written after them, as `value` of a range is after `min`, `max` and `step`. So its hole comes after theirs, and an update that changes both writes it last.
- Two rows of a list don't have the same key.
- A custom element is defined before its template is used: before `create` and before `hydrate`.
