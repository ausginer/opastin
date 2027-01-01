# Plan: the `runtime` package

The plan for #6. Its contract is `repo:RD-21`, with `repo:RD-3`, `repo:RD-8`, `repo:RD-22`, `repo:RD-23`, `repo:RD-11` and the properties of `repo:RD-2` and `repo:RD-4` that they name. It starts after #4, on whose package it builds. The [feature proof](reviews/runtime-1/feature-proof-reviewer.md) changed the contract, and [the answers](#answers-to-the-feature-proof) say what is left to do.

**What it delivers.** A component runs on the server and gives HTML. In the browser it attaches to that HTML, or renders fresh, and then updates when a signal changes. There is no compiler yet, so the tests write by hand what it will generate.

**What isn't in it:** the compiler and its rules for a view, hot reload, a selector, routing, elements of SVG in the JSX types (`repo:RD-21` property 19 takes those of `HTMLElementTagNameMap`), and what `repo:RD-14` lists as waiting.

## Approach

The prototype's `parts/reactive.js` shows an approach that works, and is evidence and not a draft ([source](https://github.com/ausginer/opastin/blob/c355c9501e7c2c74a50858cd1760c9223d98864c/prototype/holes/parts/reactive.js)). It lacks `repo:RD-22`, `repo:RD-11`, and in `repo:RD-21` the properties 2 to 7, 20 and 21.

