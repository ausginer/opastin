# Architecture

What the packages are made of today. The source is the authority, and this document names where to look.

Both packages are early code from before this repository's present rules. Nothing is released, so [`CONTRIBUTING.md`](../../CONTRIBUTING.md) §8 applies: a shape that turns out wrong is replaced, not kept.

## `@opastin/html`

It renders tagged templates once and lets signals update the places where they stand. There is no virtual tree and no second render: `render()` replaces the container's children.

1. **`html`** (`html.ts`) returns a `TemplateResult`, a branded record of the strings and the values. It touches no DOM.
2. **`renderRaw`** (`render.ts`) joins the strings into one HTML text. A value that has to stay live is replaced by a unique marker: a signal, a directive, a nested template or an array of them, a function, a node or `nothing`. Any other value is written into the text as it is.
3. **The browser's parser** turns the text into nodes through a `<template>`. The walk over the result finds the markers in text, in attribute values and in attribute names, and makes a part for each.
4. **A part** (`parts.ts`) is one place that can be set. The first character of the attribute's name chooses it: `.` a property, `?` a boolean attribute, `@` an event, and none an attribute. A marker in the text is a child part, and one in the place of an attribute's name is an element part.
5. **A setter** resolves what it gets. It subscribes to a signal, calls a directive with the part, renders a nested template, and writes anything else.
6. **`Disconnector`** (`disconnector.ts`) ends a part's subscriptions when a `MutationObserver` on the container sees the part's host removed.

A **directive** (`directive.ts`) is a callback that gets the part, and may return a function that ends its work.

**A plain value isn't escaped.** A string that stands in a template is parsed as HTML together with the template. A caller that shows text from a user passes it through a signal or as a node.

`@preact/signals-core` is a peer dependency, because a signal of another copy isn't an instance of this copy's `Signal`.

## `@opastin/dom-parts`

An experiment with the DOM Parts proposal, separate from `html`, which has its own parts. `Part` holds a value and whether it has been committed, and `commit()` writes it. `ChildNodePart`, `AttributePart`, `PropertyPart` and `EventListenerPart` each write one kind of place, and `AttributePartGroup` joins several fragments into one attribute's value. No entry exports them.

## Tooling

- **aube** installs the workspace from `package-lock.json`. **Nx** runs a recipe in each package, and **just** names the recipes, at the root and in each package.
- **tsdown** builds a package's `src/` into its root, where its `exports` point. The output is ignored by git.
- **Vitest** runs the tests, as [test-architecture.md](test-architecture.md) says.
- **oxfmt** formats, and **oxlint** and **ESLint** lint, each with the rules that the other doesn't have.
- **`.scripts/`** has what the agents' work needs: the sessions' start (`cl.sh`), the coordinator's command, the record's resolver and the numbers of its entries, and the gate's scope.
