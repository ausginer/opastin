# Simplifying the prototype of `parts`: findings of the owner's design session

**Status: complete. The owner has agreed to all the points on 2027-01-02.** This isn't a decision record: an architect writes the decision that changes `repo:RD-26`, and the [plan](../../parts-interface-plan.md), on `parts/public-api-1`. Git ignores this folder, so what the record needs from here has to be copied into it, the evidence included.

**Starting point:** `3d53ba8`, which is the prototype `20517eb` with its review. "Before" means `7b2e879`. The prototype costs 40 % more with Brotli for a page that creates, hydrates and has a list. `repo:RD-24` expected about 3 %.

**Result of the experiment:** the same interface for templates costs 11 % more, in 1,785 source lines instead of 2,362. A bundle that only creates a list is smaller than before. It also corrects `reviewer-2`, `reviewer-4` and the keyed case of `reviewer-1`.

The experiment is in [`parts-simplification.patch`](experiment.patch), against `3d53ba8`. It is evidence and not a draft of the code: the implementer designs the code and may argue with each point.

## What stays

The form of the templates, with the value in each hole, is good and doesn't change. Neither do the three functions `renderToString`, `create` and `hydrate`, nor the class in each hole.

## Changes that the owner agreed to

### 1. One queue for writes in the whole package

A write or a removal that starts while another one runs waits until the outermost one is complete.

- **Why:** the prototype protects each class by itself against code of the page that runs in the middle of a write. That is much code, and it doesn't cover a group and a part inside it (`reviewer-2`).
- **What goes:** the checks in the middle of a write, the check for the focus, the `try` around `remove()`, and the second write in `PropertyPart`.
- **Price:** a write from inside another one reaches the DOM a little later, so its caller can't read the result at once. An error in such a write goes to `reportError`.
- **Affects:** property 16 of `repo:RD-26`.

### 2. Hydration as a recursive walk

The walk calls itself for each element, in place of a cursor with steps into and out of an element. It keeps one list each of the writes, the templates to make again, the differences and the fields. Everything that changes the server's nodes still waits for the end of the walk.

### 3. A list without the search for its unchanged ends

The list compares its rows by key only. The search for equal rows at both ends goes.

- **Saves:** 170 to 180 bytes with Brotli.
- **Price:** an estimated 0.05 to 0.2 ms for a swap or a removal in 1,000 rows. The machine was loaded, so this isn't exact.

### 4. A template with a key is a record of its own

When anything inside a keyed template is corrected, its fields get the model's value. This holds in a place as it does in a list.

- **Corrects:** the keyed case of `reviewer-1` (17a). The blocks of `runtime` always have a key, so it is covered too.
- **Doesn't correct:** fields without a key that shift because of a condition (17c). The author has to give them a key, and the documentation has to say so.
- **Affects:** property 17.

### 5. The differences as a returned list

`hydrate` returns the differences in place of calling `onDifference`. A callback runs before the caller has the group (`reviewer-7`). **The experiment doesn't contain this change.**

### 6. Corrected expectations of size

The 3 % came from a probe of the architect that only moved hydration out of the classes. It had no literals, groups, `setup`, cleanup, order of writes or repair. The string bundle also grew by more than the promised kilobyte. The record has to say both.

## Points that the owner raised after that

The owner has agreed to all of them. The experiment contains points 7 to 13, except the rename in 11, and not point 14. Point 8 is his own idea, and points 13 and 14 are his rules.

### 7. Parts have no `dispose`

A part is made for one element and goes with it, so it has nothing to end.

- **The only real need** is what a user opens outside the element in `setup`, such as a timer or a listener on `window`. Only the package knows when it removes a row. So `setup` still returns a cleanup, which costs about 140 bytes. `runtime` doesn't use it.
- **`Part` has one method,** `write(value)`.
- **A group has `remove()`** in place of `[Symbol.dispose]()`.
- **A cleanup that throws doesn't stop the others.** The error goes to `reportError` (`reviewer-4`).
- **Affects:** properties 12 and 15.

### 8. One permanent comment for each inner place, and no `NodeRange`

`NodeRange` exists because the first or last node of a group changes when a place stands there. In the prototype, the comment of an empty place leaves when the place gets content.

**Instead, each place among other nodes has one empty comment after its content, which never leaves.** The content is what stands between the node before the place and its comment. An empty place is the comment alone.

