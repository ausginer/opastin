# Plan: the `parts` package

The plan for #4. Its contract is `repo:RD-16`, whose properties the numbers below name, and `repo:RD-4` §Properties 1 to 3. It starts after #3, which leaves `packages/parts` as an empty package (`repo:RD-5`).

**What it delivers.** A template can be rendered to HTML in Node, attached to that HTML in a browser without changing an element, rendered fresh, and updated. All of it works with written-out templates and plain values: no signal, no component, no compiler. Custom elements are normal content of a template, because the first application is made of them.

**What isn't in it:** what `repo:RD-4` gives to `runtime` and `compiler`. In particular, `parts` reports a mismatch and a property that the user changed, and doesn't render again or send an event. Also out: `select`'s value (an `option`'s `selected` can be a property hole), roots inside `svg`, `moveBefore`, and removal that waits for an animation.

## Approach

The prototype's `parts/dom.js`, and `template` and `toHTML` in its `rt.js`, show an approach that works ([source](https://github.com/ausginer/opastin/blob/c355c9501e7c2c74a50858cd1760c9223d98864c/prototype/holes/parts/dom.js)). They are evidence and not a draft: the prototype was written quickly, and its names are abbreviations.

- **Hydration walks the template and the server's nodes together, and finds holes in document order, when they are asked for.** The place after a group is known only once the group has taken its nodes, so the places can't be computed first. This is the one part that has no simpler form.
- **A fresh instance clones the template and finds its holes by paths,** which are computed once per template. The browser's own parser reads the template, so the paths agree with it. Comments may mark the holes in the inert template, because they never reach the page.
- **An empty place is marked by an empty comment,** made in the browser. It isn't assigned to a slot, `:empty` ignores it, and `normalize()` keeps it. An empty text node, which the prototype uses, hides a slot's fallback content.
- **The clone is made with `document.importNode`,** for property 13. It costs a little script time for new rows, which the layout that follows hides ([reading](checks/parts-1/README.md#speed)).
- **One part per kind of hole,** each with a write for an update and a separate first step for hydration. The caller that compiled the template knows the kind, so no part looks at its value to find out what it is, except where property 3 lets a place change.
- **Keyed rows are reordered in place, by the longest sequence that keeps its order.** Solid's `reconcileArrays`, which the prototype uses, doesn't meet property 12: it takes a row that stays out of the document and puts it back ([reading](checks/parts-1/README.md#reordering)).
- **A list asks each row for its first and its last node when it needs them,** as a place does, because a place at the end of a row changes its nodes. A row with one element moves as that element, without another step. A [patch](checks/roots-1/list-part.diff) shows that this is enough, and is evidence and not a draft.

The exports are what `runtime` and generated code need, and no more: the template with its kinds of holes, its rendering to a string, its two ways to become nodes, the parts, and `Mismatch`. Their names are the implementer's, by [technical English](../.agents/docs/technical-english.md). They become a proposal to the architect only if a property can't be met with this set.

## Rows and witnesses

A witness is the change that makes the row fail. A row's expected value is written by hand, or is the server's string after the browser's parser has read it. It is never a second result of the code that is tested. Two DOM trees are compared after the comments of empty places are dropped and adjacent text is joined, with the live properties read from the elements. For a property hole, they stand for the attribute or the text that the server writes (property 6).

The custom elements in the rows are small ones that the tests define, each with the one behavior that its row needs. `@ydinjs/material-x` isn't on npm and doesn't become a dependency. Its real elements were read for `repo:RD-7`.

| Property | Rows | Witness |
| --- | --- | --- |
| 1, 2 | In Node: the string of a template for each kind of hole, with one root and with several, against a string written by hand | Leave out one kind |
| 3 | A place goes through nothing, text, one root, several roots and back, in every order of two. Hydration of each | Keep the old nodes when the kind changes |
| 4 | Each character of the property, in text and in an attribute, parsed by the browser: the value read back is the value given | Remove each escape, one at a time. The first line feed has its own row for `pre`, `listing` and `textarea` |
| 6 | Fresh nodes for each hole and group | Write one hole into its neighbor's place |
| 7 | At least 80 random models with a fixed seed, over a template with nested lists, conditions, text and a custom element with children, written one after another into one instance | Skip the removal of a row, and separately a move |
| 8 | The same models hydrated. A `MutationObserver` sees no element and no attribute change, every element is the same object, and there is no comment outside an empty place | Replace an element by its clone during the walk |
| 8 | An empty place inside an element whose default slot has fallback content: the slot has no assigned node and shows the fallback. Three rows: hydrated, fresh, and after an update to nothing and to an empty string | Mark the place with an empty text node |
| 8 | An element whose attribute is the default of a property, as `value` of `input` is, still follows the attribute after hydration | Write the property during hydration |
| 8 | A property that has no form in HTML is set by hydration | Skip the write |
| 8 | A group differs, catches its `Mismatch` and returns fresh nodes. The setter of a property without a form in HTML runs once, on the new element, and never on the old one. The groups beside it get theirs | Write to every element |
| 5, 6, 7 | A range whose value has its hole after `min`, `max` and `step`: fresh, hydrated, and updated to limits that the old value or the new one didn't fit | Put the value's hole first |
| 5, 6 | A static `xlink:href` in an `svg`: the fresh attribute has the namespace of the server's | None: the row guards the condition |
| 9 | One row per kind of difference in the property. Each throws `Mismatch`, and no element has changed | Remove that comparison |
| 9 | A property hole that the user can't change, written by the server with an old value: as an attribute, and as text. Each throws `Mismatch`. One that the user can change doesn't, also when the element has written the change into its attribute, as `details` does | Leave out the comparison, and separately make it for every property hole |
| 6, 9 | An element that gives itself an attribute when it connects hydrates, and its fresh render counts as equal | Compare the attributes that the template doesn't name |
| 5, 8 | A page whose parser has made a shadow root from a declarative one hydrates | None: the row guards the condition |
| 10 | A text of 200,000 characters between two others hydrates, and a later write replaces all of it. **Only WebKit shows this** | Compare with the first node alone |
| 11 | Text typed and a box checked before hydration stay, and the caller learns of each, also for a property hole of a custom element. A write of the old value after the user's edit reaches the element | Compare with the last written value |
| 3, 12 | Rows with one root, with two, and with a place at one or both ends that changes between nothing, text, one element and two: at least 200 random lists, fresh, updated and hydrated. A moved row with two roots keeps both elements | Move only the first and the last node, and separately insert before the last node of the next row |
| 12 | Add, remove, swap, reverse and shuffle by key: a kept key has the same element. Appending and removing move no other row | Make the rows new each time |
| 13 | A defined element's accessor gets the value, in a fresh render and in a list's new row | Use `cloneNode` |
| 14 | A removed row, a replaced template and a cleared list each tell their creator once | Leave out the call, and separately make it twice |
| 14 | A new row, then one that throws, in one write: the first one's creator is told once, and no creator of a row that stays is told | Leave out the call |
| 15 | A row and a template that throw while they are made: the place has the nodes that it had, the caller gets the error, and the next write shows, also with the same function | Remove the old nodes first, and separately keep the failed value |
| 16 | In Node: 16,000 rows with a line feed after each hole, and the same with values that start with one, take at most ten times as long as without, by the fastest of several runs. The rows of property 4 for the first line feed also cover a start tag with an attribute hole, and one with `>` in an attribute | Search the whole string at each line feed |
| `repo:RD-4` 3 | In Node, the built entry loads and renders a string with no DOM | Touch `document` when the module loads |
| `repo:RD-4` 3 | A bundle that only renders a string has no browser code, and one that only attaches has no escaping code | Join the two halves in one object |

Property 5 has no row of its own: it is documentation. The rows that name it guard cases in which its conditions are met.

**The unit owes a feature proof.** Properties 4, 6, 8, 10, 11 and 13 rest on the parser, on forms and on custom elements, which engines implement differently. So their witnesses run in the three engines there ([rule](../.agents/docs/test-architecture.md#engines-in-development-and-in-review)).

## Order

Each step ends with its rows green, so a problem in the format shows before the code that builds on it:

1. the template format and the string;
2. fresh nodes and the parts for attributes, properties, text and elements;
3. hydration of these;
4. places that hold templates, then lists, each fresh, updated and hydrated;
5. the random models.

## Readings

- **Speed,** in Chromium, against the prototype's `ListPart` with the same rows on the same machine: create 1,000 and 10,000 rows, append 1,000, change every tenth, swap two, remove one, clear. A result slower than the noise, which was about 15% in the prototype, is explained or repaired. **Accepted:** new rows cost about 1 µs more script time each. A part of it is `importNode`, and with layout the difference is inside the noise.
- **Size,** minified and with Brotli: the whole entry, only attaching, only rendering fresh, and only the string. No budget yet. The difference between the second and the third answers whether hydration should be a module of its own ([open questions](00-index.md#open-questions)).

## Documentation

The package's `README.md`, the published JSDoc with the conditions of property 5 and the ones that properties 12, 13 and 14 put on the caller, and the package's section in `.agents/docs/architecture.md`. That document's table names `repo:RD-6`, and `repo:RD-16` comes in its place. The implementer updates the status of `repo:RD-16` and, for its part, `repo:RD-4`.

The package gets a record of its own, with a row in `SCOPES`, when its first decision is made. Until then this plan and the decisions stay here.
