# Plan: the interface of `parts`

The plan for #17. Its contract is `repo:RD-27`, whose properties the numbers below name. It supersedes `repo:RD-26`, and `repo:RD-18` once it is implemented.

**What it delivers.** `parts` can be used well on its own, and `runtime` is built on what it publishes.

**Where it stands.** The [prototype](checks/parts-12/README.md) of `repo:RD-26` is on this branch at the normal source paths (`20517eb`), with `runtime` on top of it. It was [reviewed](reviews/parts-interface-2/prototype-reviewer.md), and the owner has tried it. He keeps its form, and agreed to [14 points](checks/parts-14/findings.md) that make it simpler and smaller. The next step is to change the prototype so that it meets the contract, and to give it its rows. That is the production code of the unit.

**The branch starts at `7b2e879`,** which is "before" in every comparison.

## Approach

[`experiment.patch`](checks/parts-14/experiment.patch) tried the points, apart from the returned list (19) and the owner's rule on assignments. It is evidence and no model: the implementer designs the code, and may argue with each choice here. What it shows:

- **One queue in the package (16)** in place of each class protecting itself. The checks in the middle of a write, the one for the focus, the `try` around a removal and the second write of a property then have no purpose, and go.
- **Hydration as a function that calls itself for each element.** It collects the writes, the templates to make again, the differences and the fields, and applies them after the walk. A cursor with steps into and out of an element needed more code for the same result.
- **A list that compares its rows by key only (13),** without the search for equal rows at both ends. The fewest possible rows still move.
- **Each place has its comment for as long as it exists (21),** so the ends of a group are plain fields, and `NodeRange` goes. Hydration takes the comments from the server's HTML.
- **Each hole function is beside its part.** `element()` has no class, so it is beside `html`.
- **No getter for data that changes,** because it reads as a plain field.

The function that turns an attribute's value into text or `null` is named `toAttributeText`.

**The owner's rule for the code of this unit: no unnecessary assignment.**

- No second name for a value that an expression already names, such as `const template = this.#template`. Read it in place.
- Destructure only what a function returns. `const { holes } = this.#template` is the same second name. This goes further than `CONTRIBUTING.md` §Shape, which allows a variable for a getter.
- A pattern in a parameter or in the head of a loop gives a value its first name, so the rule doesn't reach it. That is the architect's reading.
- A variable that keeps a state which is written later stays, with its comment.

The prototype and the experiment don't follow the rule. Its reason is the size with Brotli, which wasn't measured.

## What the experiment leaves wrong

Each was seen in a [probe](checks/parts-14/README.md), and the variant beside it is a proof that it can be corrected, for the bytes in `size.txt`.

1. **`create`, `hydrate` and an insertion don't hold back the writes that start in them (16).** In Chromium, `blur` then breaks an insertion, and leaves a row after `hydrate`.
2. **The server takes a place after `<path/>`, or after `<param>`, for the whole content of its element (22).** It has to know an element that ended itself, and every element that never has an end tag.
3. **A place writes the same template object again or not by other rules than a group (13).**
4. **A field with a number is told as changed (28).** `runtime` has a comparison of its own for `pageshow` (`repo:RD-23` property 2), which follows the same rule.
5. **`part()` is there,** and isn't in v1 (5).
6. **The published JSDoc and the `README.md` say what no longer holds,** such as that the string has no comment.

## Work

