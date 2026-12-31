# opastin prototype: findings

Status: a prototype in scratch code, not production code. It tests whether one component model can be fast, close to the platform and pleasant to write. Every claim below is either measured in this prototype or marked as open. All browser results are from Chromium only.

## Proposed packages

The owner proposes three packages in this monorepo, under the npm and GitHub organization `opastinjs`, which the owner has created:

| package | contents | depends on |
| --- | --- | --- |
| `@opastinjs/parts` | the template format (static HTML chunks and holes), server serialization of a template, client parts, template preparation, the hydration walk, `Mismatch`, keyed reconciliation | nothing |
| `@opastinjs/runtime` | the signal engine interface and adapters, ownership scopes, `list`, `when`, `fragment`, components, `mount`, `renderToString` | `@opastinjs/parts` |
| `@opastinjs/compiler` | the `.tsx` compiler and its rolldown and Vite plugin | `@opastinjs/runtime` (the code it emits imports it) |

Why parts is its own package: the layer has no signals, no compiler and no components, and its contract is small (`commit(value)` and `adopt(value)`). Server serialization belongs in the same package as the hydration walk, because hydration without markers works only while both read the same template format.

Why the compiler is its own package: it needs oxc and magic-string at build time, and an application that imports the runtime must not install them.

Separate task: the release process assumes the `@ydinjs` scope. The tag format `@ydinjs/<name>@<version>`, the `Release tags` ruleset on `refs/tags/@ydinjs/**`, the `release.yml` input `package=<name>`, the exact-version check for `@ydinjs/*` dependencies, the npm token scope and `.agents/docs/releasing.md` all need to accept a second scope.

## Component model

One component per `.tsx` module:

- `init(props, use)` returns the model, a plain object. It runs on the server and in the browser. `use(Context)` reads a context; in the browser it may return a signal, which the model keeps, so a context such as the language can change.
- The view is a function named like the component: `CountrySearch(props, model, refs)`. It is pure. The server runs it as written. The compiler turns it into a signal graph for the browser.
- `runtime(props, model, refs)` runs in the browser only, once per instance. It receives props and model fields as signals and attaches event listeners through refs.

Only root props cross the wire. The model is not serialized: both sides derive it from props.

Refs are declared as data:

- `E`: one element, always present.
- `Map<Key, E>`: one element per row of a keyed list.
- `E | null`: an element inside a condition.

`Live<Refs>` turns the ones that can change into read-only signals for `runtime`. A list ref changes only when rows are added, removed or reordered.

Events use delegation: a listener on an element that is always present, and a `rowOf(map, event)` helper that finds the row by `contains`. A child component tells its parent about a change through ordinary DOM events: they bubble through light DOM. The prototype needs no callback props.

## Compiler rules

The prototype compiler (`compiler/compile.mjs`, about 340 lines) uses oxc-transform to remove types, oxc-parser to read the result, and magic-string to write the output. It emits one module with the server view as written and a `client` function that builds the graph.

