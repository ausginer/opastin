# Architecture

What the packages are made of today. The source is the authority, and this document names where to look.

There are two packages, and `runtime` builds on `parts`. Nothing is released, so [`CONTRIBUTING.md`](../../CONTRIBUTING.md) §8 applies: a shape that turns out wrong is replaced, not kept.

## `@opastinjs/parts`

The template format, a template's HTML on the server, and the parts that write it in the browser. It knows no signal and no component: its callers write values into it. Its [README](../../packages/parts/README.md) shows how it is used, and `repo:RD-18` is its contract.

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

## `@opastinjs/runtime`

Components on top of the parts: their server's HTML, their life in the browser, and the updates that a signal sets off. Its [README](../../packages/runtime/README.md) shows how it is used, and `repo:RD-21` is its contract. `repo:RD-3`, `repo:RD-8`, `repo:RD-11`, `repo:RD-22` and `repo:RD-23` settle single questions of it. There is no compiler yet, so its tests write by hand what the compiler will generate (`tests/support/define.ts`).

| Module in `src/` | What it owns |
| --- | --- |
| `index.ts`, `generated.ts`, `jsx-runtime.ts` | The three entries: for authors, for the compiler's output, and for the JSX types |
| `component.ts`, `context.ts` | The types of a component, and contexts |
| `render-to-string.ts` | A component on the server. It needs neither a DOM nor an effect |
| `signals.ts` | The only import of the signal engine |
| `updates.ts` | What waits for the end of an update: values of fields, errors and the `runtime` of new instances |
| `effect.ts` | The package's `effect`, and the capture of every effect that a function makes |
| `scope.ts` | What ends together: the tree of mounts, components, branches and rows |
| `fragment.ts`, `instance.ts` | A piece of a view that is made as often as it is shown, and a component as one |
| `bindings.ts`, `refs.ts` | One function for each kind of hole, which connects a source to a part |
| `root.ts`, `mount.ts`, `hydrate.ts`, `hydration.ts` | A host: the first render, early input, the walk through the server's nodes, and the repair |

- **An update ends when two rounds of the engine have run no effect of the package.** `updates.ts` notifies its own effect again until then, and starts to count again after each round of `runtime`s. One quiet round isn't enough: a change can go down through nested rows one round at a time.
- **A waiting `runtime` runs when none inside its instance waits,** and all that can run do so in one round. The engine allows about 100 rounds in one update, so a round for each instance would end a long list.
- **A place that fails subscribes to what its failed code read.** Each step that the error passes notes its read for the mount, and the place reads them again. So the engine tries it again, and a first render that succeeds notes nothing.
- **Each scope is in the one outside it from the moment it is made.** So everything that a first attempt made ends with it, whatever the parts know of it.
- **`mount` and `hydrate` share all but where the nodes come from.** `hydrate.ts` alone imports the walk, and passes it down.

## What comes

These decisions say what the packages will be. `.scripts/entry.sh <address>` prints one.

| Decision | What it settles |
| --- | --- |
| `repo:RD-2` | A component is one `component()` call with `init`, `view` and `runtime` |
| `repo:RD-3` | A prop that `init` copies is a starting value |
| `repo:RD-4` | The three packages, `parts`, `runtime` and `compiler`, and what each owns. There is no `compiler` yet |
| `repo:RD-5` | Why the packages `html` and `dom-parts` were removed |
| `repo:RD-18` | The server's HTML has no markers, and hydration reads it with the template and the values. `parts` implements it |
| `repo:RD-21` | The contract of `runtime`, which implements it |

## Tooling

- **aube** installs the workspace from `package-lock.json`. **Nx** runs a recipe in each package, and **just** names the recipes, at the root and in each package.
- **tsdown** builds a package's `src/` into its root, where its `exports` point. The output is ignored by git.
- **Vitest** runs the tests, as [test-architecture.md](test-architecture.md) says.
- **oxfmt** formats, and **oxlint** and **ESLint** lint, each with the rules that the other doesn't have.
- **`.scripts/`** has what the agents' work needs: the sessions' start (`cl.sh`), the coordinator's command, the record's resolver and the numbers of its entries, and the gate's scope.