- **One more comment stands before a place that comes first among several roots.** What is before such a place belongs to another group and changes when the rows move, so the group needs a first node of its own. A literal without any node gets this comment too.
- **The ends of a group are then permanent,** and are plain fields.
- **A place that is the whole content of an element needs no comment,** as today.

| Template           | Comments                 |
| ------------------ | ------------------------ |
| `<li>${…}</li>`    | none                     |
| `<b>…</b>${…}<hr>` | one                      |
| `<b>…</b>${…}`     | one                      |
| `${…}${…}`         | three, one of them first |

- **Better than the comments at the ends alone,** which the experiment had before: 118 bytes less with Brotli, no second comment in an empty place, and no exchange of a node when a place becomes empty. Hydration no longer has to correct the ends of a place after a row is made again.
- **Price:** a place with content has one node more than in the prototype.

### 9. Each hole function is beside its part

`attribute()`, `property()`, `content()` and `list()` go to the files of their parts, and `holes.ts` goes. `element()` has no class, so it goes to `template.ts`. The size doesn't change.

### 10. No getters for data that changes

A getter reads as a plain field, so each one needs a comment that warns the reader. Most of them existed for `NodeRange` and go with it. In the experiment, `isEnded` is the only one of the package's own that is left. The other comments about getters in `blueprint.ts` are about the DOM's own.

### 11. No static `toAttribute` on the classes, and no `getServerValue`

The static method turns a value into what the server writes for it. `AttributePart`, `PropertyPart` and the `FieldPart` of `runtime` return the value as it is. It does something only in a user's own class whose values an attribute can't take, such as a list of class names.

It isn't only for `attribute()`, because the server has no properties: it writes `value` of an `input` as an attribute, and another property as the element's text.

- **Decided: an own class gets a value that an attribute takes,** when the server writes the hole. The user joins the names himself: `attribute('class', names.join(' '), ClassNames)`. For a property that the server doesn't write, every value stays possible.
- **What goes:** the static method in each class, `getServerValue` with its casts, `server-value.ts` and the type `ServerPartClass`.
- **Price:** an own class can't get the list itself. In the example, `ClassNames` splits the text again.
- **If the list has to stay possible,** the other form was tried too: the method is required on each class that the server writes, and `getServerValue` is one line without a cast. It costs about 40 bytes more.
- **Affects:** property 12, which promises a class for values that an attribute doesn't take.
- **Approved by the owner:** the function `toAttribute` in `values.ts`, which makes the text or `null` from an attribute's value, becomes `toAttributeText`. The experiment doesn't contain the rename.

### 12. The comments of point 8 in the server's HTML

The owner asked whether the server can write them, so that the browser has less to do. **Decided: yes.** It changes the decision of `repo:RD-6`, which `repo:RD-18` has now, that the HTML has no markers.

- **The reasons against markers are weaker now.** `repo:RD-6` wants the HTML of an author, and selectors such as `:empty` and `:first-child`. With point 8 the comments are in the page after hydration anyway, and an empty comment doesn't affect these selectors.
- **Hydration is faster where places stand among other nodes:** 7.9 to 10.8 ms instead of 17.5 to 18.6 for 1,000 rows with three such places each. Parsing takes longer, 5.8 to 7.3 ms instead of 1.2 to 1.6. Together that is 14 to 18 ms instead of 19 to 20. Where each place is the whole content of an element, nothing changes.
- **The code for hydration doesn't get smaller,** only 6 bytes. The string bundle gets 117 bytes more, because the server has to see whether a place is the whole content of an element.
- **A `Mismatch` leaves no trace,** because hydration inserts nothing during its walk. This removes the defect that the comments of the browser had.
- **Price in HTML:** in those 1,000 rows, 64,273 bytes instead of 43,273, and 3,441 instead of 3,098 with Brotli. Most pages have fewer such places.
- **A new condition:** whatever changes the HTML on its way must keep the comments. A tool that strips them makes the hydration fail.
- **A second condition:** the server and the browser have to nest their literals in the same way. Without comments, a list in a place and a literal that is only this list give the same HTML. With them, the literal has a comment more. The compiler makes both sides from one view, so this costs it nothing, but HTML or a server's view that is written by hand has to follow it.
- **Not solved in the experiment:** in `title` and `textarea`, the parser reads a comment as text. So a place there has to be the whole content, as in `<title>${content(`${name} – Shop`)}</title>`, or the server has to know these elements. The first is recommended.
- **Possible later, and not tried:** a text that differs among other nodes could be corrected in its place, because its end is known. Today the template around it is made again.