- A `const` in the view whose value reads a prop, a model field or another such `const` becomes `computed`. Other `const`s stay plain.
- Every JSX expression becomes a part:
  - the only child of an element: `text` (text or children, written with `textContent` or the text node's data);
  - among other children: `child`;
  - an attribute: `attr`; `value` and `checked`: `prop`, compared with the DOM;
  - `ref={refs.x}`: the node itself.
- `.map` with an arrow that returns an element or a component with `key` becomes a keyed list. The row function runs once per key and receives the item as a signal.
- A destructured row field becomes its own `computed`. The field that is the key never changes, so the compiler reads it once.
- A hole that reads no signal is written once, without an effect.
- Inside a row keyed by `id`, `id === source` becomes a selector: a change reruns two rows, not all of them.
- `cond && <A/>`, `cond ? <A/> : <B/>` and their nesting, with elements, components, `null`, `false` or `undefined` as results, become a block that shows one branch at a time. The server and the client evaluate the same structure, so `0 && <A/>` shows nothing on both.
- A named import from a `.tsx` module is a component. The compiler imports the whole module, because it needs `init`, the view, `client` and `runtime`.
- Children of a component and JSX in a prop become a fragment: a template with several roots. The parent binds its holes to the parent's own signals. The component only places it.

The compiler refuses, with the source in the message: `let` or `if` before `return`, a row without `key`, destructuring in a `const`, spread attributes, JSX inside other expressions, refs inside the children of a row component or of a component in a condition.

## Runtime

- **Parts** (`parts/dom.js`): `AttributePart`, `PropertyPart`, `NodePart`, `ChildNodePart`, `ListPart` and `BlockPart`, named after the DOM Parts proposal. The prototype uses the proposal's vocabulary and does not implement the proposal. A group of nodes (text, rows, a component, children) keeps its nodes in memory. An empty group keeps an empty text node in its place.
- **Binding** (`parts/reactive.js`): one effect per part; compiled sources are plain functions. The signal engine is an object with six functions: `signal`, `computed`, `effect`, `untracked`, `batch` and `isSignal`. The adapter for @preact/signals-core is 2 lines; the adapter for alien-signals is 13 lines, because it wraps getter-setter functions into objects with `.value`. Every effect belongs to an ownership scope; a removed row, a hidden branch or a disposed mount disposes its effects.
- **Server** (`rt.js`): `renderToString` runs `init` and the view, and `toHTML` joins chunks and escaped values. With `setMarkers(false)`, which the parts runtime needs, it writes no comments.

## Hydration without markers

The server HTML contains no comments. The client walks the server's nodes in document order together with the template. It learns each group's size from its value, which the client computes as the server did:

- a list takes as many elements as it has items;
- a component or a branch takes one element;
- a fragment takes its template's roots;
- text that the HTML parser joined with a neighbor is split with `splitText` at the length of the known value;
- an empty group gets an empty text node.

The walk resolves holes lazily, in the order the compiled code binds them, so the compiled output is the same for a fresh render and for hydration.

If the server's nodes do not match the values, the walk throws `Mismatch`. The nearest component disposes what it created and renders again from the start, and its new element replaces the server's element. Components therefore also limit how much is rendered again.

`value` and `checked` are an exception. A server value that differs from the model cannot be told apart from input that the user typed before the script loaded. The DOM value wins and reaches `runtime` as an ordinary `input` or `change` event.

## Verification

The view is pure, so the server's string is the oracle. `country/test-*.js` compares the browser DOM with the server's HTML for the same model:

| check | result, every variant |
| --- | --- |
| fresh render, 80 random models | 80/80 |
| updates through the same 80 models | 80/80 |
| hydration, 12 cases | 0 element mutations, every element kept, 0 comments; 6 or 7 text operations (`splitText` and empty text nodes) |
| input typed before the script loaded | replayed, result as expected |
| negative controls: a wrong model, a reorder the runtime did not make | both detected |
| effects alive with 250, 1, 0, 250 and 1 rows, then after `dispose()` | 1007, 11, 7, 1007, 11, then 0 (the nested variant: 1010, 14, 11, 1010, 14, then 0) |
| server rendered fewer countries / another language / one renamed country | detected, and the result equals the client's render; in the nested variant only the renamed `CountryRow` is rendered again |

Variants: hand-written output on preact and on alien-signals, compiled flat `CountrySearch.tsx`, compiled `country/nested/` (`CountrySearch`, `CountryRow`, `Status`, `Panel` with children, two conditions). An interaction script also checks a hydrated page: typing before the script loads, checking a row, removing a chip, clearing the query, switching the language through context, and a query with no results.

TypeScript 6 type-checks the nested components, including wrong and missing props, `key` and `ref` on components, and `E | null` refs. The JSX types in `types.ts` cover only the elements the example uses.

## Measurements

js-framework-benchmark operations in Chromium, cross-origin isolated, best of two medians, in ms. Solid 2 is adapted from js-framework-benchmark `keyed/solid-next`. Noise between runs is about ±15%.

| operation | compiled `Bench.tsx` | hand-written parts with selector | Solid 2 |
| --- | ---: | ---: | ---: |
| create 1k | 27.03 (other runs: 20.64, 22.14) | 21.35 | 21.49 |
| replace 1k | 23.96 | 23.29 | 23.60 |
| update every 10th | 6.05 | 6.10 | 5.51 |
| select row | 0.01 | 0.01 | 0.01 |
| swap rows | 1.47 | 1.43 | 1.48 |
| remove row | 1.41 | 1.47 | 1.32 |
| create 10k | 210.94 | 213.62 | 219.97 |
| append 1k | 23.08 | 24.13 | 23.19 |
| clear 1k | 1.90 | 2.32 | 2.00 |

The same operations leave the same table in every framework.

Bundle sizes of the benchmark, minified and brotli-compressed: compiled parts on preact 5.4 KB, Solid 2 19.8 KB, lit 6.7 KB.

`update every 10th` stays 1.1 to 1.3 times Solid's time. A CPU profile of that operation shows about 91% of the time in style and layout, about 5% in the list's reconciliation and about 1.4% in the text parts. Per-field signals did not change the result measurably.

## Rejected or not confirmed

- Getter and setter tuples, proxies, `splitProps` and `mergeProps`: rejected, because destructuring must keep working.
- A model generated from types: rejected. Types are erased, generating values needs the full type checker, defaults are ambiguous, and the initial value depends on props.
- `{{name}}` holes found at run time in each instance: rejected for compiled templates, because paths are computed once per template. The syntax is still a good format for templates written directly in HTML.
- Shadow DOM for children and slots: rejected, because the framework works in light DOM.
- A polyfill of the DOM Parts proposal: rejected. The proposal is still experimental in Chromium, and the March 2025 webcomponents meeting questioned its value and performance.
- Per-field row signals to speed up `update every 10th`: kept, but the expected gain was not measured (see Measurements).
- `querySelectorAll` as a live list ref: rejected. It returns a static `NodeList`.

## Open questions

1. `init` copies props once, like an initial state. When a parent later changes a prop that `init` copied into the model, the child does not see it. A rule is needed; the compiler could warn when `init` copies a prop.
2. A ref on a component is its root element, but TypeScript cannot check the element type, because the view returns `unknown`.
3. Hydration and template preparation added about 0.9 KB brotli. A separate module could load only when a page hydrates.
4. A condition whose result is text, not an element, is not supported yet.
5. A child cannot inspect or iterate its children. The prototype keeps children opaque.
6. Not tested: Firefox, WebKit, asynchronous data, forms beyond one field, routing, error handling, a real application.

## How to run

The prototype reads rolldown, Playwright, oxc, magic-string and TypeScript from `/workspaces/material-x/node_modules`, and its own dependencies from `holes/node_modules` (`aube install` in `holes/`). The country tests read `countries-data/slim.json` beside `holes/`.

```sh
cd holes
aube install
for f in CountryRow Status Panel CountrySearch; do node compiler/compile.mjs country/nested/$f.tsx country/nested/$f.js ../../; done
node compiler/compile.mjs country/CountrySearch.tsx country/CountrySearch.compiled.js
node compiler/compile.mjs bench/Bench.tsx bench/Bench.compiled.js
node build.mjs
VARIANT=nested node run-country.mjs chromium      # also: compiled, parts-preact, parts-alien
FWS=compiled,parts-sel-preact,solid node run-bench.mjs chromium
```

## Files

- `holes/parts/dom.js`, `holes/parts/reactive.js`, `holes/parts/preact.js`, `holes/parts/alien.js`: the parts runtime.
- `holes/rt.js`: the template format, the server renderer, and the earlier holes runtime that the parts runtime replaced.
- `holes/compiler/compile.mjs`: the compiler.
- `holes/country/nested/*.tsx` and `*.js`: the nested example and its compiled output.
- `holes/country/CountrySearch.tsx`, `CountrySearch.compiled.js`, `CountrySearch.parts.js` (hand-written).
- `holes/country/test-*.js`, `holes/run-country.mjs`: the differential tests and the interaction script.
- `holes/bench/`, `holes/run-bench.mjs`: the benchmark.
- `holes/types.ts`: `Signals`, `Use`, `Live` and the JSX types.
- `earlier/pure-view-prototype.zip`: the earlier prototype (steps 1 to 6).
- `earlier/router-screens/`, `earlier/review-check/`: probes from earlier discussions of the owner's router and of a review; not part of this prototype.

Third-party code: the keyed reconciliation is Solid's `reconcileArrays` from dom-expressions (MIT). The Solid benchmark entry is adapted from js-framework-benchmark `keyed/solid-next`.
