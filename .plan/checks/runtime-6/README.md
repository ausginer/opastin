# Probes of the feature proof for #6

2027-01-01, with `runtime` at `35cb6d2`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `@preact/signals-core` 1.15.0. Other work kept the machine's load between 20 and 110 on 12 cores, so nothing here is a reading of speed. The findings are in the [review](../../reviews/runtime-1/feature-proof-reviewer.md).

| File | Question | Result |
| --- | --- | --- |
| `probe.browser.test.ts` | Where does the package differ from its contract? | `probe.txt`. The three engines agree, and only the texts of their errors differ. It goes beside the tests of `packages/runtime` |
| `restore-package.mjs` | Does the model learn what the browser puts back into a form, on a real page with the package itself? | `restore-package.txt`: the model equals the page each time in each engine, hydrated and fresh. In Firefox and WebKit, `hydrate` replaces the restored choice of the `select` |
| `repeat.mjs` | Do the rows fail in each engine? | `repeat.txt`: 49 of 50 changes of [runtime-4](../runtime-4/README.md#witnesses) fail in each engine, with the same number of rows. The one that survives is the one that survives there |
| `further.mjs` | Do the rows notice nine more changes? | `further.txt`: four do, in Chromium. Five survive |
| `types/attributes.tsx` | Which attributes of HTML do the JSX types refuse? | `types/result.txt`: ten of 136 |

`restore-package.mjs`, `repeat.mjs` and `further.mjs` take the root of a clone with both packages built. The last two change its source and restore it.

**Repeated without a change:**

- [`restore.mjs`](../runtime-1/restore.mjs) prints what `restore.txt` has, in the three engines.
- [`waiting.browser.test.ts`](../runtime-5/waiting.browser.test.ts) ran in Chromium only until now. Firefox and WebKit print the same lines, apart from the texts of their errors.
