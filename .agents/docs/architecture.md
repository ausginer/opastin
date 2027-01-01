# Architecture

What the packages are made of today. The source is the authority, and this document names where to look.

There is one package, and it is empty. Nothing is released, so [`CONTRIBUTING.md`](../../CONTRIBUTING.md) §8 applies: a shape that turns out wrong is replaced, not kept.

## `@opastinjs/parts`

Its `src/index.ts` exports nothing. One browser test loads it, because the merge queue's Firefox and WebKit commands fail when no package has a browser test.

## What comes

These decisions say what the packages will be. `.scripts/entry.sh <address>` prints one.

| Decision | What it settles |
| --- | --- |
| `repo:RD-2` | A component is one `component()` call with `init`, `view` and `runtime` |
| `repo:RD-3` | A prop that `init` copies is a starting value |
| `repo:RD-4` | The three packages, `parts`, `runtime` and `compiler`, and what each owns |
| `repo:RD-5` | Why the packages `html` and `dom-parts` were removed |
| `repo:RD-6` | The server's HTML has no markers, and hydration reads it with the template and the values |

## Tooling

- **aube** installs the workspace from `package-lock.json`. **Nx** runs a recipe in each package, and **just** names the recipes, at the root and in each package.
- **tsdown** builds a package's `src/` into its root, where its `exports` point. The output is ignored by git.
- **Vitest** runs the tests, as [test-architecture.md](test-architecture.md) says.
- **oxfmt** formats, and **oxlint** and **ESLint** lint, each with the rules that the other doesn't have.
- **`.scripts/`** has what the agents' work needs: the sessions' start (`cl.sh`), the coordinator's command, the record's resolver and the numbers of its entries, and the gate's scope.
