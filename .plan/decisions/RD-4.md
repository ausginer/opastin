#### RD-4 — Three packages: `parts`, `runtime` and `compiler`

2026-12-31. The scope `@opastinjs` and the rule for a Rust compiler are the owner's. Unimplemented: #3 makes the place for `parts` and #4 fills it. #6 makes `runtime`, and `compiler` has no issue yet. **Implemented** by #12 for `parts`, which is properties 1 to 3 without `runtime`'s part of 3. **Implemented** by #15 for `runtime`, which is the rest of property 3 and properties 4 to 6. What the compiler does for property 4 is open. `repo:RD-24` changes property 3 for `parts`, once it is implemented.

**Decision.**

| Package | Owns | Depends on |
| --- | --- | --- |
| `@opastinjs/parts` | The template format, a template's HTML on the server, the parts that write one place in the DOM, hydration, `Mismatch`, keyed lists | Nothing |
| `@opastinjs/runtime` | `component`, contexts, `mount`, rendering a component on the server, `effect`, what ends with an instance, how signals drive the parts, refs, the replay of early input, the props in the page, the JSX types | `@opastinjs/parts`, and `@preact/signals-core` as a peer |
| `@opastinjs/compiler` | `.tsx` to JavaScript for the server and for the browser, and the Rolldown and Vite plugin | Build tools. It runs in Node only |

##### RD-4 §Properties

1. **`parts` knows no signal and no component.** Its callers write values into it.
2. **The server half and the browser half of `parts` are in one package.** Hydration has no markers, so it works only while both read one format (`repo:RD-18`).
3. **`parts` and `runtime` load in Node without a DOM,** and a bundle has only the half that it uses.
4. **Generated code imports from `@opastinjs/runtime` alone,** through an entry that is only for generated code. An application doesn't install `parts` itself, so an import of it may not resolve there. The separate entry keeps what the compiler needs out of the public API.
5. **`runtime` has one signal engine, `@preact/signals-core`,** behind one internal module. There is no public adapter. It is a peer because an application makes signals of its own, and a signal of another copy isn't recognized.
6. **The props that `runtime` writes into the page can't end their `<script>` element,** whatever text they contain.
7. **The compiler is TypeScript over oxc.** A Rust version comes only if profiling of a real project asks for it.

**Why these three.** The borders follow who needs what. `parts` has a small contract that can be proven without a compiler and without signals, so it is first. The compiler brings a native parser, which an application must not install to run.

**Why no exchangeable engine.** The prototype ran on two engines with the same results, so the internal module is enough to change the engine later. A public adapter would be an extension point with one user (`CONTRIBUTING.md` §2.2), and application code writes `.value`, so an exchange would change that code anyway.

**What lost:** one package with several entries, because of the compiler's dependencies; and a separate package for the server, which would hold a second copy of the template format.

**Left to the compiler's plan:** how its manifest ties its version to `runtime`'s, and the computation of the paths to the holes at build time ([compiler-ideas.md](https://github.com/ausginer/opastin/blob/c355c9501e7c2c74a50858cd1760c9223d98864c/prototype/compiler-ideas.md)). `parts` computes them once per template until then.
