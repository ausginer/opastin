# opastin compiler: two ideas (input for the architect, beside FINDINGS.md "Open questions")

From Mx Architect Explainer with the owner's approval, 2026-12-19. Neither is done before @opastinjs/* exist as packages.

## 1. Hole paths at build time
- The compiler parses each template's HTML with parse5 and emits each hole's path as firstChild/nextSibling code. Removes the runtime prepare() (marker HTML, the TreeWalker pass, the path computation), about 25 lines.
- parse5, not jsdom: parse5 implements the WHATWG parsing algorithm, and parseFragment's default context is <template>, the same as template.innerHTML. jsdom uses parse5 internally and adds nothing needed here.
- Stays at runtime: one innerHTML per template; the empty text anchors of CHILD holes (HTML can't express an empty text node, and without a separator the parser merges adjacent text, "a{x}b"; a comment placeholder such as Solid's <!> would stay in the DOM, against the no-comment-markers design).
- Expected gain: small in size, near zero in speed (prepare runs once per template; hydration doesn't use paths).
- Main risk: parse5 and the browser disagreeing. Check: compare parse5's paths with the browser prepare()'s paths on the prototype's templates.

## 2. A Rust port of the compiler, only on profiling evidence
- Today compile.mjs is a JS layer over oxc: type stripping and parsing are native; JS walks the AST and writes output with magic-string.
- The owner's concern: the cost of crossing the Rust/JS boundary. Valid; moving the AST from Rust to JS is likely the largest cost.
- First step: oxc-parser's raw transfer (AST in a shared buffer, not serialized).
- A full Rust compiler crosses the boundary only with strings (source in, code out): the main argument for a port.
- Costs of a port: napi-rs binaries per platform plus a WASM fallback, a CI build matrix, a more complex release, a Rust toolchain in the container, slower iteration while the rules still change.
- Order: (1) stabilize the rules in TS; (2) wrap the compiler as a Vite plugin and profile it on a real project; (3) enable raw transfer if AST transfer dominates; (4) port to Rust only if the numbers still call for it.
