# Probes for `repo:RD-21`, `repo:RD-22` and `repo:RD-23`

2027-01-01. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `@preact/signals-core` 1.15.0. The package at `35cb6d2`, without and with `candidate.diff`.

| File | Question | Result |
| --- | --- | --- |
| `probe.browser.test.ts` | Does a place recover when what the failed code read changes? Does `selected` on the options hold? Where do the events go? Can a repair be undone? | `probe-before.txt`, in Chromium, and `probe-after.txt`, the same in the three engines |
| `restore-selected.mjs` | Does a `select` with `selected` keep what the browser restores on a real page? | `restore-selected.txt`: yes, in each engine that restores it, and the model follows |
| `size.txt` | What does the candidate cost? | With Brotli, 108 bytes more for `mount` and 164 for `hydrate` with every kind of hole |
| `types/annotation.tsx` | When is an annotation of the props in `view` an error, after an `init` that takes them without one? | Only when `view` has another parameter without an annotation. Otherwise every type is right, in `init`, in `runtime` and for the parent |

The test goes beside the package's other tests, and its lines that start with `READ` are the result.

**`candidate.diff` is evidence and not a draft.** It shows that the properties can be met together. Its names and its structure are nobody's decision.

## What the readings say

- **A failed place that subscribes to what was read on the way to the error** recovers in each case: the data, a prop that `init` copied, a condition inside, and a signal that `init` read, in the same update and in a later one. It isn't enough to subscribe to what the failed expression alone read: the last three cases need what decided that it runs.
- **A branch with a real defect** that reads the position is tried and reported at each change of it: six errors for the first try and five changes, where `35cb6d2` reports one.
- **`selected` on each option** was right in 1,200 random states, with options that come, go and change their order, both orders of the writes, and choices of the user. This holds without the candidate too.
- **The events for a choice** went to both options or both radio buttons. With a listener that reads `event.target`, a choice before the model's in the document was lost, and the page went back to the model's.
- **A `select` without a selected option** shows its first one, and the model follows at the first `pageshow`, or in `hydrate`.
- **After an error, the server's elements can be put back,** also for a repair inside one that was repaired itself.
- **The limits of one update stay:** `waiting.browser.test.ts` of [runtime-5](../runtime-5/README.md) prints the same lines with the candidate, in Chromium.
- **181 of the package's 182 tests pass** with the candidate, in Chromium. The one that fails, `should leave the rows when a new row fails after another new one`, looks for live effects by a write of a signal that the failed rows read. The list now tries them again for it, as `repo:RD-22` property 3 says.

**Not read:** the speed, and `mx-select`, whose source alone was read.
