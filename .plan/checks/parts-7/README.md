# Probe of the feature proof for #13

2027-01-01, with `parts` at `a24b8c4`, whose code is the one at `4dcaf5c`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. The findings are in the [review](../../reviews/template-conditions-1/feature-proof-reviewer.md).

`node .plan/checks/parts-7/probe.mjs`, from the repository's root, prints `probe.txt`. The browser's side is in `page.mjs`. `witnesses.txt` has the mutations. The results are the same in the three engines.

Each template is rendered fresh, its server's string is read by `innerHTML` and hydrated, and the named cases are also read by the parser of a whole page. _Right_ means that the fresh nodes equal the server's without the comments of empty places, and that the string hydrates.

| Lines | Reading |
| --- | --- |
| `static text that ends with &…` | The parser joins the `&` with the value after it: `copy` after `a&` is `©`. With `&amp;` it is right |
| `a carriage return…` | A carriage return that ends a static text joins a line feed of the value. One that opens a `pre`, after an empty place or in a template in it, is dropped |
| `the case of an attribute hole…` | In `svg` and `math`, a name that the parser writes in another case differs, such as `tabIndex`. As static HTML, and outside `svg` and `math`, it is right |
| `one attribute twice` | The server's first one counts, and the last one written in fresh nodes |
| `a div in a p, …` | Right when a `foreignObject`, a `button` or an `object` is between them |
| `random trees…` | Of 20,000 random trees of templates that meet the conditions, none is wrong. The trees have several places, empty places, templates and rows in places, and attribute holes, which `parts-6` has only in part. With a `&` before some holes, 10 are wrong |