1. **`parts`:** the contract, with the rows below.
2. **`runtime` on it,** with the changes that `repo:RD-27` names for `repo:RD-21` and `repo:RD-23`. One thing needs care: an error in a write of `parts` that waited goes to `reportError`, and its caller goes on before the nodes have left the page. `runtime` ends what was there right after its write, and tries a failed place again. So **no write of `runtime` waits in the queue of `parts`,** also when an element of the first render sets a signal (`repo:RD-21` property 5, `repo:RD-22` property 3).
3. **The first flow,** in `examples/shopping`, with the returned differences and `ClassNames` with a text.
4. **The published JSDoc and both `README.md`.** Beside the conditions of property 24, they say:
   - a write from inside another one, and one from `setup`, can't be read back at once (16, 20);
   - the same template object is never written again (13);
   - a record that stands in a place gets a key, and so do fields that a condition before them can shift (17);
   - a class of the user's own isn't in the order of writes when the page calls it (16);
   - `setup` runs once, so a listener looks up the present item by its key;
   - a list in a template of its own loses less when the server's HTML has a row too many or too few (18).
5. **`.agents/docs/architecture.md`:** the modules of `parts`, its contract, and the line on markers.
6. **The status** of `repo:RD-27`, `repo:RD-18`, `repo:RD-21`, `repo:RD-23` and `repo:RD-4`.

**One part waits for the owner:** whether a difference inside an inner template with a key counts for the one around it (17). Until he answers, it stays as in the experiment, and its row waits. Nothing else depends on it.

## Rows and witnesses

The rows of both packages that hold stay. A row that expects what the contract no longer says changes with it: the comments in the HTML, `[Symbol.dispose]()`, `property()` and `onDifference`. The new rows, each with the change that has to make it fail:

| Property | Row | Witness |
| --- | --- | --- |
| 16 | A write to a part of a group, of a next row and to the list of a group, from an element that the group is writing. The later value stays | Writes don't wait |
| 16 | A write that waited and throws: the outer write goes on, the other waiting ones run, and `reportError` gets the error | The error isn't caught |
| 16 | A `blur` writes the list while a group with several roots moves, and while `hydrate` replaces a row. The page has the rows of the last write. Chromium alone fires it | `insert` and `hydrate` don't hold writes back |
| 16 | `create` and an insertion inside a write have their result when they return | They wait too |
| 15 | Three rows with a cleanup, and the first throws. Each cleanup runs once, and `reportError` gets the error. The nodes have gone before | The error isn't caught |
| 13 | After a direct write to a part, the same template object again, for a group, a place and a row: the direct value stays. A new object from the same literal writes its value | The comparison of the objects goes, for each of the three |
| 17 | A form with a key in a place, for another record: the typed text goes, and `replaced` is told | The key isn't read in a place |
| 17 | The same form without a key keeps the text and tells `kept`. This is the limit that the documentation names | — |
| 19, 18 | `hydrate` returns each kind of difference, and the caller writes the group from the list. After a `Mismatch`, the HTML is the same, comments included | A difference is left out |
| 21, 22, 25 | For a place first, between, last, alone among roots and as whole content, each empty and filled: the server's string, and its nodes against new ones, comments included | The comment before a first place is left out, on one side |
| 22 | A place after `<path/>` in `svg`, and after each element that never has an end tag | The server looks only for a start tag before the place |
| 21 | An empty place matches `:empty`, is assigned to no slot, and the element after it matches `:first-child` | The comment is an empty text |
| 28 | A field with a number, and one with a class of the user's own, when nobody typed: no difference. The same after typing: `kept` | The comparison reads the value and not its text |
| 5, 7 | The types: no hole for another property, and no list as the value of an own class | — |
| 25 to 28 | **The random models of [`fuzz-comments.ts`](checks/parts-14/fuzz-comments.ts) become rows,** with a fixed seed and a number that fits a test run. They compare the comments too | The ends of a row that was made again aren't updated |
| `runtime` | In the first render, an element sets a signal that changes a place. The cleanup of what was there runs after its nodes have left, and a place that throws is tried again | The write waits in the queue |

The models found a defect of the experiment that no other row saw, so they are not optional. `runtime`'s tests use the built `parts`: build it before each run.

**The unit owes a feature proof,** because it rests on the parser, on focus and on custom elements.

## Readings

