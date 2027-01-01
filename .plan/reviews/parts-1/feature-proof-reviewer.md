# Feature proof: the `parts` package

**Verdict: not accepted yet, with three blocking findings,** at `1a91008839151c156fd885b3e6c0ea101b25b81f` (pull request #12, for #4), read against `main` at `4ff089eb58d57b0fb5cf0ab5f479b3d88e4dda04`. Everything else that the contract asks for holds in Chromium, Firefox and WebKit.

**Contract:** `repo:RD-15`, and `repo:RD-4` properties 1 to 3. **Plan:** [`parts-plan.md`](../../parts-plan.md). **Evidence of this review:** [`checks/parts-3`](../../checks/parts-3/README.md).

| Finding | Tier | Blocks | In short |
| --- | --- | --- | --- |
| `reviewer-1` | A | Yes | `renderToString` takes quadratic time with line feeds |
| `reviewer-2` | A | Yes | `xlink:href` has no effect in fresh nodes and after an update |
| `reviewer-3` | A | Yes | A range's value is cut when its `max` comes later in the template |
| `reviewer-4` | B | No | Property 5 leaves out two conditions on the caller |
| `reviewer-5` | A | No | `finish()` writes properties to the elements that a repair removed |
| `reviewer-6` | B | No | The tests' comparison of two trees ignores an attribute's namespace |

## Scope

**Covered:** the whole source and every test of the package; the plan's rows against the tests and the witnesses; the package's `README.md` and published JSDoc against property 5; the affected files and 42 mutations in the three engines; probes of the parts that are new since the plan was written.

**Not covered:** the real `mx-*` elements; Safari itself; the sizes and the hydration times, which were read from `checks/parts-1` and not repeated; who ends the rows and groups that were hydrated before a `Mismatch`, which the architect has as an open question.

## Findings

### Local id `reviewer-1`, tier A, blocking: `renderToString` takes quadratic time when line feeds follow holes or start values

- **Current behavior.** When the text after a hole, or a value, starts with a line feed, `append` in `render-to-string.ts` searches the whole string written so far for an open `pre`, `listing` or `textarea`. It does that for each such place.
- **Evidence.** [`string-time.txt`](../../checks/parts-3/string-time.txt), for rows such as `<li>{text}\n</li>`:

  | Rows | No line feed | Line feed after the hole | Value that starts with one |
  | --- | --- | --- | --- |
  | 1,000 | 0.7 ms | 16 ms | 16 ms |
  | 4,000 | 6.4 ms | 190 ms | 248 ms |
  | 16,000 | 4.1 ms | 5,954 ms | 6,494 ms |

- **Why it is a problem.** A line break after a hole is ordinary in a template written by hand. The second case needs only text that users typed, so their content can keep the server's single thread busy for seconds. No numbered property covers speed on the server. It blocks because of this effect, and the architect can decide otherwise.
- **Required property.** The time of `renderToString` grows in proportion to its output, whatever the values contain.

### Local id `reviewer-2`, tier A, blocking: `xlink:href` has no effect in fresh nodes and after an update

- **Contract.** Property 6 asks that fresh nodes equal the server's for any template and values, and property 7 asks the same after updates. Property 5 allows a whole `<svg>` in a template and doesn't exclude such an attribute.
- **Current behavior.** The parser gives `xlink:href` on an SVG element its namespace. `AttributePart.write` sets an attribute without one.
- **Evidence.** [`probe.txt`](../../checks/parts-3/probe.txt), line `xlink:href`, the same in the three engines. With `<use xlink:href="#r">`, the server's element refers to `#r` and is 9 wide. The fresh one, and a hydrated one that gets the attribute in an update, have an empty reference and are 0 wide.
- **Why it is a problem.** An icon shows in the server's HTML and is missing when the same template is rendered in the browser. Nothing reports it. The attribute is deprecated in favor of `href`, but existing SVG uses it.
- **Required property.** Either properties 6 and 7 hold for the attributes that the parser puts in a namespace, or property 5 names them as a condition. Which one is the architect's choice.

### Local id `reviewer-3`, tier A, blocking: a range's value is cut when its `max` comes later in the template

- **Contract.** Properties 6 and 7, as above. The value reads back unchanged once all holes are written, so the last condition of property 5 doesn't clearly exclude it.
- **Current behavior.** Holes are written in the template's order. The element limits `value` by the `max` that it has at that moment, which is the default of 100.
- **Evidence.** `probe.txt`, line `range, value before max`, the same in the three engines. For `<input type="range" value={150} max={200}>`, the server's element has 150. The fresh one has 100, and so has one that is updated from 50 of 100 to 150 of 200.
- **Why it is a problem.** The user sees another value in the browser than from the server, and the model isn't told. The order of two attributes has no meaning in HTML, so an author can't know that it matters here.
- **Required property.** Either the result doesn't depend on the order of an element's holes, or the order is a written condition on the caller. Which one is the architect's choice.

### Local id `reviewer-4`, tier B, on the contract, not blocking: property 5 leaves out two conditions on the caller

- **Nesting that the parser changes.** With a `div` in a `p`, an `a` in an `a`, an `li` in an `li`, or text directly in a `table`, fresh nodes keep the nesting and the parser moves the inner node. Hydration throws `Mismatch`, also with the right values. The condition about elements that the parser adds, "such as `tbody`", doesn't say this, and the nesting can come from two templates that are each right.
- **A lone surrogate in a value.** It becomes U+FFFD when the page is sent as UTF-8, so property 4 doesn't hold and hydration throws `Mismatch`. The contract names only the NUL character.
- **Evidence.** `probe.txt`, lines `nesting: …` and `served in chunks`, the same in the three engines.
- **Why it is a problem.** Properties 4 and 6 are written for every value and every template. The contract, the JSDoc of `Template` and `renderToString`, and the `README.md` all read as a complete list.
- **Required property.** The published conditions name both cases.

### Local id `reviewer-5`, tier A, not blocking: `finish()` writes properties to the elements that a repair removed

- **Current behavior.** The `README.md` lets a group catch its `Mismatch`, replace its element and return fresh nodes. The cursor keeps the writes that the failed attempt had deferred, and `finish()` runs them.
- **Evidence.** `probe.txt`, line `a repaired group`, the same in the three engines. The setter of a custom element's property runs twice: once on the fresh element, and once on the old one, which has left the document.
- **Why it is a problem.** A setter that starts a request or subscribes to something does so for an element that nobody sees, and nothing ends it. The page's content is right, and no property forbids it, so it doesn't block.
- **Route.** It belongs to the architect's open question about what was hydrated before a `Mismatch`. `ContentPart.hydrate` and `ListPart.hydrate` also don't dispose of anything when they throw.

### Local id `reviewer-6`, tier B, not blocking: the tests' comparison of two trees ignores an attribute's namespace

- **Current behavior.** `describeNodes` in `tests/support/page.ts` compares an element's namespace, but only the name and the value of an attribute.
- **Evidence.** Read in the source. `AttributePart` writes the same name and value as the parser in `reviewer-2`, so a row for it would pass.
- **Why it is a problem.** The rows of properties 6, 7 and 8 rest on this function.
- **Required property.** The comparison sees a difference in an attribute's namespace.

## What holds

- **Rows with any number of roots (3, 12).** 250 more random models, with lists, templates, texts and empty places as the roots of rows, are right when rendered fresh, hydrated, and written one after another into a fresh and a hydrated instance.
- **The page's own parser.** The tests use `innerHTML`. The same 250 models and a text of 200,000 characters also hydrate from a page that arrives in chunks of 7,001 bytes, and no element changes.
- **The comparison of a property hole (9).** An old attribute or text is a `Mismatch`, and a change by the user isn't.
- **A row that throws (14, 15).** The new rows are told also when the error comes from a kept row's `update` or from reading a key. The place keeps its nodes, and the next write is right.
- **The reordering (12).** The code finds the longest sequence that keeps its order, and the rows check both the fewest moves and the focus.
- **Options of a `select`.** Hydrated, fresh and updated ones agree. When the model selects no option, the browser selects the first, and hydration reports it as changed. That value doesn't read back, so the last condition of property 5 covers it.
- **The list's speed after its last change.** Parts is between 2 % faster and 8 % slower than the prototype in script time, and 16 % faster at changing every tenth row ([`speed.txt`](../../checks/parts-3/speed.txt)). The last change didn't slow it.
- **The plan.** Each of its rows has a test, and each of its witnesses is in `witnesses.mjs`. Its claim that only WebKit splits a long text is right, also for the page's parser.

## What was run

**The affected files,** which are all of the package's tests. `verify` [run 53072001022](https://github.com/ausginer/opastin/actions/runs/53072001022) is a full run on the reviewed head that this review started, and it passed. The 8 browser files passed with 445 of 445 tests in each of Chromium, Firefox and WebKit, and the 2 Node files with 25 of 25. All 470 tests also passed locally in Chromium, in a fresh clone.

**42 mutations repeated in the three engines,** one engine at a time, each with the files of its rows ([`witnesses.txt`](../../checks/parts-3/witnesses.txt)). The machine had other work, and some probes ran beside the ones in Firefox. WebKit catches all 42. Chromium and Firefox catch 41 and miss the one for property 10, as the plan says.

| Property | Mutations |
| --- | --- |
| 3 | The old nodes stay |
| 4 | No escape of `&`, `<`, `"` and a carriage return; no second line feed in `pre`, `listing` and `textarea` |
| 6 | A hole in the place of its neighbor; the element's own attributes are compared |
| 7 | A removed row stays; a row does not move |
| 8 | An element is replaced by its clone; an empty text node, hydrated, updated and fresh; a property is written during hydration; a property without HTML is not set |
| 9 | Another attribute, element and text; a node left in an element and in the host; a property is set before the end; a property is not compared with its attribute, and with its text; every property is compared |
| 10 | Only the first text node |
| 11 | The last written value is compared; the change is not reported |
| 12 | New rows each time; every kept row moves when one does; only the first and the last node of a row move; a row goes before the last node of the next one |
| 13 | `cloneNode` |
| 14 | A template, a row, and a new row that never appears are not told; a row that stays is told when another throws |
| 15 | The old template goes first; the function is kept although it threw; the removed rows go first |

**13 mutations read from the implementer's record in Chromium:** the five for properties 1 and 2; no escape of `>`; no comment; a template, a row and a new row that are told twice; and the three for `repo:RD-4` property 3. Most of them show in Node, and none rests on something that engines implement differently.
