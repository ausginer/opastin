#### RD-5 — `html` and `dom-parts` are removed

2026-12-31. Unimplemented: #3 implements it. **Implemented** by #8.

**Decision.** The code of both packages from 2025 is deleted, and nothing of it moves into the new ones. The last commit that has it is `766c186`.

**Why.**

- **`html`** renders tagged templates in the browser only. It has no server half and no hydration, it puts strings into the HTML without escaping them, and it finds out through a `MutationObserver` that a part has ended. Each of these is the opposite of what `repo:RD-4` and `repo:RD-6` ask for.
- **`dom-parts`** follows the DOM Parts proposal and exports nothing. The prototype kept the proposal's names and rejected an implementation of it.
- Neither is released or used, so nobody needs a transition (`CONTRIBUTING.md` §8).

If templates without a compiler are wanted later, they are a small layer over the template format of `parts`, and not a reason to keep `html`.

##### RD-5 §What #3 does

**Removes:**

- `packages/html` as a whole, with `@preact/signals-core` in the lockfile;
- `packages/dom-parts/src` and `packages/dom-parts/tests`;
- the ignored path `packages/*/directives/**/*` in `.oxlintrc.json`, which was `html`'s build output.

**Keeps, under a new name:** the rest of `packages/dom-parts` becomes `packages/parts`, the package `@opastinjs/parts`: its manifest with a new description, `Justfile`, and the configuration of the build, the types, the linters and the tests. Its `src/index.ts` exports nothing, and one browser test loads it. #4 replaces both.

**This package and its test can't be left out.** The merge queue runs `just test --project '*/firefox'` and the same for WebKit. Without any package that command fails with _No projects were found_, and with a package that has no browser test it fails with _No test files found_. With the one test it passes, and so do the format, the lint, the types and the size. This was read in a clone at `766c186` with the Firefox command; WebKit's differs only in the engine's name. Changing the workflow instead would weaken the gate.

**Renames** `@opastin/` to `@opastinjs/`, and corrects what names the old packages:

- the root manifest's name and description, and the lockfile through `aube install`;
- `README.md`, whose table and description are about the old packages;
- `.agents/docs/architecture.md`, which then describes one empty package and names `repo:RD-2` to `repo:RD-6` for what comes;
- the list in the root's `vitest.config.ts`;
- the examples in `CONTRIBUTING.md`, `.agents/docs/handoff.md` and the comment in `.scripts/vitest/vitest-config.ts`;
- the path `node_modules/@opastin` in `.claude/agents/implementer.md`.

The rename covers every other place that has the old scope, whether the list names it or not.

**Leaves as they are:** the product's name `opastin`, the repository's name and address, the board's name, the `OP_` variables, the paths in `.scripts/checks/ci-scope.node.test.ts`, which are only sample strings, and every record.

**Outside the tree,** for the coordinator or the owner: the GitHub repository's description, and the labels `pkg:html` and `pkg:dom-parts`, in whose place `pkg:parts` comes.
