# Probes for `repo:RD-19`

2027-01-01. Playwright 1.65.0, Chromium 158.0.8127.18, headless on Linux. `@preact/signals-core` 1.15.0. The package at `9b03a3b`.

| File | Question | Result |
| --- | --- | --- |
| `waiting.browser.test.ts` | Whom do the writes and errors of one update reach, and where is the engine's limit of 100 rounds met? | `waiting.txt`, below |
| `without-hydrate.mjs` | What could a split of the parts save in a bundle that only mounts? | `without-hydrate.txt`: 42 to 244 bytes with Brotli, before the code of the split |

The test goes beside the package's other tests, and its lines that start with `READ` are the result. Firefox and WebKit weren't run.

## What the finished package does

- **Siblings** see each other's writes in the first mount, and not in a later update. The next line sees all of them in both.
- **A component that a child's `runtime` opens** starts before the parent, with what is inside it.
- **New components inside each other, each with a `runtime` that writes,** work in a later update up to 33 levels, and up to 25 when each also sets a field. In a first mount, 120 work. After the limit, each one still starts, but its write is refused with "Cycle detected", and a parent misses it.
- **A chain of plain effects of the engine** works up to two. With three, a parent misses the write, and a false error of a removed branch is reported. Chains of the package's `effect` work up to five, the most that was tried.
- **Lists inside each other** work at 80 levels. At 120 the change doesn't arrive, and two errors are reported. The limit between them wasn't read.
- **1,000 rows** that each set a field and fail in one update are all written and all reported.
- **In a mount inside a batch,** the parent doesn't see its child's write. After the batch it is there.

## What was tried instead

On the package before its first commit, which started later `runtime`s by the height of their components. All 176 tests of that state passed, and the opened component started after the parent.

| Way | Reading |
| --- | --- |
| The deepest level first | The order is right, but one test fails: 120 levels beside 300 rows. The levels use up the rounds, and the rows' writes are refused |
| All that have no waiting one inside them | The order is right, and the 176 tests pass |
| The same, without a new count of quiet rounds after them | One plain effect of the engine is enough for a parent to miss a write |
| The same, and a microtask for what is left at the limit | All writes of 120 levels arrive, but only 33 have started in the writer's next line. Two tests fail |
