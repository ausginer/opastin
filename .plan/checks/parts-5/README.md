# Probes of the recheck for #4

2027-01-01, with `parts` at `50d2eea`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. Other work kept the machine's load at 35 to 50 on 12 cores. The findings are in the [review](../../reviews/parts-1/feature-proof-reviewer.md#recheck).

Each script runs from the repository's root with `node`. Its output is in the `.txt` file of the same name, unless the table says otherwise.

| File | Question | Result |
| --- | --- | --- |
| `probe.mjs`, with `page.mjs` | Do the repairs hold, and are the conditions of property 5 right? | The same in the three engines. Repaired groups and ranges are right. Five start tags get a wrong first line feed, and two nestings that the examples of property 5 don't show are changed by the parser |
| `string-shapes.mjs` | Does the time of `renderToString` grow in proportion for other templates and values? | Yes, for nine shapes up to 256,000 places or repeats |
| `string-time.txt` | The output of `../parts-3/string-time.mjs` | 16,000 rows with line feeds take about 4 ms. They took 6 s |
| `first-probe.txt` | The output of `../parts-3/probe.mjs` | Against the first proof, only the repaired group changed: the old element gets no write |
| `witnesses.txt` | Do the rows that the repairs touch fail in each engine? | Yes, all of them |
