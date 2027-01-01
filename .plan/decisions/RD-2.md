#### RD-2 — A component is one `component()` call with `init`, `view` and `runtime`

2026-12-31. Unimplemented: #6 implements the part of the runtime. The compiler has no issue yet. **Implemented** by #15 for the part of the runtime.

**Decision.** A component is the value of a call to `component()`, which `@opastinjs/runtime` exports and the compiler replaces. The call takes one object with up to three functions, in this order. A module holds any number of components.

```tsx
export const CountrySearch = component({
  init: ({ query = '' }: Props) => ({ query }),
  view: ({ countries }, { query }, refs: Refs) => {
    const match = countries.filter((c) => c.name.includes(query));
    return (
      <main>
        <input type="search" ref={refs.query} value={query} />
        <ul>{match.map((c) => <li key={c.code}>{c.name}</li>)}</ul>
        {!match.length && <p>Nothing found</p>}
      </main>
    );
  },
  runtime: (props, { query }, refs) => {
    refs.query.addEventListener('input', () => {
      query.value = refs.query.value;
    });
  },
});
```

| Function | What it does | Where and when |
| --- | --- | --- |
| `init(props, use)` | Returns the model, a plain object with the starting state. `use` reads a context | On the server and in the browser, once per instance |
| `view(props, model, refs)` | Pure. Returns JSX | On the server as written. In the browser it never runs as a whole: each expression in it runs again when something that it reads changes |
| `runtime(props, model, refs)` | Attaches listeners and changes the model. Props and model fields are signals here | In the browser only, once per instance |

Only `view` is required.

##### RD-2 §Properties

1. **The compiler reads one module at a time.** A JSX tag with a capital letter is a component, wherever its name comes from: the same module, an import under any name, or a package. The compiler never opens another module to compile this one.
2. **`component` is known by its import,** not by its spelling. The call is the value of a module-level `const`. `view` is written inside the call, because the compiler reads its source. `init` and `runtime` can be any expression, so two components can share one imported function.
3. **The author annotates the props once and the refs once.** TypeScript infers the rest: the model from `init`, and all the parameters of `runtime`. Inference follows the order of the properties, so `runtime` is written last.
4. **`init` and `view` give the same result on both sides** for the same props and contexts. They read their parameters and the module's constants, and no clock, random number, storage or locale of the device. What only the device knows, `runtime` loads, after hydration.
5. **`runtime` runs when the instance's nodes are in the document,** also for an instance that is made after the mount. It can return a function, which runs once when the instance ends. An effect that it makes with the package's `effect` ends with the instance.
6. **Props are read-only in `runtime`.** A child tells its parent something through a DOM event that bubbles.
7. **The server's output has no `runtime` and no client graph, and the browser's has no server view.** The compiler has two targets. A bundler can't do this alone, because it keeps every property of an object that is passed on as a whole.

The rules for what a view may contain stay as the prototype has them ([FINDINGS.md](https://github.com/ausginer/opastin/blob/c355c9501e7c2c74a50858cd1760c9223d98864c/prototype/FINDINGS.md), _Compiler rules_), until the compiler's plan. The rule for a prop that `init` copies is `repo:RD-3`.

**Why a call, and not a module per component.** The prototype has one component per module, with `init`, the view and `runtime` as separate exports. The call wins on four points:

- **Small components stay together.** The prototype's example needs four files, and two of its components are a view of a few lines.
- **Types.** With separate exports, nothing connects the three functions, so the author writes `Model = ReturnType<typeof init>`, `Signals<Props>`, `Signals<Model>` and `Live<Refs>` by hand. In the call, all four are inferred. Read with TypeScript 6.0.3 and the native 7.1.0-beta, also for a component that contains itself and for one with a type parameter ([component-types](../checks/architecture-1/component-types/)).
- **Imports.** The prototype treats a named import from a `.tsx` file as a component and rewrites it to a namespace import. A re-export, another name or a package breaks that. A component that is an ordinary value needs no such rule.
- **The value already exists.** The prototype's runtime takes a component as an object with `init`, `client` and `runtime`, so nothing below the compiler changes.

**Why named functions, and not three arguments by position.** The hypothesis was `component(init, view, runtime)`. Its types are inferred as well. But `init` and `runtime` are both optional, and a call with two functions doesn't say whether it is `init` with a view or a view with `runtime`. A reader has to look into the bodies, and so does the compiler, which has no types. The names also say which lifetime a piece of code belongs to, which is the idea of the model. The price is one more level of indentation.

**Other forms that lost:**

- **One function for everything,** as in React and Solid: the reader has to know which line runs when, and that is the problem this model removes.
- **A custom element per component:** application logic in elements costs a registration and an upgrade per component, and the model works in light DOM without it.

**What the prototype doesn't do yet.** `runtime` of a child that is made after the mount runs before its node is in the document, what it returns is ignored, and its effect stays alive after `dispose()` ([props.txt](../checks/architecture-1/props.txt), `late`). Property 5 asks for all three. The compiler's two targets and the `component()` form haven't been built.