### 13. The core handles only what the server can send

**Decided by the owner:** the core of opastin works only with values that the server can write into the HTML. A property with an object or a list, such as for a custom element, isn't one of them, and ydinjs doesn't use such properties either. Support for it can come later in a package of its own, with a name such as `@opastinjs/extended-web-components`, a plugin for the compiler and a part of its own. **It isn't in v1.**

That leaves one use for a property: **what the user can change,** such as `value`, `checked`, `selected` and `open`. In Chromium, Firefox and WebKit, a new `value` attribute changes an `input` until the user types, and nothing after that. `checked` of a checkbox is the same after a click. So the browser has to write the property there, and the server writes the attribute of the same name.

- **`property()` and `PropertyPart` go,** with the options `attribute` and `editable`. A property that the server writes and that the user can't change goes too: an attribute does the same.
- **`field('value', draft)` takes their place.** Hydration keeps what the user typed. A `textarea` has its value as text, for which the experiment has the option `text`.
- **What can't be written any more:** `indeterminate` of a checkbox, `srcObject` and other properties without an attribute. The JSX types of `runtime` leave `indeterminate` out already. A user can set such a property through the element itself.
- **The holes are then** `attribute`, `field`, `content`, `list` and `element`. An own class stays possible for an attribute and a field.
- **The later package needs a hole for which the server writes nothing.** Adding a kind breaks nobody, so v1 doesn't need it. The experiment has one, `part(value, Class)`, and it costs 22 bytes with Brotli. Without it, the third row of the table below is 3,463.
- **Affects:** property 12 of `repo:RD-26`, and the properties 2, 8, 9 and 11 of `repo:RD-18` and 1 of `repo:RD-23`, where they speak of a property that the server couldn't write.

### 14. No unnecessary assignments

The owner's rule for the code of this unit:

- **No second name for a value that an expression already names,** such as `const template = this.#template;`. Read `this.#template` in place.
- **Destructure only what a function returns.** `const { holes } = this.#template;` is the same second name.

**His reason:** both are bad for the size with Brotli. This wasn't measured here. His example of the style is the source of [`@ydinjs/drag`](https://github.com/ausginer/material-x/tree/main/packages/drag/src).

`CONTRIBUTING.md` §Shape has the first rule already, as "Give a value one name", and says when a variable is allowed: the result of a call or a getter, a state that is written later, and a read out of a hot loop. The rule on destructuring goes further, because it has no exception for a getter.

**The prototype doesn't follow it,** for example in `group.ts` (`{ holes }`, `{ parts }`), `hydrate.ts` (`{ holes }`, and the fields of `hole`), `list-part.ts` (`{ template }`) and `property-part.ts` (`element`). The experiment doesn't either, so its code is no example for this. A variable such as `const start = this.#next` in the hydration keeps a state that changes later, and is allowed with its comment.

## Readings

"Experiment" is the state with points 1 to 13, apart from point 5 and the rename in 11.

### Size of `parts`

Bytes with Brotli, for one component. The last column compares with "before".

| Bundle                            | Before | Prototype | Experiment | Change |
| --------------------------------- | -----: | --------: | ---------: | -----: |
| creates, with a list              |  2,523 |     3,075 |      2,425 |   −4 % |
| creates, no list                  |  1,912 |     2,200 |      1,969 |   +3 % |
| creates and hydrates, with a list |  3,140 |     4,395 |      3,485 |  +11 % |
| creates and hydrates, no list     |  2,542 |     3,542 |      3,049 |  +20 % |
| hydrates, with a list             |  3,116 |     4,363 |      3,443 |  +10 % |
| string                            |    687 |     3,441 |      2,862 | +317 % |

How the third row got there: 4,395 in the prototype, 3,734 with points 1 to 4, 7, 9, 10 and the comments at the ends, 3,616 with point 8, 3,571 with point 11, 3,565 with point 12, and 3,485 with point 13.

**With more components the difference shrinks,** because a literal is shorter than the old code for one. These are synthetic components, minified / Brotli, read without point 13:

| Components |         Before |     Experiment |
| ---------: | -------------: | -------------: |
|          1 |  9,608 / 3,191 | 10,584 / 3,625 |
|          3 | 11,688 / 3,448 | 11,215 / 3,775 |
|          5 | 13,785 / 3,693 | 11,859 / 3,924 |
|         10 | 19,058 / 4,155 | 13,485 / 4,258 |
|         20 | 29,744 / 4,978 | 16,822 / 4,699 |

### Size of `runtime`

Brotli.

| Bundle                | Before | Prototype | Experiment |
| --------------------- | -----: | --------: | ---------: |
| `mount`               |  2,556 |     3,158 |      3,029 |
| `mount`, text view    |  3,001 |     3,687 |      3,526 |
| `mount`, every hole   |  4,408 |     5,414 |      4,798 |
| `hydrate`             |  3,821 |     4,614 |      4,181 |
| `hydrate`, text view  |  3,869 |     5,090 |      4,656 |
| `hydrate`, every hole |  5,224 |     6,766 |      5,864 |

### Speed

Read without point 13. Chromium, script only, 1,000 rows, in ms, on a machine with a load of about 40. The noise is large, and "before" itself differs by up to a half between runs.

| Operation          | Before | Experiment |
| ------------------ | -----: | ---------: |
| create             |    9.7 |       12.8 |
| replace            |    8.3 |       10.0 |
| append             |    7.6 |        9.1 |
| change every tenth |   0.29 |       0.46 |
| swap two           |   0.22 |       0.41 |
| remove one         |   0.18 |       0.41 |
| clear              |   0.87 |       1.06 |

With layout, the changes go in both directions, from −19 % to +18 %. **A reading on a quiet machine is owed before adoption.**

### Tests, in Chromium, Firefox and WebKit

- **Random models:** 12,000 updates and 3,000 hydrations give what fresh nodes give, in each engine. The script made two rows with one key in rare cases, which the package doesn't support, so the patch corrects the script. It also leaves the comments out when it compares the page after a `Mismatch`.
- **`runtime`:** its tests use the built `parts`, so `parts` has to be built before each run. Besides the row that was known to fail, these don't pass:
  - 1 expects that a property gets the model's value when the server couldn't write it, which point 13 removes;
  - 2 in Node expect a string without comments.
  - 14 more expected the HTML or the nodes without the permanent comments. The patch corrects what they expect, and they pass.
  - One row passes and reports a `Mismatch` beside it: its server writes a list directly into a place, and its browser writes the list inside a literal of its own. See the condition in point 12.
- **`parts`:** 31 rows fail in each engine, and 10 in Node:
  - 2 expect that a user's own class ends with `[Symbol.dispose]`, which point 7 removes;
  - 4 have a place beside text in `title` or `textarea`, which point 12 doesn't solve;
  - 3 hydrate HTML that is written by hand and has no comments;
  - 11 are about a property that the user can't change, and 1 about the order of writes to a property that the server doesn't write, which point 13 removes;
  - the others expect the old comments or a string without them.
- **The type tests of `parts` don't compile,** because they name `property`.

## For the implementer

- **The random models belong in the package's tests.** They found a defect in the experiment that none of its rows saw: a hydrated row that is made again has other ends than the ones that the list had kept.
- **Without point 12,** the comments that hydration inserts have to go again after a `Mismatch`, because property 18 promises that such a `hydrate` has changed no element.

## Open

1. **Why `runtime` is still about 360 to 790 bytes heavier.** By reading, and not by measurement, it seems to keep its own account of the rows and parts that `parts` has too. This needs a look of its own.
2. **Why the string bundle is four times as large as before.** It has the classes of its templates with it. Property 11 allows that, and the size wasn't expected.
3. **Findings of the review that the experiment leaves as they are:** `reviewer-3` (the same template object after a direct write), `reviewer-8` (an own class for a field) and `reviewer-9` (members at run time that the types don't show).

## How to repeat it

In a clone at `3d53ba8` with its dependencies, apply the patch. Then:

- `node .plan/checks/parts-12/size.mjs` gives the sizes, beside those of "before". The two columns on its right repeat the same value. `size1.mjs` and `many.mjs` compare with the prototype and read the state before point 13 only, because the prototype has no `field`.
- `node .plan/checks/parts-13/run.mjs fuzz` runs the random models, `probe` in place of `fuzz` the cases of the review, and `hydr` the time of a hydration.
- `node html.ts` gives the size of the HTML with and without the comments.