- **One effect per part, and an expression that reads no signal is written once.** So an update touches only the places that changed.
- **One mechanism owns what ends:** a scope for each mount, instance, branch, row and run of an `effect`. Whatever is made while it is open ends with it.
- **The engine's own effects are caught with `createModel`,** which is public, and which also catches the effects inside `asyncComputed`. They need no list of their own.
- **Errors and later `runtime`s wait for the end of the running effects.** One signal and one effect of the package do this: an effect that is notified while others run comes after them, in the next round. The end is there when none of the package's effects has run for two rounds. One round isn't enough, because each list inside a list passes a change on one round later ([runtime-4](checks/runtime-4/README.md#witnesses)). Then each waiting error or `runtime` looks whether its scope has ended. This uses only the engine's public functions.
- **All waiting `runtime`s that have no waiting one inside them run in one round,** and then the end is awaited again. So a parent finds in the DOM what its children wrote, also through a plain effect of the engine, and a list costs one round for all its rows. A round for each `runtime` would reach the engine's limit of 100 ([runtime-5](checks/runtime-5/README.md)).
- **Hydration differs from a fresh render in where the nodes come from and in the first step of each part.** Generated code is the same for both. `hydrate` brings the server's nodes, so that a bundle with `mount` alone has none of it.
- **The write of a property that the user can change waits for the end of the running effects too.** Its expression runs with the others, and the write comes after them, unless its scope has ended by then. It comes before any `runtime` that waits, so that a `runtime` reads the model's value from its element. With `@preact/signals-core`, the effect of the signal that was written last runs first, so a range would get its value before its new `max` and cut it. One effect for the whole element would give the right order too, but a change of another attribute would then replace what the user typed ([runtime-3](checks/runtime-3/README.md)). This holds for each such property, so there is no list of elements. In a first render nothing else has been notified yet, so the order of the holes decides: the value's comes after the ones that it depends on (`repo:RD-18` property 5). The code written by hand for the tests has this order, and later the compiler gives it (`repo:RD-25`).
- **A property that the server couldn't write goes through the cursor,** as every first step of hydration does. `finish()` sets it at the end of the walk, and only on an element that is still in the host (`repo:RD-18` property 8). `runtime` has no list of its own for it.
- **A component gives its place a group with the nodes that its view has,** whatever they are. Whether it can repair a mismatch itself is known from its template: it has one root element or not. Otherwise the `Mismatch` goes on to the component outside, and at the end to `hydrate`, which renders the host again.
- **When a row or a branch throws while it is made, `runtime` ends what that one has made.** The rows that the same write had finished before are told by the `parts` list (`repo:RD-18` property 14), and end through the same call as a removed row.
- **The place that failed subscribes to what was read on the way to the error** (`repo:RD-22` property 3): by the expression that threw, and by everything around it that was made in the same try, `init` and the props included. The engine then runs the place again like any other, so there is no queue of failed places and nothing to do at the end of an update. What the failed expression alone read isn't enough ([runtime-7](checks/runtime-7/README.md)). A first render that succeeds should pay next to nothing for it.
- **When hydration throws, `runtime` ends everything that the attempt has made, before it renders again** (`repo:RD-14`, _Who ends the first attempt_). Each row and branch is in the scope of the attempt from the moment it is made, and not only when its list or its place has taken it. `dispose()` of the parts isn't enough: a list whose `hydrate` threw tells no row ([runtime-2](checks/runtime-2/README.md)). A row that a list does tell, after a write that failed, still ends once.
- **An error that leaves `hydrate` puts back what the walk had replaced,** the last replacement first, also when the second attempt of the host throws (`repo:RD-22` property 2).
- **The element that is told of early input is found when the events are sent** (`repo:RD-23` property 1). This is the only place where the package knows elements of HTML: options and radio buttons.

Inside `repo:RD-21` and the named decisions, names, modules and the form of the generated entry are the implementer's. When `parts` turns out to lack something, the question goes to the coordinator at once.

**The manifest:** `@opastinjs/parts` is a dependency. `@preact/signals-core` is a peer, `^1.15.0`, and a development dependency at `1.15.0`.

## Rows and witnesses

A witness is the change that makes the row fail. The expected DOM is the server's string after the browser's parser has read it, or HTML written by hand, as in the [plan of `parts`](parts-plan.md#rows-and-witnesses).

One fixture carries most rows: a small reader with a heading, a field, a list of sentence components, a component whose whole view is a condition with two branches, a component with children, a subtitle and a context that holds a signal. Its server view and its generated code are written by hand, side by side.

| Property | Rows | Witness |
| --- | --- | --- |
| `RD-21` 1 | `mount` and `hydrate`, then the end: no effect runs on a later write, and the host is empty | Leave out the end of a row's scope |
| `RD-21` 1 | `mount`, `hydrate` with early input, and the end of each, inside an effect: a signal that a listener, a `runtime` or a returned function reads doesn't run that effect again | Send the events where they subscribe, and separately end the mount where it subscribes |
| `RD-21` 2 | `runtime` sees its root connected: in the mount, in a new row, in a branch inside a new branch. The order of child and parent, also when the `runtime` of a child opens a component with another one inside. One that ends before its turn doesn't run | Run it when the instance is made, and separately in the order of the heights |
| `RD-21` 3, 22 | A write in `runtime` isn't in the DOM before the return. The `runtime` of the parent and the writer's next line find it there, in the first mount and in a later instance, and the parent also when a plain effect of the engine passes it on. 300 new rows and 120 new components inside each other, all in one batch, each start once. A signal that `runtime` reads doesn't make anything run again | Leave out the batch, separately `untracked`, and separately the new count of quiet rounds after a `runtime` |
| `RD-21` 4 | An `effect`, an effect of the engine, an `asyncComputed` and an `effect` inside an `effect` stop with the instance | Leave out the capture, and separately the scope of a run |
| `RD-21` 5, 6 | The returned function runs once, with the root disconnected, for each of the ways to end | Call it before the removal, and separately twice |
| `RD-21` 7 | The two cases of `effects.mjs`: a condition that subscribes late, and a batch that writes the list before its data. A condition inside one to five lists. No error is reported, and no `runtime` of a component inside starts | Report at once, separately start the `runtime` at once, and separately wait for one quiet round |
| `RD-21` 8, 11 | At least 80 random models with a fixed seed: fresh, updated one after another, and hydrated. During hydration a `MutationObserver` sees no element and no attribute change | Skip the update of a kept row's item |
| `RD-21` 8, 10 | A range whose `max` and value change in one batch, in both orders of the two writes, in the mount and in a row: the value is the model's in the writer's next line, and in the `runtime` of a new row that reads it. What the user chose in a field stays when another attribute of it changes. A row that the same batch removes gets no write of its value | Write the value at once, and separately give the element one effect. Leave out the check of the scope |
| `RD-21` 8, `RD-22` 3 | A new row, a new branch and a new component whose data comes after it: in the same update, with the two writes in both orders and through the link of `repo:RD-3`, and in a later update. What changes is the data, a prop that `init` copied, a condition around the failed code, or a signal that `init` read. Fresh and hydrated. The page is the server's string, and an error that the same update resolves isn't reported. The random models get an effect that passes a change on | Don't subscribe, and separately subscribe only to what the failed expression read |
| `RD-21` 23 | A `select` with `selected` on each option: random options, orders, models and choices of the user, options that come later, and a choice before hydration. Page, model and server agree | None for the browser's part. The choice before hydration has the witness of `RD-23` 1 |
| `RD-21` 9 | A component whose view is a condition, a list, two elements, a text or another component: alone, as a row that moves and goes, with a new `key`, and as the root. Each fresh, hydrated and updated. One gives two slots of a custom element their content | Insert only the first node of a group |
| `RD-21` 12 | One component differs, a deep one and the root: only it has a new element, its first attempt has no live effect and no `runtime`, and a dropped element gets no write. The server has text where a component belongs. A component without a root element of its own differs: the one outside is rendered again, and what is beside that stays. At the root, the host is rendered again, also when only a node after the last one is too many. A row differs after two that matched, in a list and in a list inside a row: the two have no live effect and no `runtime` from the first attempt, also after the end of the mount | Keep the first attempt's scope, and separately its waiting `runtime`s. End the first attempt by `dispose()` of its parts alone |
| `RD-21` 13 | Each kind of ref, while its condition and its rows change | Keep the first `Map` |
| `RD-21` 15, 16, `RD-4` 3 | In Node, from the built package with no DOM: the string, and props with `</script>`, `<!--` and `<script` in a text, read back by the browser's parser and `JSON.parse` | Don't escape `<` |
| `RD-21` 14, 17 to 19, `RD-8` 4, `RD-11` 1, 4 | Type tests, as the probe in [types](checks/runtime-1/types/) has them. `xml:lang` and `xlink:href` are errors ([names](checks/runtime-3/types/names.tsx)) | Each has its `@ts-expect-error` |
| `RD-21` 17, 19 | Type tests: an `init` with a parameter and no annotation, before a `view` that annotates the props and not the model, and an `init` without a parameter. Each attribute that property 19 promises, from the index of attributes in the HTML standard, and `value` of a `select` as an error | Each error has its `@ts-expect-error` |
| `RD-21` 21 | A bundle with `mount` alone has no `Mismatch`, and one with `mount` and every kind of hole has no `ServerCursor` and no `ServerNodes`. One with `renderToString` alone has no `document` and no `effect` | Import one half into the other |
| `RD-3` 1 to 3 | The four cases of the prototype's [props](checks/architecture-1/props.txt), and a new `key` on a component that isn't in a list | Let a copied field follow its prop |
| `RD-8` 1, 5 | The reader is hydrated while it loads, then gets its text. The branch is a list by itself, in a fresh render and in a hydrated one | None: the row guards the combination |
| `RD-22` 2, 3, 5 | An error in an expression, in a new branch, in a new row after another new row, and in the first render, fresh and in the third row of a hydrated list. The place keeps its nodes, the next value shows, the writer's next line runs, the half-made row has no live effect | Leave out the catch, and separately the end of the half-made rows |
| `RD-22` 2 | `hydrate` throws after a repair, after a repair inside a repaired component, and in the second attempt of the host: the host has the same elements as before, and nothing is reported | Leave the repaired element, and separately put them back from the first |
| `RD-22` 4, 7 | An error in one of two `runtime`s, in its returned function and in an `effect`, and a repaired mismatch: the `error` event of `window` has each, and the other instance works | Leave out each call of `reportError` |
| `RD-22` 4 | An `effect` that fails and runs again, or ends, in the same update: nothing is reported. One that fails again is reported once | Keep the error at the end of the effect |
| `RD-23` 1 | Typed and checked before hydration, in native elements and in a custom one: the events come after every `runtime`, in order, and bubble | Send them before the last `runtime` |
| `RD-23` 1 | A choice before hydration among options and among radio buttons, before and after the model's in the document, with a listener that reads `event.target`: one `input` and one `change`, at the `select` or at the checked button, and the model has the choice. Also at the first `pageshow` | Send them to each element that differs |
| `RD-23` 2 | A value set by the test without an event, then a `pageshow`: the model gets it. Hydrated and fresh | Leave out the listener |
| `RD-11` 1, 3 | A signal from a context in a field: the same string on the server, an update in the browser, and the same object in `runtime`. `use` gives the provided value itself on both sides | Wrap it in a new signal |

`RD-23` 2 is tested with an event that the test sends. That Chromium restores a form in this order is the reading of [restore.mjs](checks/runtime-1/restore.mjs), which the feature proof repeats.

**The unit owes a feature proof.** Forms, custom elements, hydration and the order of events rest on what engines implement differently ([rule](../.agents/docs/test-architecture.md#engines-in-development-and-in-review)).

## Answers to the feature proof

The [review](reviews/runtime-1/feature-proof-reviewer.md) read `35cb6d2`. Each finding is accepted. The properties are in `repo:RD-21`, `repo:RD-22` and `repo:RD-23`, and the implementer may argue with them as with the plan.

| Finding | Decision | What is left for the implementer |
| --- | --- | --- |
| `reviewer-1` | The package repairs it: a failed place is tried again when a signal changes that the failed code depended on (`repo:RD-22` property 3) | The code and its rows. The row `should leave the rows when a new row fails after another new one` looks for live effects by a write that the failed rows read, so it needs another way to look |
| `reviewer-2` | `value` of a `select` is excluded, and `selected` on each option takes its place (`repo:RD-21` properties 19 and 23) | The type without `value`, the rows, and the `README.md`: `selected`, and the condition that one option is selected |
| `reviewer-3` | The host stays as it was (`repo:RD-22` property 2) | The code and its rows |
| `reviewer-4` | None of the three calls subscribes the effect around it (`repo:RD-21` property 1) | The code and its rows |
| `reviewer-5` | The code is right and "always" was wrong (`repo:RD-22` property 4) | The row, the `README.md` and the JSDoc of `effect` |
| `reviewer-6` | Every new component with a `runtime` counts (`repo:RD-21` property 22). The package can't see whether one wrote | The `README.md` |
| `reviewer-7` | One field holds one state at a time. The example of `repo:RD-8` is corrected | The same example in the `README.md`, and in the tests that follow it |
| `reviewer-8` | Every attribute that HTML defines, apart from event handlers, `is` and obsolete ones (`repo:RD-21` property 19) | The types, checked against the index of attributes in the HTML standard and not only the ten found |
| `reviewer-9` | No decision: `repo:RD-21` properties 12 and 16 say it already | Both texts |
| `reviewer-10` | Property 17 is narrower, and was narrowed again after the implementer's argument in [runtime-8](checks/runtime-8/README.md). The rest needs no decision | The rows for `repo:RD-21` properties 1, 3 and 17 and `repo:RD-22` property 4. The order of a list that has gone costs only memory, so it joins the `pageshow` listener among the witnesses that survive. The new count for a waiting thing gets a row that shows it, or goes |
| Found here | The events for one choice among several elements go where the browser sends them (`repo:RD-23` property 1). `repo:RD-10` lost the user's choice when it was before the model's in the document | The code and its rows |

**`repo:RD-18` comes with `main`** and supersedes `repo:RD-16` under the same property numbers. Its form of the static HTML binds the templates that the tests of `runtime` write by hand. Its conditions on the elements are for the author of a view, so the list in the `README.md` follows them.

### The recheck

| Finding | Decision | What is left for the implementer |
| --- | --- | --- |
| `reviewer-11` | The code stays. The text was too wide (`repo:RD-21` property 23) | The `README.md`: without a selected option the page shows the first one and the model can differ. The two events for it come only in `hydrate` and at the first `pageshow` |
| `reviewer-12` | The code stays. Each radio button of a group has `checked`, or none has (`repo:RD-21` property 23) | The `README.md`, beside the `select`: the condition, with what happens without it |
| `reviewer-13` | Accepted. The conditions on a view are in the JSDoc of `view` in `ComponentDefinition`, as one whole list, because whoever writes a view reads it there. The JSDoc of a call has the conditions of the call, and points to `view` for the rest | The JSDoc. In the list: the nesting, `noscript` and `shadowrootmode`, no expression in `script`, `style` or `template`, the characters, the URL, a value that the field reads back, the keys, and the two choices of property 23. `renderToString` gives up its copy of them. So the list in the `README.md` and this one say the same |
| `reviewer-14` | The code stays. The texts were too wide (`repo:RD-23` property 1). Repaired before the merge, because this unit publishes both texts | The `README.md`, where it describes early input, and the JSDoc of `hydrate`. Both say that the events come only for a field whose `value` or `checked` the view writes, or a `select` with `selected` on its options. Both also say that any other field, and a group of radio buttons without `checked`, keeps what the user did while no event tells the model. In the `README.md` this covers the first `pageshow` too |
| `reviewer-15` | `repo:RD-25` property 1 names the attributes and properties alone. It is for the compiler (#7) | Nothing |
| The order of `value` after `max` | Not a finding. The compiler gives the order, and the `README.md` doesn't name it (`repo:RD-25`) | Nothing |

No row is owed: no code changes, and the conditions are the author's.

**The unit owes a recheck** of the findings and of what their repair changes, in the three engines: the events, the restored form, and the repair that is undone. The speed of a first render is read again, because each first step notes what it may have to read again. It accepted `6ccdbd3`. For the text of `reviewer-14`, the reviewer reads the difference against `repo:RD-23` property 1 and closes both findings in the review. This needs no probe and no run of the engines beside `verify`, as long as only comments and the `README.md` change.

## Order

1. the types, and the fixture with its server view;
2. `renderToString`, contexts and the props as text;
3. `mount`: scopes, parts, conditions, lists, components and children;
4. `runtime`, `effect` and errors;
5. `hydrate`, the repair and early input;
6. the random models.

## Readings

- **Speed,** in Chromium on one machine, against the prototype's hand-written variant on the same engine, with the operations of the plan of `parts`. A result slower than the noise is explained or repaired. Then the reader's operations of [reader.mjs](checks/runtime-1/reader.mjs).
- **Size,** minified and with Brotli, without the peer: `mount` alone, `hydrate` alone, `renderToString` alone. No budget yet. The first two answer whether hydration should load by itself.

## Documentation

The package's `README.md`, with the reader of `repo:RD-8` as its example, `selected` for a `select`, and the published JSDoc with what the caller guarantees: a host in the document, elements that are defined before the call, JSON values as the root's props, signals of one request on the server, and the conditions of `repo:RD-18` property 5 that an author of a view can break, such as the nesting of elements and a safe URL. The package's section in `.agents/docs/architecture.md`, and the package in the list of the root's `vitest.config.ts`. The implementer updates the status of each decision that it implements. Where the compiler has a part too, it says so.
