# Testing architecture

How this repository tests its packages, and which run proves what. Where a test's code follows the style rules, [`CONTRIBUTING.md`](../../CONTRIBUTING.md#unit-tests) has them.

## Where a test goes

| Test | File | Vitest project |
| --- | --- | --- |
| A package's behavior in a browser | `packages/<pkg>/tests/**/*.browser.test.ts` | `browser`, or `browser/<pkg>` in the root's run; another engine adds `/firefox` or `/webkit` |
| A package's code that needs no DOM | `packages/<pkg>/tests/**/*.node.test.ts` | `node`, or `node/<pkg>` |
| The repository's own scripts | `.scripts/**/*.node.test.ts`, beside the script | `repo` |

A file with another suffix isn't collected. The shared factory, `.scripts/vitest/vitest-config.ts`, owns the projects, and a package's `vitest.config.ts` only calls it. A new package is added to the list in the root's `vitest.config.ts`.

## Principles

- **Run DOM code in a real browser.** Don't use a DOM emulation: what the packages do depends on the platform's parser, node identity and event dispatch.
- **Test observable contracts:** the rendered nodes, attributes, properties, events, and what changes when a signal does. Don't test a private field or the order of internal calls.
- **Use an independent observation.** A test that compares two forms of a value that the same code produced proves nothing. Read the result from the DOM.
- **Prefer an exact assertion to a snapshot.** A snapshot is for a structure whose whole shape is the contract. The browser serializes it, so a new browser version can change one without a defect: read the difference before you update it.
- **Check that a test can fail.** Remove the mechanism that the test covers, and see the row fail. That run is the row's witness.
- **Test what must not happen too,** such as an update after a node has been disconnected.
- **Don't measure a process by time.** A loaded machine slows a process down many times over. So a test of the repository's scripts has no limit of its own: `.scripts/vitest/script-test-limit.ts` sets one for all, which only a process that never ends reaches. A test that needs a state of a process waits until it observes that state, not for a number of milliseconds.
- **Coverage is diagnostic.** A percentage doesn't replace the contracts that the rows assert.

## Run lifecycle

**Every Vitest process this repository starts executes at most one test run.** A root run, a per-package run and an ordinary run started from the editor each start a process, run once, release their browser providers and end.

- **The whole repository** runs in one process: `just test` from the root, against `vitest.config.ts`. It contributes the same projects the per-package configurations do, so the coverage is identical.
- **One package** runs its own configuration unchanged: `cd packages/<name> && just test`.

**Browser projects are serialized, one per `sequence.groupOrder`, assigned from 1.** When the first test module of a later group starts, every browser project in an earlier group has its provider closed and its Chromium exits — the earliest point at which the earlier group is provably finished. A project occupying the _final_ group is never released this way, because a boundary is another group starting; it is released when the process closes. Both paths return Chrome to its baseline before the process exits, and `OP_TEST_TEARDOWN_LOG=1` prints one line per boundary release.

**Every project the shared factory declares sets `extends: false`,** so a project's configuration is what the factory gave it and the config file is evaluated once. Since Vitest 5 an inline project otherwise re-evaluates the file that declares it, and each copy brings its own one-shot reporter.

**A run's verdict is its exit status.** A real close failure at a group boundary sets it whichever reporters are selected, but only Vitest's base reporter family prints the error: `default`, `minimal`, `verbose`, `dot` and `tree`. `json` reports rows and does not carry it, so its `success` can read true on a run that exits 1. **A route this repository tracks keeps a base-family reporter in its list and reads the exit status.** Every current route does. A reporter selected by hand elsewhere is allowed, and without a base-family reporter beside it may give only the exit status.

**Test watch and VS Code Continuous Run are retired**, and so is `vitest --watch` in any form for tests. A rerun would arrive in a process that has already released its browsers, so the modes that depend on one are withdrawn by intent rather than left to fail quietly. A second run raises before any module executes:

```
this Vitest process has already executed a test run. Test watch and VS Code
Continuous Run are retired: every Vitest process this repository starts runs
once, releases its browser providers and ends. Start a new process for the
next run.
```

A run whose filter matches nothing does not spend the process's execution: Vitest emits a run start for it and executes nothing, so a mistaken filter followed by a real run still works.

**Only _test_ watch is retired.** A build's own watcher, such as tsdown's, isn't affected.

**The contract is declared, not detected.** No in-process signal separates an ordinary editor run from a continuous one — the editor creates Vitest with `watch: true` for both — so `watch` is not evidence of anything here. The contract is installed by a plugin in the shared factory rather than by a configured reporter, because `--reporter` replaces the configured list wholesale and would take the contract with it.

## CI policy

**`.github/workflows/verify.yml` is the gate.** It runs on every pull request that is not a draft, on every entry of the merge queue and on every push to `main`. The ruleset on `main` requires its `verify` check, on the pull request and in the queue, so a pull request whose `verify` fails in either can't merge.

