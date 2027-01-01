# Feature proof: the conditions on a template's static HTML

**The [recheck](#recheck) at `ff87a24` accepts the unit.** What follows up to there is the first proof.

**Verdict of the first proof: not accepted yet, with two blocking findings,** at `a24b8c4086c88255b3db5831e1b008f6032ebb2e` (pull request #14, for `#13 r2`), read against `main` at `4dcaf5c`. The two numbered properties of #13 hold in Chromium, Firefox and WebKit. What the plan delivers doesn't: the published conditions aren't complete. Ordinary templates that meet all of them still give another page from the server than in the browser.

**Contract:** `repo:RD-17`, and `#13 r2` with its two amendments. **Plan:** [`template-conditions-plan.md`](../../template-conditions-plan.md). **Evidence of this review:** [`checks/parts-7`](../../checks/parts-7/README.md).

| Finding | Tier | Blocks | In short |
| --- | --- | --- | --- |
| `reviewer-1` | A | Yes | A `&` that ends a static text changes the value after it |
| `reviewer-2` | A | Yes | An attribute hole in `svg` or `math` with a name such as `tabIndex` differs from the server's |
| `reviewer-3` | A | No | A carriage return in static HTML loses or joins a line feed |
| `reviewer-4` | B | No | No condition says plainly that an element has each attribute once |
| `reviewer-5` | B | No | The examples of the nesting exclude valid HTML that works |
| `reviewer-6` | C | No | No row has the spelling `&lt;pre>`, which the conditions lead to |

The behavior in `reviewer-1` to `reviewer-4` is on `main` too. The unit changes no code, so these findings are about what its text promises. What to do about each is the architect's choice.

## Scope

**Covered:** the whole diff; property 5 against the JSDoc of `Template` and the `README.md`; the reasons in `repo:RD-17`; the new rows and their witness; the probe of the plan, run again; the reviewer's own templates and random trees.

**Not covered:** pairs of elements that the parser separates, beyond the ones in #13; properties of `repo:RD-17` other than 4, 5 and 6, which the unit doesn't change; Safari itself.

## What holds

- **The published conditions say what #13 asks for in its property 1,** in both places, in the same order, and with the same meaning as property 5.
- **The two rows of its property 2 pass, and the witness fails both,** in the three engines.
- **The argument for the line feeds is right.** With `<` only where a tag or a comment starts, and no parse error in a start tag, the pattern and the parser agree. None of 20,000 random trees with nested templates, rows and empty places is wrong, beside the 20,000 flat templates of `parts-6`.
- **`probe.txt` of `parts-6` is reproduced** line for line.
- **The status sentences** of `repo:RD-17` and `repo:RD-16` are right, and `renderToString` doesn't change.

## Findings

### Local id `reviewer-1`, tier A, blocking: a `&` that ends a static text changes the value after it

- **Contract.** Property 4: the parser gives back the exact value of every text. The plan: a template that meets the conditions gives the same page from the server and in the browser.
- **Current behavior.** The parser reads the end of the static text and the start of the value as one character reference. The template `<b>?a=1&{place}</b>` with the value `section=2` shows `?a=1§ion=2` from the server, and `?a=1&section=2` in fresh nodes. `a&` before `copy` gives `a©`, and `a&lt` before `;` loses the `;`. It is the same in `title` and `textarea`, and when the value is in a template of its own. Hydration throws `Mismatch`.
- **Why it is a problem.** No condition names `&`, and the one on `<` suggests that the others are free. The result depends on the value: `R&` before `D` is right, so an author can miss it. A page that is never hydrated shows the wrong text.
- **On the decision.** "Why the conditions are enough (4, 5)" argues only for the line feeds, and concludes for property 4 as a whole. The random templates of `parts-6` have no text that ends with `&`, so they couldn't show this.
- **Evidence.** [`probe.txt`](../../checks/parts-7/probe.txt), line `static text that ends with &…`, the same in the three engines, also with the parser of a whole page. With `&amp;` each one is right.
- **Required property.** Every template that meets the published conditions gives back its values exactly, whatever static text is before them.

### Local id `reviewer-2`, tier A, blocking: the case of an attribute hole's name in `svg` and `math`

- **Contract.** Property 6: fresh nodes equal what the parser makes of the server's string.
- **Current behavior.** In `svg` and `math`, the parser writes an attribute's name in lower case, or in the case of its own list, such as `viewBox`. A hole keeps the name as written. So holes named `tabIndex`, `data-itemId` and `viewbox`, and `definitionurl` in `math`, give another attribute than the server's. Hydration throws `Mismatch`, and a fresh `svg` has a `tabIndex` attribute, which isn't `tabindex`.
- **Why it is a problem.** The published condition on these names reads as a complete list, and has only the names with a namespace. The same hole on an HTML element is right, because `setAttribute` writes lower case there, so a name that works on a `b` fails on an `svg`. The first proof of `parts` had `xlink:href` as a blocking finding for the same consequence.
- **Evidence.** `probe.txt`, lines `the case of an attribute hole…`, `the same in static HTML` and `the same outside svg and math`.
- **Required property.** A hole whose name meets the published conditions gives the attribute that the parser gives.

### Local id `reviewer-3`, tier A, not blocking: a carriage return in static HTML

- **Current behavior.** The parser reads a carriage return as a line feed, and `\r\n` as one. A static text that ends with a lone `\r`, before a value that starts with `\n`, has one line feed from the server and two in fresh nodes. In a `pre`, static HTML that starts with `\r\n` after an empty place, or in a template inside the `pre`, loses its line feed on the server. `renderToString` looks only for `\n`. Hydration throws `Mismatch`.
- **Why it doesn't block.** A template literal in JavaScript never has a carriage return from its source. This needs an escape, or a generator that copies the text of a file with Windows line ends. No condition excludes it.
- **Evidence.** `probe.txt`, line `a carriage return in static text`.
- **Required property.** The one of `reviewer-1`.

### Local id `reviewer-4`, tier B, not blocking: one attribute twice

- **Current behavior.** With a static `class="a"` and a hole for `class`, or two holes for one name, the server's page has the first value and fresh nodes have the last. Hydration throws `Mismatch`.
- **Why it is a problem.** In the server's string this is a parse error in a start tag, so the new condition can be read to exclude it. But the static HTML alone has no error, and the only consequence that the text gives is about quotes.
- **Evidence.** `probe.txt`, line `one attribute twice`.
- **Required property.** A reader of the published conditions can tell that this template is excluded.

### Local id `reviewer-5`, tier B, on the contract, not blocking: the examples of the nesting are wider than the parser

- **Current behavior.** The text says that there is no `div` in a `p`, "also with another element between them". A `div` in a `foreignObject` of an `svg` in a `p` is valid HTML, and it is right in the three engines. So is one with a `button` or an `object` between, which isn't valid HTML.
- **Why it is a problem.** An author with such a diagram in a paragraph reads that it is excluded. Nothing breaks.
- **Evidence.** `probe.txt`, line `a div in a p, …`.
- **Required property.** The examples don't exclude a nesting that the rule before them allows, or the decision says that they do so on purpose.

### Local id `reviewer-6`, tier C, not blocking: no row has `&lt;pre>`

- **Current behavior.** The mutation that takes only `&lt;` for `<` survives in the three engines, as the plan says. It isn't equivalent: the static text `&lt;pre>` in a `textarea` then gets a second line feed. The published conditions ask for `&lt;` and not for `&gt;`, so this is the spelling that they lead to. `parts-6` and `parts-7` read it as right with the present code, but no test keeps it so.
- **Evidence.** [`witnesses.txt`](../../checks/parts-7/witnesses.txt).
- **Required property.** Property 2 of #13, for the spelling that the conditions ask for too. #13 names only `&lt;pre&gt;`, so the unit meets its letter.

## What was run

One engine at a time, with nothing else of this review running.

- **The affected file,** `tests/parser.browser.test.ts`: 23 of 23 tests in each of Chromium, Firefox and WebKit. `template.ts` changes only in its JSDoc, so no other file is affected.
- **All 485 tests of the package,** locally, in each of the three engines. `verify` [run 53083652027](https://github.com/ausginer/opastin/actions/runs/53083652027) passed on the reviewed head, with Chromium only.
- **Mutations repeated in the three engines:** the witness of property 2, which fails both rows in each; and the one with only `&lt;`, which survives in each. Property 1 of #13 is text and has no mutation.
- **Mutations read from the implementer's record:** none. The other witnesses of `renderToString` weren't repeated, because its code and their rows don't change.
- **The probes** of `parts-6` and `parts-7`, in the three engines.

## Recheck

**Verdict: accepted, with no finding left,** at `ff87a2408b591b3390e0594ffc96c0fcdb60311d`, against `repo:RD-18` and `#13 r3`. The form does what #13 asks for in Chromium, Firefox and WebKit. **Evidence:** [`checks/parts-9`](../../checks/parts-9/README.md).

**Covered:** the diff from `df7d8b8`; property 5 of `repo:RD-18` and its reasons, against the JSDoc of `Template` and the `README.md`; the six findings; the author's probe, run again; 20,000 templates of the reviewer's own in the form. **Not covered:** pairs of elements that the parser separates, beyond the ones in #13, which the rule on the elements covers; the properties of `repo:RD-18` that the unit doesn't change; Safari itself.

### The six findings

| Finding | State | Evidence |
| --- | --- | --- |
| `reviewer-1` | Closed by the form | A static text writes `&` as `&amp;`, so no reference is left open before a value. Each case of the finding is right in the form |
| `reviewer-2` | Closed by the form | A hole has the name that the parser gives the attribute. `tabindex`, `viewBox`, `data-itemid` and `definitionURL` are right. The condition covers the attribute of a property hole too |
| `reviewer-3` | Closed by the form | A carriage return in a text is `&#13;`, and right at the end of a text and at the start of a `pre` |
| `reviewer-4` | Closed by the form | "An element has each attribute once, and the ones that its holes name count" |
| `reviewer-5` | Closed by the text | The examples follow from the rule now, and name only a `span` and a custom element between the two. The `div` in a `foreignObject` meets the rule, and is right |
| `reviewer-6` | Withdrawn after one round | See below |

### The form

- **It is enough for what was tried.** None of 20,000 random trees of templates is wrong: fresh, hydrated, and read by the parser of a whole page. They come from another generator than the author's, and have elements and holes that his trees don't.
- **The reason for it holds.** A static text in the form is written as a value is, so nothing in it joins what follows, and the pattern of `renderToString` begins only at a real start tag.
- **The JSDoc, the `README.md` and property 5 say the same** about the form and the elements. `repo:RD-18` says which working HTML the form excludes, and why.
- **The status sentences** of `repo:RD-18` and `repo:RD-17` are right, and no code and no test changes from `df7d8b8`.

### The argument on `reviewer-6`: accepted, with one fact corrected

The author adds no row, because the form writes `>` as `&gt;`. The conditions then lead to `&lt;pre&gt;`, which the two rows have, and `&lt;pre>` is outside the contract.

- **The argument is right, and the finding is withdrawn.** It was about the spelling that the conditions of `repo:RD-17` led to. Those of `repo:RD-18` lead to the one that the rows have.
- **One statement in it isn't right:** that no text in the form shows the mutation with only `&lt;`. The text `&lt;pre '` before the comment `<!--'-->` is in the form, and so is `&lt;textarea don't <!-- it's -->`. The pattern takes the two apostrophes for the quotes of an attribute and ends at the `>` of the comment. With the mutation, a value after it gets a second line feed, in the three engines.
- **This asks for no row.** The code as it is gives the right value there. The mutation is half of the witness of #13, whose whole both rows catch, and I know no change to the code that would make only that half.

### What was run

One engine at a time. Other sessions' work kept the machine's load above 80 at the end.

- **The affected file,** `tests/parser.browser.test.ts`: 23 of 23 tests in each of Chromium, Firefox and WebKit. **All 485 tests of the package** also passed locally in each. `verify` [run 53087102909](https://github.com/ausginer/opastin/actions/runs/53087102909) passed on the reviewed head, with Chromium only.
- **Mutations in the three engines:** the witness of property 2 of #13, which fails both rows in each; and the one with only `&lt;`, in the probe, as above. None is read from the author's record.
- **The probe of `parts-8`** in the three engines. It gives the recorded readings. Only line breaks between the engines differ.