- **Size,** with [`size.mjs`](checks/parts-14/size.mjs) or its successor, for the bundles in `repo:RD-27` §What it costs. A bundle with browser code that is more than 50 bytes above the column "Decided" is reported with its cause. The returned list (19) isn't in that column, so give its share. This is a report and not a gate.
- **Speed, on a quiet machine, before adoption:** the operations of [`speed.mjs`](checks/parts-12/speed.mjs), the first render of a long text, and the hydration of a list with places among other nodes, against `7b2e879`. Every reading so far had other work beside it. The owner sees it before the pull request merges.

## Answers to the review

| Finding | Answer |
| --- | --- |
| `reviewer-1`, typed text in another record | **Accepted.** A key in a place counts as in a list (17). Fields without a key that a condition shifts stay unprotected, and the documentation says so: without a key nothing tells the two apart. How far a difference inside an inner record reaches is the owner's question |
| `reviewer-2`, the last write | **Accepted,** the first of its two ways: the later write wins everywhere (16). The price is that it waits. A part of the user's own class that the page calls itself is the one exception, and is named |
| `reviewer-3`, the same template object | **Accepted,** as one rule for the three: it is never written again (13). `runtime` needs that for its rows. `group.write` changes, and not the list |
| `reviewer-4`, a cleanup that throws | **Accepted.** The others run, and the error goes to `reportError` (15) |
| `reviewer-5`, the sizes | **Accepted.** `repo:RD-27` corrects the expected 3 % and the kilobyte for the string, and has the table against "before" |
| `reviewer-6`, the first render of a long text | **Accepted.** The reading on a quiet machine is owed, and names this case |
| `reviewer-7`, `onDifference` before the group | **Accepted.** `hydrate` returns the differences beside the group (19) |
| `reviewer-8`, an own class for a field | **Accepted,** the first of its two ways: a field that nobody changed isn't told, because the comparison is between texts of the server (28) |
| `reviewer-9`, members that the types don't show | **The property was too wide, and is narrower now** (3): the types are the interface, and nothing is promised of other members. The harm that `repo:RD-24` named was a user's class that extends one of the package and replaces a member without an error. No such class is exported. To hide the members costs an object for each group or a private channel between the modules, and a caller who reads past the types isn't correct use (`CONTRIBUTING.md` §1.1) |

Of its smaller observations, two are in the contract: a group that has ended isn't inserted again (15), and an own class writes after its group has ended (16). Two go into the documentation: the cost of a missing row, and `setup` with its first values. A class whose constructor takes an `HTMLInputElement` stays a type error, because the hole doesn't know its element.

## What the design session left open

1. **Why `runtime` is still heavier than before.** For `mount` it is `runtime`'s own code: 344 bytes more, of 390 in all with every kind of hole. For `hydrate`, 146 of 640 are its own, and the rest is `parts` ([size.txt](checks/parts-14/size.txt)). By reading, both packages keep the rows of a list by key, and `runtime` keeps its holes until their parts come. Whether one of the two can go may need another interface between them, so it is work of its own after this unit, and the implementer doesn't look for it here.
2. **Why the string bundle is four times as large.** The class in a hole brings the code of the browser: `content()` 1,353 bytes, `list()` 429. It stays, because no browser loads it. A server's build without the classes is possible later, and needs a hole without a class.
3. **`reviewer-3`, `reviewer-8` and `reviewer-9`:** above.

## What isn't in this unit

Properties with objects or lists for custom elements, which the owner put outside v1, and `part()` for them. Attributes with static text around a hole, parts of the user's own for content, a hole without a class for a smaller server bundle, streaming, and a correction in its place of a text among other nodes, which the comment after it would allow now.

## What the prototype answered

The questions of the first plan and their answers are in [parts-12](checks/parts-12/README.md). `runtime` needs nothing that isn't published. Its effects get the parts through `setup`. The package sees by itself what is the whole content of an element. The probes before it are [parts-10](checks/parts-10/README.md) and [parts-11](checks/parts-11/README.md).
