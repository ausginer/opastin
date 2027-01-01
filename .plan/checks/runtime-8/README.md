# The repairs for `repo:RD-21`, `repo:RD-22` and `repo:RD-23`

2027-01-01, for #6, by the [plan](../../runtime-plan.md), on `3c74bf7` with `main` at `d27bf63` merged. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `@preact/signals-core` 1.15.0.

| File | Question | Result |
| --- | --- | --- |
| `attributes.mjs` | Do the JSX types take each attribute in the index of the HTML standard, as read on 1 January 2027? | It writes `packages/runtime/tests/types/attributes.tsx`, which the typecheck reads |
| `witnesses.mjs` | Does a row fail for each change of the source? | `witnesses.txt`, below |
| `size.txt`, from [size.mjs](../runtime-4/size.mjs) | What do the repairs cost? | With Brotli, 114 bytes more for `mount` and 167 for `hydrate` with every kind of hole |
| `speed.txt`, from [speed.mjs](../runtime-4/speed.mjs) | Is a first render slower? | No difference above the noise, below |

The package's 251 tests pass in the three engines. The probes of [runtime-5](../runtime-5/README.md), [runtime-6](../runtime-6/README.md) and [runtime-7](../runtime-7/README.md) were run again in Chromium: the one of runtime-7 prints the lines of its `probe-after.txt`, and the limits of runtime-5 are the same.

The HTML strings and the templates of the tests have the form of `repo:RD-18`. A temporary check compared each string with what the parser made of it, and looked in each template for names, quotes and elements that the form excludes. It found nothing. One nesting was wrong before, an `li` in an `li`, and is a `div` now.

## Witnesses

80 changes, in Chromium. 76 fail at least one row, and four survive:

- **The listener for `pageshow` stays after the end.** Only memory shows it.
- **What a repair read stays noted.** Then a later place that fails is tried more often than it has to be.
- **The end of an update subscribes to what each `runtime` reads.** The effect of the package then runs once more for nothing when such a signal changes.
- **The repairs are undone in the other order.** That is as right: each repair puts back an element of its own.

The order of a list that has gone stays in its ref. That costs only memory too, and has no change here.

## Speed

The input revision and the repaired code were read in turn, twice each, 60 samples, both on the same build of `parts`. **The load of the machine was between 10 and 26 on 12 cores,** from another session. So the absolute times of two runs differ by up to half or more, and only the difference from the prototype in the same run tells something. Of a first render, in script time:

| | `3c74bf7` | The repaired code |
| --- | --- | --- |
| create 1,000 | 24 %, 21 % | 18 %, 19 % |
| text of 500 | 22 %, 15 % | 16 %, 24 % |
| text of 5,000 | 87 %, 16 % | 26 %, 8 % |

Over all operations, the mean difference is 10 % and 8 % before, and 5 % and 8 % after. With layout, it is 9 % and 6 % before, and 5 % and 7 % after. A difference below about 10 % can't be seen under this load.

## The answers to the feature proof

Each finding is accepted, and repaired as the plan says.

| Finding | Answer |
| --- | --- |
| `reviewer-1` | Each step that an error passes notes its read, and the place that failed reads them again inside its own effect. Rows in `failed-places.browser.test.ts`, and the random models have a list whose data comes after its rows |
| `reviewer-2` | The types refuse `value` of a `select`. Rows in `select.browser.test.ts`, and `selected` in the `README.md` |
| `reviewer-3` | `hydrate` puts the server's elements back. Rows after one repair, one inside another, and the second attempt of the host |
| `reviewer-4` | `mount`, `hydrate` and the returned function run inside `untracked`, and the returned function is one batch |
| `reviewer-5` | The rows, the `README.md` and the JSDoc of `effect` |
| `reviewer-6` | The `README.md` |
| `reviewer-7` | One field in the `README.md` and in the tests, with a row for a load that fails and then a good one |
| `reviewer-8` | The types take every attribute in the standard's index, apart from event handlers and `is`. A `form` took any name before, and that is an error now |
| `reviewer-9` | Both texts |
| `reviewer-10` | The missing rows. The new count for a waiting thing has a row that fails without it |
| The plan's own | The events go to the `select`, or to the checked radio button, once. All targets are found before the first event, so a listener that refuses a choice causes no events of its own |

**One argument for the plan's architect, about `repo:RD-21` property 17.** An annotation in `view` after an `init` that takes the props without one isn't always an error. When every parameter of `view` is annotated, TypeScript takes the props from there, and the call is right. The error comes only when `view` has another parameter without an annotation, such as the model. The rule for the author can stay as it is, and the sentence about the error is too wide. The test has the case that fails.
