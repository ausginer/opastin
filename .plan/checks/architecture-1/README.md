# Probes for `repo:RD-2` to `repo:RD-6`

2026-12-31. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. The prototype is `prototype/holes` of the branch `proto/pure-view-1` at `c355c95`.

| File | Question | Result |
| --- | --- | --- |
| `component-types/` | What does TypeScript infer for `component()`, by position and with named functions? | `result.txt` |
| `props.mjs` | What does a child do when its parent changes a prop that `init` copied? When does the `runtime` of a later child run, and does its effect end? | `props.txt` |
| `parser.mjs` | Which values change on their way through the HTML parser, and does the prototype's hydration accept them? Is a custom element in a cloned template upgraded? | `parser.txt` |
| the prototype's `run-country.mjs` | Does the prototype hold in Firefox and WebKit? | `country.txt` |

The prototype loads its tools from a directory that this repository doesn't have. To run it, `aube install` in `prototype/holes`, add `oxc-parser`, `oxc-transform` and `magic-string` there, point its `createRequire` and Rolldown paths at a checkout of this repository with `node_modules`, and run `node build.mjs`. The four nested components compile to the output that is committed.

In `parser.txt`, the times are of cloning a row and appending it. They compare `cloneNode` with `importNode` in one engine, and not one engine with another.
