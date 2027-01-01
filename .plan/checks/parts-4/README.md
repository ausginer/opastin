# Probes for `repo:RD-16`

2027-01-01, for the answers to the [feature proof](../../reviews/parts-1/feature-proof-reviewer.md) of #4. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `@preact/signals-core` 1.15.0. `parts` is the code of #4 at `1f06b83`.

| File | What it is |
| --- | --- |
| `answers.mjs` | The probe. `PARTS` is the path to `packages/parts`, and `SIGNALS` the one to the engine's module |
| `answers.txt` | With `parts` as it is |
| `finish.diff`, `answers-finish.txt` | With this patch, `finish()` skips the elements that aren't in the host any more |
| `namespace.diff` | With this patch, `AttributePart` gives `xlink:` and `xml:` attributes their namespace. The fresh `use` is then 9 wide in the three engines, as the server's is |

The patches are evidence and not drafts.

| Line | Reading, the same in the three engines unless it says otherwise |
| --- | --- |
| `range, …` | 300 random ranges whose value fits `min`, `max` and `step`. With the value as the last hole, none is wrong: fresh, updated and hydrated. As the first hole, 214 to 264 are |
| `effects; …` | One effect of the engine for `max` and one for the value, and a batch that changes both. The effect of the signal that was written last runs first. So a batch that writes `max` and then the value ends at 100 in place of 150, whatever the order of the holes |
| `effects, the value waits; …` | The value's write waits until the other effects have run. All four orders end at 150 |
| `a repaired group` | The dropped element gets the property too, and with the patch it doesn't. This also holds when the host isn't in the document |
| `… xlink:href`, `a hole href` | A hole for `xlink:href` has no effect in fresh nodes. The same attribute as static HTML has, and so has a hole for `href` |

**Size,** by [size.mjs](../parts-1/size.mjs), against the code as it is. `finish.diff` adds 50 bytes minified to what attaches, and at most 14 with Brotli. `namespace.diff` adds 133 bytes minified to everything that runs in the browser, and 45 to 72 with Brotli.

**Types.** TypeScript 7.0.2 rejects `<use xlink:href="#r" />` when the element's JSX type doesn't have that name.

**Read and not run:** `mx-slider` of [material-x](https://github.com/ausginer/material-x) at `3761ac9` keeps the number that was asked for and applies it again after each change of a limit. Its documentation says that `value`, `min`, `max` and `step` give the same result in any order.