`static` checks the format, the lint and the types. `chromium` builds the packages and runs every node test, the repository's scripts included, and the browser tests in Chromium. `firefox` and `webkit` run the browser tests in their engines. Every job installs from the lockfile. `.scripts/checks/ci-scope.ts` says which jobs a run has. The jobs run on Linux, headless, on GitHub-hosted runners, with the browsers that the locked `playwright` package pins. Playwright's WebKit isn't Safari, and no run here reads real Safari.

## Which run tests in which engines

**A pull request's `verify` tests in Chromium, and the merge queue's in Chromium, Firefox and WebKit**. So nothing reaches `main` before the three engines have passed on the tree that it lands with, and an accepted pull request can still fail in the queue.

| Run of `verify` | Firefox and WebKit |
| --- | --- |
| A pull request | No, unless it changes `.github/`, a `vitest.config.ts`, `.scripts/vitest/`, `package-lock.json` or `.scripts/checks/ci-scope.ts` |
| An entry of the merge queue | Yes |
| A push to `main` | No, when the queue has run them on the same commit. Otherwise yes |
| Started by hand, with `gh workflow run verify.yml --ref <branch>` | Yes |

Each of these runs also has every other job of the gate except `records`. A run with the two engines is a **full run**. A run that `[noci]` reduces isn't in the table: `records` is the only job of the gate that it has, so it has no tests in a browser.

## Engines in development and in review

Development runs in Chromium, a review runs in the three engines, and the merge queue runs the whole suite in each.

- **An implementer runs Chromium:** rows, suites, witnesses and probes. The pull request's `verify` runs every row in Chromium, and the merge queue's in Firefox and WebKit too.
- **The exception is a row that can't show its property in Chromium,** because the defect or the code path exists only in another engine, or the row has an engine condition. That row and its witness run in the engines that show it, that file only. Reproducing a CI failure is the same.
- **The implementer doesn't wait for CI.** The report names the head, and says that `verify` is pending or gives its result. A failure returns to the implementer. Nothing is accepted or proposed for merging until `verify` passes on its head, and a reduced run counts. A unit whose subject is CI, the harness or an engine's configuration reads a [full run](#which-run-tests-in-which-engines) before it reports, and starts one by hand when its pull request's isn't full.
- **A feature proof runs the affected files, unmutated, in the three engines.** They are the test files that the unit adds or changes and the files that test the source it changes.
  - **Locally,** one engine at a time with nothing else running, and so are the mutations below. The reviewer's own probes run in the engines that their question is about.
  - **When `verify` has a full run** on the reviewed head, or on the last commit before it that changed more than records, the review reads Firefox and WebKit from that run instead. It names the run, and the affected files pass in its Firefox and WebKit jobs.
  - **When the affected files are most of a package's browser tests,** the review starts a full run by hand on the reviewed head and reads the two engines from it.
  - **When that run is pending,** the review does the rest and reports it pending. Its verdict for Firefox and WebKit waits for that run, and nothing is accepted before it.
  - **When it fails,** a failure of a row in the affected files is the review's finding, reproduced in its engine, that file only. Any other failure is named in the report, and the affected files' results are read from the job's log. A run that didn't reach them gives the review no pass in that engine until a run on its head does.

  It doesn't repeat the whole suite. The local runs and the named run are the review's evidence.

- **The mutations that a feature proof repeats in the three engines:**
  - for each required property, the one that removes its mechanism;
  - each whose mechanism engines implement differently, such as focus and Tab, selectors with a fallback, the accessibility tree, forms and restoration, pointer and touch, top layer and popover, scrolling, layout rounding, animation and timers, custom element and slot timing;
  - each that survived, was called equivalent, or that the reviewer doubts.

  The others are read from the implementer's Chromium record, and the report lists both groups. A mutation that a row catches in one engine and not in another is a finding, unless the row or the contract says why.

- **A recheck** does the same for what the remediation changed.
- **A unit with no feature proof** has Chromium for its rows and its witnesses, and its record says so. Its rows run in Firefox and WebKit first in the merge queue. A contract that changes source, with a property whose mechanism engines implement differently, asks for a feature proof.
- **A contract** says _Rows_ and _Witness_ with no engine, and names one only where one engine alone shows the property. In a contract that already says _in the three engines_, that is the review's for witnesses and affected files, and the merge queue's for rows. A closing condition is met the same way. Runs already made stand.
- **A reading whose question is about engines** runs in those engines, whoever makes it.

To run one file in another engine: `OP_TEST_ENGINES=firefox aube exec just test <file>` in the package, or `webkit`. The devcontainer installs Playwright's Chromium, Firefox and WebKit when it is created and each time it starts.
