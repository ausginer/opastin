# Readings and witnesses of the `runtime` package

2027-01-01, for #6, by the [plan](../../runtime-plan.md), with the code of the package's first pull request. Playwright 1.65.0, Chromium 158.0.8127.18, headless on Linux. Other work kept the machine's load between 20 and 50 on 12 cores during the readings of the speed.

| File | Question | Result |
| --- | --- | --- |
| `witnesses.mjs` | Does a row fail when the mechanism of its property is changed? | `witnesses.txt`, below |
| `speed.mjs` | Is it as fast as the prototype's runtime on the same signal engine? | `speed.txt`, below |
| `size.mjs` | What does a consumer's bundle have? | `size.txt`, below |

Each script runs from the repository's root with `node`. `witnesses.mjs` needs a build of `parts`.

## Witnesses

60 of the 61 changes fail at least one row in Chromium. The one that survives leaves the `pageshow` listener on `window` after the end of a mount. Only memory shows it, because the ended mount has no field left that could differ. The first change, a removed row that doesn't end, makes a test run without end: three minutes stopped it, after other rows had failed.

Three changes guard what the plan doesn't name:

- **One quiet round instead of two** reports a false error when a condition is inside three lists or more. Each list passes the change on one round later.
- **The order of the waiting `runtime`s by the height of their instances** runs a parent before the `runtime` of an instance that its child's `runtime` has just made.
- **A count that doesn't start again after a round of `runtime`s** hides a child's write from its parent when a plain effect of the engine passes it on.

The type tests have no witness here: each `@ts-expect-error` is an error when its line becomes right.

## Speed

Both sides run in one page and alternate sample by sample, as in [parts-1](../parts-1/README.md#speed). The times are the lower quartile of 60 samples. The reader's operations are those of [reader.mjs](../runtime-1/reader.mjs), with the comparison of the current sentence in each row.

With layout, the operations of the table are level with the prototype: most are within 7 %, and clearing was 19 % faster. In script time:

- **Small updates are equal or faster:** change every tenth, swap and remove by 7 % to 16 %, and one translation by about 47 %.
- **Creating 1,000 rows costs about 20 % more,** and 7 % when they replace others. `parts` alone was 9 % to 22 % slower there (parts-1), mostly because of `document.importNode`. So `runtime` adds little of its own. The first version was 48 % slower: each binding made six closures and each scope three collections. That was repaired.
- **Each run of an effect costs about 0.1 µs more.** It shows where an effect does almost nothing: when the current sentence moves, each row compares once, and 5,000 rows take 2.2 ms instead of 1.6 ms. An effect here notes that it ran, catches an error and writes outside its subscription, which the prototype doesn't do (`repo:RD-9`, and `repo:RD-14` property 7). Taking out the catch or the `untracked` made no difference beyond the noise. A lookup in an empty `Map` did, and it was repaired.
- **Writing a text into 5,000 empty cells at once takes 10.8 ms instead of 7.8 ms.** The prototype's part for the content of an element holds only text, and the one of `parts` can also hold a template. That this is the cause wasn't read apart. With layout, the difference is 4 % and 12 %.

The load makes single numbers unsure by 10 % to 20 %. In another run, the creation of 10,000 rows was 20 % slower, and in the saved one it was equal.

## Size

Minified, and with Brotli, in bytes, bundled by Rolldown from the source, without the signal engine.

| What a bundle uses | Minified | Brotli | Has `Mismatch` |
| --- | --- | --- | --- |
| `mount` | 6426 | 2442 | No |
| `mount`, a view with text | 7712 | 2860 | No |
| `mount`, a view with attributes | 8272 | 3014 | Yes |
| `mount`, every kind of hole | 12317 | 4269 | Yes |
| `hydrate` | 10532 | 3648 | Yes |
| `hydrate`, every kind of hole | 15155 | 5057 | Yes |
| Both, every kind of hole | 15290 | 5085 | Yes |
| `renderToString` | 1432 | 710 | No |
| `renderToString`, with components inside | 1640 | 795 | No |

- **Hydration costs about 0.8 KB with Brotli** beside a fresh render with every kind of hole. That is the most that loading it by itself could save.
- **The walk is only in a bundle with `hydrate`.** `Mismatch` comes with the first attribute or property hole, because one class of `parts` has both halves of such a part.
