# Probes of the recheck for #6

2027-01-01. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox and WebKit, headless on Linux, one engine at a time. `probe.browser.test.ts` and `repeat.sh` ran on `f3cc77e`, and the rest on `6ccdbd3`. Between the two, only comments of the source change. The result is in the [review](../../reviews/runtime-1/feature-proof-reviewer.md#recheck).

| File | Question | Result |
| --- | --- | --- |
| `probe.browser.test.ts` | What do the repairs do where the rows don't look? | `probe.txt`. It goes beside the tests of `packages/runtime` |
| `repeat.sh` | Do the rows fail in each engine for the changes of [runtime-8](../runtime-8/README.md#witnesses) that touch the repairs? | `repeat.txt`: 36 of 40 fail, with the same number of rows in each engine. The four that survive are the four that survive there |
| `texts.browser.test.ts` | Does the package do what the `README.md` says on early input and on radio buttons? | `texts.txt`. A field without `value` in the view gets no event |
| `form.ts` | Do the tests' templates have the form of `repo:RD-18`, and does the parser make of each HTML string what it says? | Yes, for the 538 templates and 2,410 strings that one run makes, below |
| `compare.mjs` | Do the repairs make a first render slower? | `speed.txt`: no difference above the noise, below |

**The random views** have texts, conditions, lists, components and keyed components inside each other, whose data comes and goes. Firefox has other counts than Chromium and WebKit, because the probe shuffles with a random comparison in `toSorted`, which each engine may call in another order. Without the call of `repeatFailedReads`, 166 and 145 states are wrong in Chromium, so the probe does notice the defect of `reviewer-1`.

**Repeated without a change, in the three engines:**

- the probes of [runtime-6](../runtime-6/README.md) and [runtime-7](../runtime-7/README.md). The engines print the same lines, apart from the texts of their errors;
- `restore-package.mjs` of runtime-6 and `restore-selected.mjs` of runtime-7, on a real page. Both print what their saved files have;
- [`waiting.browser.test.ts`](../runtime-5/waiting.browser.test.ts) of runtime-5, on the repaired code. It prints what its saved file has, apart from the texts of the errors;
- [`size.mjs`](../runtime-4/size.mjs) prints what `size.txt` of [runtime-8](../runtime-8/README.md) has. It needs no engine.

**The form of the templates.** `form.ts` was put into `tests/support`: `html` called `checkTemplate`, and `createHost` and `renderToString` called `checkString`. All tests but `bundle.node.test.ts` ran with it in Chromium, and it reported nothing. It did report each of 14 templates and strings that break the form on purpose. The one template of `bundle.node.test.ts` was read by eye.

## Speed

The input of the repairs, `3c74bf7`, and `6ccdbd3` ran in one page, sample by sample, in script time. In the control, both sides are `6ccdbd3`. So the load changes both sides alike, and the control shows what is noise. **Other work kept the machine busy:** 94 % to 100 % of its 12 cores during every run, at a load between 31 and 42. The absolute times are therefore about twice those of a quieter machine and say nothing.

| Mean of four runs, 60 samples each | The repairs | The control |
| --- | --- | --- |
| create 1,000 | 0.6 % | -1.5 % |
| replace 1,000 | 1.8 % | 0.4 % |
| append 1,000 | 2.4 % | -1.8 % |
| text of 500 | -0.5 % | -0.1 % |
| text of 5,000 | -0.6 % | 4.3 % |

A single run differs by up to 9 % with the repairs and by up to 17 % in the control. A cost of a few percent can't be excluded. The comparison with the prototype wasn't repeated.
