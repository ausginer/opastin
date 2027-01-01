# Probe of the recheck for #13

2027-01-01, with `parts` at `ff87a24`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. The result is in the [review](../../reviews/template-conditions-1/feature-proof-reviewer.md#recheck).

`node .plan/checks/parts-9/probe.mjs [engine]`, from the repository's root, prints `probe.txt`. The browser's side is in `page.mjs`. The results are the same in the three engines.

Each template is written in the form of `repo:RD-18` property 5. It is rendered fresh, its server's string is read by `innerHTML` and hydrated, and the string is also read by the parser of a whole page. The second run has a mutation of the pattern in `renderToString`, which the probe makes in its bundle and not in the source.

| Lines | The code as it is | With `&lt;` taken for `<` |
| --- | --- | --- |
| `reviewer-1` to `reviewer-5`, in the form | Right | Right |
| `reviewer-6`: texts with an escaped start tag | Right | `&lt;pre&gt;` is right. `&lt;pre '` and `&lt;textarea don't`, each before a comment with an apostrophe, are wrong |
| `random trees in the form` | Of 20,000, none is wrong, and none in a whole page | One is wrong, for the same reason |

The trees have what the ones of `parts-8` don't: tables, lists, `select`, `dl` and `math`, `script`, `xmp` and `noframes`, property holes, holes for an element's content, and references. Unlike `parts-8`, they have no expected tree that is made without a parser.
