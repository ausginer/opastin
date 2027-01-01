# Probes of the unfinished recheck for #6

2027-01-01, with `runtime` at `f3cc77e`, whose source is the one of `d5bd233`. Playwright 1.65.0: Chromium, Firefox and WebKit, headless on Linux, one engine at a time. The recheck was stopped before its end. What it read and what it didn't is in the [review](../../reviews/runtime-1/feature-proof-reviewer.md#recheck-unfinished).

| File | Question | Result |
| --- | --- | --- |
| `probe.browser.test.ts` | What do the repairs do where the rows don't look? | `probe.txt`. It goes beside the tests of `packages/runtime` |
| `repeat.sh` | Do the rows fail in each engine for the changes of [runtime-8](../runtime-8/README.md#witnesses) that touch the repairs? | `repeat.txt`: 36 of 40 fail, with the same number of rows in each engine. The four that survive are the four that survive there |

**The random views** have texts, conditions, lists, components and keyed components inside each other, whose data comes and goes. Firefox has other counts than Chromium and WebKit, because the probe shuffles with a random comparison in `toSorted`, which each engine may call in another order. Without the call of `repeatFailedReads`, 166 and 145 states are wrong in Chromium, so the probe does notice the defect of `reviewer-1`.

**Repeated without a change, in the three engines:**

- the probes of [runtime-6](../runtime-6/README.md) and [runtime-7](../runtime-7/README.md). The engines print the same lines, apart from the texts of their errors;
- `restore-package.mjs` of runtime-6 and `restore-selected.mjs` of runtime-7, on a real page. Both print what their saved files have.
