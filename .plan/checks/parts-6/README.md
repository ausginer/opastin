# Probe for `repo:RD-17`

2027-01-01, for #13, with `parts` at `4dcaf5c`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux.

`node .plan/checks/parts-6/probe.mjs`, from the repository's root, prints `probe.txt`. The browser's side is in `page.mjs`. `witness.txt` is the output of the witness of #13, in Chromium. The results are the same in the three engines.

A template is _right_ when its fresh nodes equal what the parser makes of the server's string, and the string hydrates. The place in it has a value that starts with a line feed.

| Lines | Reading |
| --- | --- |
| `outside, …`, `inside, …` | Each template of #13 is wrong, and its other spelling is right. Two more are wrong that #13 doesn't have: a quoted attribute value with `<pre ` in it, before a text or a comment with a quote, and the same in a `style` or a `script` |
| `outside, no such element` | Two cases that the conditions don't name are wrong: `<pre` with a no-break space, and a `textarea` directly in an `svg` |
| `static style` | A media query with `<` applies, and one with `&lt;` doesn't |
| `div in p`, `a in a`, `li in li` | Wrong directly, and with each element between them that was tried. Only an `li` in a `ul` or an `ol` in an `li` is right |
| `attributes in svg` | A hole for `xmlns`, `xmlns:xlink`, `xml:lang` and `xlink:href` has another namespace than the server's. A static one has the same, and so has a hole for `lang` and `href` |
| `random, …` | Of 20,000 random templates that meet the conditions, none is wrong. With one rule broken in them, 1,480 (text), 1,020 (comments), 309 (`<` in an attribute value), 837 (parse errors) and 150 (`style`) are |
