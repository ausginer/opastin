# Probe for `repo:RD-18`

2027-01-01, for the answers to the [feature proof](../../reviews/template-conditions-1/feature-proof-reviewer.md) of #13, with the code of `parts` at `df7d8b8`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux.

`node .plan/checks/parts-8/probe.mjs [engine]`, from the repository's root, prints `probe.txt`. The browser's side is in `page.mjs`. The results are the same in the three engines.

Each random tree is made first, with texts and attribute values from pieces such as `&`, `copy`, `;`, `<pre `, quotes and line ends. From it come the nodes that are expected, made with the DOM and not with a parser, and a template in the form, which is cut at random into holes, nested templates and rows. A tree is _right_ when the expected nodes, the fresh nodes and what the parser makes of the server's string are equal, and the string hydrates.

| Lines | Reading |
| --- | --- |
| `each finding, in the form` | The cases of `reviewer-1` to `reviewer-3`, and the rows of #13, are right |
| `a line feed as a character reference…`, `rows without…`, `the attribute that a property hole names…` | Three cases that neither review has, and that the form excludes: `&#10;` at the start of a `pre` after an empty place, a row without its end tag, and a property hole whose attribute is `tabIndex` on an `svg` |
| `random, broken rule: none` | Of 20,000 trees in the form, none is wrong |
| `random, broken rule: …` | The same with one rule broken at about half of the places where it applies. Each broken rule gives wrong trees, except two. A bare `>` gives none, and the form asks for `&gt;` only to have one spelling. A bare `<` in a quoted value gives none here, because it needs a comment with a quote directly before the hole. [`parts-6`](../parts-6/README.md) has that case, and it is wrong |
