# Probes of the feature proof for #4

2027-01-01, with `parts` at `1a91008`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. Other work kept the machine's load at 30 to 60 on 12 cores. The findings are in the [review](../../reviews/parts-1/feature-proof-reviewer.md).

Each script runs from the repository's root with `node`, and its output is in the `.txt` file of the same name.

| File | Question | Result |
| --- | --- | --- |
| `probe.mjs`, with `page.mjs` and `models.mjs` | Where do fresh nodes, updates and hydration differ from the server's string? | The same in the three engines. Nested elements that the parser moves, `xlink:href`, and a range's value before its `max` differ. 250 random models with lists as the roots of rows don't, and neither do the same models when the page's parser reads them in chunks of 7,001 bytes. There, a lone surrogate doesn't come back |
| `string-time.mjs` | How does the time of `renderToString` grow? | In proportion to the rows, except with a line feed after a hole or at the start of a value. Then twice the rows take three to seven times as long |
| `text-nodes.mjs` | Which parsers split a long text? | Only WebKit's, in a page as with `innerHTML` |
| `witnesses.txt` | Do the rows fail in each engine? | Yes, except the one for property 10. Its rows fail only in WebKit, as the plan says |
| `speed.txt` | Did the last change of the list's write slow it? | No. It is the output of `../parts-1/speed.mjs 60` |
