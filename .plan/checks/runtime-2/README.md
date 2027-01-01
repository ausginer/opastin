# Probe for `repo:RD-14` property 12

2027-01-01. Hydration throws in the middle of the walk. Who has to end the groups that it had finished before? Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `@preact/signals-core` 1.15.0. `parts` is the code of #4 at `1a91008`.

| File | What it is |
| --- | --- |
| `failed-walk.mjs` | The probe. `PARTS` is the path to `src/index.ts` of `parts`, and `SIGNALS` the one to the engine's module. Its code for `runtime` is the least that the question needs, and no model for it |
| `failed-walk.txt` | With `parts` as it is |
| `list-part.diff`, `failed-walk-told.txt` | The other answer: with this patch, a list tells its finished rows when its hydration throws |

The probe has two callers. One ends the groups inside a group by `dispose()` of its parts alone. The other records each group in the one around it when the group is made, ends those, and calls no part for it. `liveEffects` is what runs after the repair, `wanted` what a fresh render has, and `ended` and `twice` name the groups that were ended, and ended again.

**The result is the same in the three engines:**

- **Through the parts alone, the finished rows of the list that throws stay alive,** two effects in each of the three cases, and also after the mount has ended. That list doesn't have its rows yet, so its `dispose()` tells nobody. Every other group of the walk is reached: the ones in earlier places, and the rows of a list that had finished.
- **With its own record, the caller ends each group once** in every case, with `parts` as it is. This includes a later write, where the list tells the new rows itself.
- **With the patch, both callers end everything, each group once.** It costs 58 bytes minified, and at most 10 with Brotli, by [size.mjs](../parts-1/size.mjs).

**Not tried:** a `Mismatch` that `finish()` throws, and the `runtime` functions and property writes that wait for the end of the walk.
