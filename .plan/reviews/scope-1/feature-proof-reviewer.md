# Feature proof: the scope `@opastinjs` and the empty `parts`

**Verdict: accepted, with no blocking finding,** at `7d9f88fdad06f5a9cec575f563d2371f0daf95d4` (pull request #8, for #3), read against `main` at `2f34b46e2575bd62f930d4b9cbb7a487eaf8f36a`.

**Contract:** `repo:RD-5` §What #3 does, and the two lines `/.coordinator/` and `/owner-stack.md` in `.gitignore`, which the coordinator added to the task.

## Scope

**Covered:** the whole diff; every tracked file for the old names; the install, format, lint, types, build, size and test commands in a fresh clone; the affected test file in the three engines; the relative links of the changed Markdown.

**Not covered:** the reduced run of `verify`, and the merge queue itself, whose commands were run instead. The design of `parts` belongs to #4.

## What holds

- **Removed:** `packages/html`, the source and the tests of `packages/dom-parts`, the ignored path for `directives` in `.oxlintrc.json`, and `@preact/signals-core` in the lockfile.
- **Kept under the new name:** `Justfile` and the five configuration files of `packages/parts` are renames without a change. The manifest changed only in its name, description, homepage and directory. `src/index.ts` is `export {};`, and one browser test loads it.
- **Left alone:** the product's and the repository's names, the `OP_` variables, `ci-scope.node.test.ts`, the workflow, and every record except the status of `repo:RD-5`.
- **Old names:** a search for `@opastin` as a whole word finds only `repo:RD-5`. Outside the records, `dom-parts` is only in `architecture.md`, which says that it was removed, and `packages/html` only in the sample strings that the decision keeps.
- **The status** of `repo:RD-5` names #8 in the form that `documentation.md` §6 asks for.
- **`.gitignore`:** `git check-ignore` matches both paths at the root, and not `docs/owner-stack.md`.
- **`architecture.md`:** its reason for the browser test is true (mutations 1 and 4), and its table agrees with the five decisions.
- **`.claude/agents/implementer.md`:** the change is right. `node_modules/@opastinjs` holds the link to `packages/parts`, and `node_modules/@opastin` doesn't exist.

## Findings

### Local id `reviewer-1`, tier B, not blocking: the README's first sentence and two manifests describe what doesn't exist yet

- **Current behavior.** `README.md` line 3 and the root manifest's description say "A signal-based component framework that renders on the server and hydrates in the browser". The description of `packages/parts` says "An HTML template format for the server and the browser, with hydration".
- **Evidence.** The only package source is `export {};`. `repo:RD-2`, `repo:RD-3`, `repo:RD-4` and `repo:RD-6` each say that they are unimplemented.
- **Why it is a problem.** The task requires that a changed document says what is true at this revision, and these sentences are in the present tense. The effect is small: the README's table says that the package exports nothing yet, the README says that nothing is released, and the manifests are private.
- **Required property.** A reader can tell the goal from what exists.

### Local id `reviewer-2`, tier C, on the plan: the list in `repo:RD-5` leaves out a file

- **Evidence.** `.claude/agents/implementer.md` named `node_modules/@opastin`, and the section's list of files to correct doesn't have it. The section's rule, which renames `@opastin/` to `@opastinjs/`, does cover the change.
- **Why it is a problem.** The list reads as complete. The implementation is right, and nothing is owed in the code.

### Local id `reviewer-3`, tier B, not caused by this branch: two coordinator tests reach their 5 s limit on a loaded machine

- **Tests,** both in `.scripts/coordinator/coordinator.node.test.ts`, which this branch doesn't change: "should refuse each owner-reserved path, a moved one and one that is not ASCII included" and "should let another role run status and failures alone".
- **Evidence.** Both timed out in the whole local Chromium run, and the other 537 tests passed. The two tests were then run without the rest of the suite, twice on each revision, at a load average of 96 to 99 on 12 cores. On this head both passed once, in 4.8 s and 4.2 s, and both timed out once. On `main` both timed out twice. In CI they took 1.5 s and 2.2 s.
- **The implementer's claim** of a timeout under load is right in its cause. A run of the test alone doesn't always pass, and a second test is affected.
- **Required property.** The result of a test doesn't depend on what else the machine runs.

## What was run

**`verify` run 53056994967** is a full run on the reviewed head, and it passed: `static`, `chromium` with 539 of 539 tests, and `firefox` and `webkit`, where `tests/index.browser.test.ts` passed.

**In a fresh clone at the reviewed head,** each of these passed:

- `aube ci`; then `aube install --fix-lockfile`, which left the lockfile unchanged;
- `just fmt-check`, `just lint`, `just typecheck`, `just build`, `just size` and `just clean-build`; the format and the lint also after the build;
- `just test` in `packages/parts`, in Chromium, Firefox and WebKit, one at a time;
- `just test --project '*/firefox'` and `just test --project '*/webkit'`, each with its `OP_TEST_ENGINES`, as the merge queue runs them.

The whole `just test` in Chromium failed only in the two tests of `reviewer-3`.

**Mutations repeated in the three engines.** Each made the test command fail in each engine:

| # | Mutation | Result |
| --- | --- | --- |
| 1 | The browser test is deleted | _No test files found_ |
| 2 | `src/index.ts` exports a value | The test fails: `['part']` is not `[]` |
| 3 | `src/index.ts` throws when it loads | The test file fails to import |
| 4 | The list in the root's `vitest.config.ts` is empty | _No projects were found_ |
| 5 | That list has the two old names | The projects' root paths don't exist |

Mutations 1 and 4 also confirm the two failures that `repo:RD-5` predicts, now in WebKit too.

**Mutations read from the implementer's record:** none. The pull request reports none.

**Links:** a scratch script resolved the relative links and anchors of the six changed Markdown files, and found none broken. `git diff --check` is clean.

## Outside the tree

These are the coordinator's or the owner's, as `repo:RD-5` says, and were still open when this was read: the GitHub repository's description is the old one, and the labels `pkg:html` and `pkg:dom-parts` still exist beside `pkg:parts`.
