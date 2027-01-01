# Probes of the review of the `parts` prototype

2027-01-01, with the prototype at `20517eb` and `7b2e879` as "before". Chromium 158.0.8127.18, Firefox 159.0 and WebKit 27.2, headless on Linux, one engine at a time. The findings are in the [review](../../reviews/parts-interface-2/prototype-reviewer.md). Each script runs with `node` from the repository's root.

| Script | Question | Result |
| --- | --- | --- |
| `flows.mjs` | Do both flows work, step by step, as a user goes through them? | `flows.txt`. Build `parts` first |
| `run.mjs probe` | What happens where the rows don't look? | `probe.txt` |
| `run.mjs fuzz` | Are random views right after updates, after a hydration of other HTML, and after the next write? | `fuzz.txt`: 12,000 updates and 3,000 hydrations in each engine, none wrong |
| `run.mjs fuzz-without-row-rule` | Does the fuzz notice a typed text in another row? | At the end of `fuzz.txt`: yes, 14 times in 1,500 hydrations. Chromium only |
| `run.mjs runtime-questions` | How often does `runtime` run `init`, `runtime` and a source? Does a place work in `title` and `textarea`? | `runtime-questions.txt` |
| `run.mjs runtime-typed-text` | Where does a typed text go when a component outside a list shows another record? | `runtime-typed-text.txt`, before and now |
| `divide.mjs` | What are the bytes that came with the new interface? | `divide.txt` |
| `unused.mjs` | Does a template that nothing calls weigh anything? | `unused.txt` |
| `types.ts` | Which mistakes does TypeScript report? | `types.txt`. Cases 1, 3 and 4 pass |
| `../parts-12/speed.mjs` | Do the implementer's times repeat? | `speed.txt`, two runs, with a load of 57 and of 28 at the start |

In `divide.txt`, each line takes one thing out of the source and weighs the bundle again. The shares don't add up exactly, because Brotli finds repetitions across them. The caller's own code includes the import with its path, so its size is a little too high on both sides.

The fuzz compares the HTML, the values of the fields and one property with the ones of fresh nodes. It has texts, attributes, properties, lists, rows with one root and with several, and places inside each other. It has no custom element, no focus and no code that writes during a write. Those are in the rows and in `probe.ts`.
