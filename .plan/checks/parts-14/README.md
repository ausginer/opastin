# The simplified interface of `parts`: the experiment, and probes of its open cases

2027-01-02, for `repo:RD-27`. Chromium 158.0.8127.18, Firefox 159.0 and WebKit 27.2, headless on Linux, one engine at a time.

## What comes from the owner's design session

- [`findings.md`](findings.md) has the 14 points that the owner agreed to, with their prices and readings. It is the session's text, and only its links were changed.
- [`experiment.patch`](experiment.patch) is its experiment, against `3d53ba8`. It is evidence and not a draft of the code.

Its sizes of the experiment that `size.txt` has too were repeated here, and are the same to the byte. Its times, its HTML sizes and its runs of the packages' tests are the session's, and weren't repeated.

## What the architect probed

In a clone at `3d53ba8` with the patch applied, its dependencies, and this folder in `.plan/checks/`, from the clone's root:

| Script | Question | Result |
| --- | --- | --- |
| `run.mjs runtime-keys` | Does a text that differs in one component cost what was typed in the component around it? | `runtime-keys.txt`: not before and not in the prototype. In the experiment it does |
| `run.mjs doubts` | What does the experiment do where the agreed points leave a question? | `doubts.txt`, and the same with every variant |
| `run.mjs fuzz-comments with all` | Do the random models of [parts-13](../parts-13/README.md) hold when they compare the comments too? | `fuzz-comments.txt`: 12,000 updates and 3,000 hydrations in each engine, none wrong |
| `size.mjs` | What does each variant weigh, what of `runtime` is its own, and what makes the string bundle large? | `size.txt`, with Brotli |

[`variants.mjs`](variants.mjs) has one change of the experiment for each answer of the decision. `all` leaves `part()` in, because the random models use it, and `decided` in `size.mjs` takes it out. The list of differences that `hydrate` returns (property 19) is in none of them.

## What `doubts.txt` shows

- **A key (17).** A difference in a keyed row also resets the field of the keyed form around it. With the variant `nearest`, it doesn't.
- **The order of writes (16).** In Chromium, removing an element that has the focus fires `blur`. A listener that writes then makes `insert` throw a `NotFoundError`, and leaves a row in the page after `hydrate` that the list doesn't have. Firefox and WebKit fire no `blur` there. With the variant `held`, both are right.
- **A part of the user's own class.** When the page calls its `write` during the write of its group, the group's older value stays. No variant changes it.
- **A field with a number.** `hydrate` tells `kept` though nobody typed. With the variant `text`, it doesn't.
- **The comment of a place (22).** After an element that ends itself, such as `<path/>`, and after `<param>`, the server takes the place for the whole content and writes no comment. The browser then makes the template again. With the variant `ends`, they agree. In `title`, a place beside text gives a text with `<!---->` in it.
