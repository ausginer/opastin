#### RD-1 — The repository takes its agent workflow and its tooling from material-x

2026-12-30. The owner decided it. It holds in this repository's documents, scripts and configuration.

**Decision.** This repository works as [material-x](https://github.com/ausginer/material-x) does: the same roles, work slots in worktrees, coordinator, work queue, findings as issues, record, review and merge rules, devcontainer, build, test and lint tools. The state that was taken is material-x's `main` at `8e2c928db`.

**Why.** The flow is proven there, and the code here is old enough that adapting the rules to it would have kept what nobody needs.

**What an agent can't do** is the same too. `.devcontainer/` is mounted read-only in the container, because the host runs what it says. The container's token has no right to change `.github/workflows/`. The owner merges a change to `.github/` or to the agents' rules.

**What wasn't taken,** because its subject isn't here:

- the visual tests with their recorded baselines and the `baselines` role;
- the documentation site, Storybook and the deployment to GitHub Pages;
- the release workflow and its document, because nothing is released;
- the skills and the documents about Material 3, tokens, CSS and web components, and the rules of `CONTRIBUTING.md` that belong to them;
- the lint plugin with material-x's own rules, the size reports in pull requests, Codecov, the Windows job and the run in real Safari;
- material-x's record. A number that a document here cites is this repository's.

**What was removed from the old code:** `packages/dom-parts/src/parts.ts` and `template.ts` with their empty test, and `packages/html/src/directives/repeat.ts`. None was finished: `template.ts` used names that were defined nowhere, and `repeat` rendered nothing. They are in git's history at `04ac2b6`.
