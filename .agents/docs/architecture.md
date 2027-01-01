# Architecture

What the packages are made of today. The source is the authority, and this document names where to look.

There is one package. Nothing is released, so [`CONTRIBUTING.md`](../../CONTRIBUTING.md) §8 applies: a shape that turns out wrong is replaced, not kept.

## `@opastinjs/parts`

The template format, a template's HTML on the server, and the parts that write it in the browser. It knows no signal and no component: its callers write values into it. Its [README](../../packages/parts/README.md) shows how it is used, and `repo:RD-15` is its contract.

| Module in `src/` | What it owns |
| --- | --- |
| `template.ts` | The format: static HTML and typed holes. One value serves both sides |
| `render-to-string.ts` | The server's string and its escaping. It needs no DOM |
| `parsed-template.ts` | A template as the browser's parser reads it, once per template, and the node of each hole |
| `fresh-nodes.ts` | New nodes of a template. It finds the holes by paths |
| `server-cursor.ts`, `server-nodes.ts` | Hydration: the position in the server's nodes, and the walk that compares them with the template |
| `place.ts` | The nodes of an element's content or of a place among other nodes, and the comment that marks an empty one |
| `attribute-part.ts`, `property-part.ts`, `content-part.ts`, `list-part.ts` | One kind of write each, with `hydrate()` for the server's nodes and `write()` for an update |

- **The two halves share only the format and the conversion of values to text** (`values.ts`), so a bundle has only the half that it uses. `tests/bundle.node.test.ts` checks it.
- **Where a place ends is known only when its part has taken its nodes.** So one cursor goes through the server's nodes, and the caller asks for the holes in order.
- **A group gives its first and last node when it is asked,** because a place at its end changes its nodes.
- **Hydration changes an element only in `ServerCursor.finish()`,** because a `Mismatch` can come until then.

## What comes

These decisions say what the packages will be. `.scripts/entry.sh <address>` prints one.

| Decision | What it settles |
| --- | --- |
| `repo:RD-2` | A component is one `component()` call with `init`, `view` and `runtime` |
| `repo:RD-3` | A prop that `init` copies is a starting value |
| `repo:RD-4` | The three packages, `parts`, `runtime` and `compiler`, and what each owns |
| `repo:RD-5` | Why the packages `html` and `dom-parts` were removed |
| `repo:RD-15` | The server's HTML has no markers, and hydration reads it with the template and the values. `parts` implements it |

## Tooling

- **aube** installs the workspace from `package-lock.json`. **Nx** runs a recipe in each package, and **just** names the recipes, at the root and in each package.
- **tsdown** builds a package's `src/` into its root, where its `exports` point. The output is ignored by git.
- **Vitest** runs the tests, as [test-architecture.md](test-architecture.md) says.
- **oxfmt** formats, and **oxlint** and **ESLint** lint, each with the rules that the other doesn't have.
- **`.scripts/`** has what the agents' work needs: the sessions' start (`cl.sh`), the coordinator's command, the record's resolver and the numbers of its entries, and the gate's scope.
