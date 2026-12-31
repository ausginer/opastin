# Plan: the `parts` package

The plan for #4. Its contract is `repo:RD-6`, whose properties the numbers below name, and `repo:RD-4` §Properties 1 to 3. It starts after #3, which leaves `packages/parts` as an empty package (`repo:RD-5`).

**What it delivers.** A template can be rendered to HTML in Node, attached to that HTML in a browser without changing an element, rendered fresh, and updated. All of it works with written-out templates and plain values: no signal, no component, no compiler.

**What isn't in it:** what `repo:RD-4` gives to `runtime` and `compiler`. In particular, `parts` reports a mismatch and a property that the user changed, and doesn't render again or send an event. Also out: `select`'s value (an `option`'s `selected` can be a property hole), roots inside `svg`, `moveBefore`, and removal that waits for an animation.

## Approach

The prototype's `parts/dom.js`, and `template` and `toHTML` in its `rt.js`, show an approach that works ([source](https://github.com/ausginer/opastin/blob/c355c9501e7c2c74a50858cd1760c9223d98864c/prototype/holes/parts/dom.js)). They are evidence and not a draft: the prototype was written quickly, and its names are abbreviations.

- **Hydration walks the template and the server's nodes together, and finds holes in document order, when they are asked for.** The place after a group is known only once the group has taken its nodes, so the places can't be computed first. This is the one part that has no simpler form.
- **A fresh instance clones the template and finds its holes by paths,** which are computed once per template. The browser's own parser reads the template, so the paths agree with it. Comments may mark the holes in the inert template, because they never reach the page.
- **The clone is made with `document.importNode`,** for property 13. It costs no measurable time.
- **One part per kind of hole,** each with a write for an update and a separate first step for hydration. The caller that compiled the template knows the kind, so no part looks at its value to find out what it is, except where property 3 lets a place change.
- **Keyed rows are reconciled in place.** Solid's `reconcileArrays` (MIT), which the prototype uses, is good enough. When the code is derived from it, its notice goes into the source and into the published package.

The exports are what `runtime` and generated code need, and no more: the template with its kinds of holes, its rendering to a string, its two ways to become nodes, the parts, and `Mismatch`. Their names are the implementer's, by [technical English](../.agents/docs/technical-english.md). They become a proposal to the architect only if a property can't be met with this set.

## Rows and witnesses

A witness is the change that makes the row fail. A row's expected value is written by hand, or is the server's string after the browser's parser has read it. It is never a second result of the code that is tested. Two DOM trees are compared after adjacent text is joined and empty text is dropped, with the live properties read from the elements.

| Property | Rows | Witness |
| --- | --- | --- |
| 1, 2 | In Node: the string of a template for each kind of hole, with one root and with several, against a string written by hand | Leave out one kind |
| 3 | A place goes through nothing, text, one root, several roots and back, in every order of two. Hydration of each | Keep the old nodes when the kind changes |
| 4 | Each character of the property, in text and in an attribute, parsed by the browser: the value read back is the value given | Remove each escape, one at a time. The first line feed has its own row for `pre`, `listing` and `textarea` |
| 6 | Fresh nodes for each hole and group | Write one hole into its neighbor's place |
| 7 | At least 80 random models with a fixed seed, over a template with nested lists, conditions and text, written one after another into one instance | Skip the removal of a row, and separately a move |
| 8 | The same models hydrated. A `MutationObserver` sees no element and no attribute change, every element is the same object, and there is no comment | Replace an element by its clone during the walk |
| 8 | A property that has no form in HTML is set by hydration | Skip the write |
| 9 | One row per kind of difference in the property. Each throws `Mismatch`, and no element has changed | Remove that comparison |
| 10 | A text of 200,000 characters between two others hydrates, and a later write replaces all of it. **Only WebKit shows this** | Compare with the first node alone |
| 11 | Text typed and a box checked before hydration stay, and the caller learns of each. A write of the old value after the user's edit reaches the element | Compare with the last written value |
| 12 | Add, remove, swap, reverse and shuffle by key: a kept key has the same element. Appending and removing move no other row | Make the rows new each time |
| 13 | A defined element's accessor gets the value, in a fresh render and in a list's new row | Use `cloneNode` |
| 14 | A removed row, a replaced template and a cleared list each tell their creator once | Leave out the call, and separately make it twice |
| `repo:RD-4` 3 | In Node, the built entry loads and renders a string with no DOM | Touch `document` when the module loads |
| `repo:RD-4` 3 | A bundle that only renders a string has no browser code, and one that only attaches has no escaping code | Join the two halves in one object |

Property 5 has no row: it is documentation.

**The unit owes a feature proof.** Properties 4, 6, 8, 10, 11 and 13 rest on the parser, on forms and on custom elements, which engines implement differently. So their witnesses run in the three engines there ([rule](../.agents/docs/test-architecture.md#engines-in-development-and-in-review)).

## Order

Each step ends with its rows green, so a problem in the format shows before the code that builds on it:

1. the template format and the string;
2. fresh nodes and the parts for attributes, properties, text and elements;
3. hydration of these;
4. places that hold templates, then lists, each fresh, updated and hydrated;
5. the random models.

## Readings

- **Speed,** in Chromium, against the prototype's `ListPart` with the same rows on the same machine: create 1,000 and 10,000 rows, append 1,000, change every tenth, swap two, remove one, clear. A result slower than the noise, which was about 15% in the prototype, is explained or repaired.
- **Size,** minified and with Brotli: the whole entry, only attaching, only rendering fresh, and only the string. No budget yet. The difference between the second and the third answers whether hydration should be a module of its own ([open questions](00-index.md#open-questions)).

## Documentation

The package's `README.md`, the published JSDoc with the conditions of property 5 and the ones that properties 12 and 13 put on the caller, and the package's section in `.agents/docs/architecture.md`. The implementer updates the status of `repo:RD-6` and, for its part, `repo:RD-4`.

The package gets a record of its own, with a row in `SCOPES`, when its first decision is made. Until then this plan and the decisions stay here.
