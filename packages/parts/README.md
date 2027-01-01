# @opastinjs/parts

An HTML template format for the server and the browser. A template becomes a string in Node, and the browser then attaches to that HTML without changing an element. It can also render the template fresh, and it updates single places of it.

The package knows no component and no signal: its caller decides when to write a value. It has no dependency, and it isn't released.

## A template

A template is static HTML with holes. The same value describes it on both sides.

```ts
import type { Template } from '@opastinjs/parts';

const ITEM: Template = {
  chunks: ['<li', '>', ' <b>', '</b></li>'],
  holes: [
    { kind: 'attribute', name: 'class' },
    { kind: 'place' },
    { kind: 'content' },
  ],
};
```

| Hole | What it is | The server writes | The part that writes it |
| --- | --- | --- | --- |
| `attribute` | An attribute's whole value | The attribute. `false` and nothing leave it out, `true` writes it empty | `AttributePart` |
| `property` | A property of an element | What `server` says: an attribute, the element's text, or nothing | `PropertyPart` |
| `content` | The whole content of an element | Nothing, text, a template or a list | `ContentPart` or `ListPart` |
| `place` | A place among other nodes | The same | The same |
| `ref` | The element itself | Nothing | None |

## On the server

```ts
import { renderToString } from '@opastinjs/parts';

renderToString({ template: ITEM, values: ['new', 'Tea & milk', 3] });
// <li class="new">Tea &amp; milk <b>3</b></li>
```

There is one value for each hole. For a place, a value can be a template with its values, `{ template, values }`, or an array of them, which are the rows of a list. A template has any number of roots, also as a row.

## In the browser

`FreshNodes` makes the nodes of a template, and `ServerNodes` finds them in the server's HTML. Both give the holes one after another, in the order of the template. One function can serve both:

```ts
import {
  AttributePart,
  ContentPart,
  FreshNodes,
  ServerCursor,
  ServerNodes,
  type Row,
} from '@opastinjs/parts';

type Item = Readonly<{ id: number; state: string; name: string; count: number }>;

function createItem(item: Item, cursor?: ServerCursor): Row<Item> {
  const server = cursor && new ServerNodes(ITEM, cursor);
  const nodes = server ?? new FreshNodes(ITEM);

  const state = new AttributePart(nodes.element(), 'class');
  if (cursor) {
    state.hydrate(item.state);
  } else {
    state.write(item.state);
  }

  const name = new ContentPart(nodes.place());
  if (cursor) {
    name.hydrate(item.name, cursor);
  } else {
    name.write(item.name);
  }

  const count = new ContentPart(nodes.place());
  if (cursor) {
    count.hydrate(item.count, cursor);
  } else {
    count.write(item.count);
  }

  server?.end();

  return {
    nodes,
    update(next) {
      state.write(next.state);
      name.write(next.name);
      count.write(next.count);
    },
    dispose() {},
  };
}
```

To render fresh, insert the root. To hydrate, go through the whole content of an element with one cursor:

```ts
list.append(createItem(item).nodes.root!);

const cursor = new ServerCursor(list);
const row = createItem(item, cursor);
cursor.finish();
```

- **During hydration, hydrate the part of a hole before you ask for the next hole.** The position after a place is known only when its part has taken its nodes.
- **`finish()` sets the properties that the server couldn't write.** Until then, hydration changes no element.
- **`ContentPart` holds nothing, text or a template.** For a template, write a function that makes its nodes, such as `(cursor) => createItem(item, cursor)`. The part calls it once, and keeps the template while it gets the same function.
- **`ListPart` holds rows by key:** `new ListPart(nodes.place(), (item) => item.id, createItem)`. A row whose key stays keeps its elements, and the fewest possible rows move. A row can have several roots, and a root can be a place, so a row can also be a text or nothing for a while.
- **`dispose()` of a group runs once, after its nodes were removed.** Call `dispose()` of the `ContentPart`s and `ListPart`s inside it there, so that the groups inside are told too.
- **When a function that makes a template or a row throws,** the place keeps its nodes, and `write()` throws the error. The next write works as usual. A list calls `dispose()` of the other new rows of that write, because they never reach the document. Rows that stay may have their new items already.
- **An empty place holds an empty comment.** It is made in the browser only. No slot is assigned it, and `:empty` still matches.

### When the HTML doesn't match

Hydration throws `Mismatch` when the HTML isn't what the template and the values give, and it has changed no element then. A missing or extra node, another element, another text and another value of an attribute hole don't match. Neither does a property hole that the user can't change, when the attribute or the text that the server wrote for it has another value. Static attributes aren't compared, and neither are attributes that the template doesn't name, such as one that a custom element gives itself.

The package repairs nothing. A group with one root element can do it: it catches the error, replaces the element that was `cursor.next` when it started, and returns fresh nodes. Hydration then goes on after them, and `finish()` sets no property on the element that was replaced.

**When hydration throws, dispose of every group that you made in it.** Nothing does it for you. This includes the rows that a list had finished before: `dispose()` of that list doesn't reach them.

### A property that the user can change

Mark it with `editable: true`, as `value` and `checked` of an `input`. Then:

- `hydrate()` keeps what the user typed before the script loaded, and returns `true`. An old value from the server looks the same, so it stays too;
- `write()` compares with the element and not with the last written value, and doesn't write an equal value.

A property with `server: 'nothing'` is set at hydration even when it is editable, because the HTML can't tell the user's value from a missing one.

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
- A custom element is defined before its template is used: before `FreshNodes`, and before `ServerCursor`.
