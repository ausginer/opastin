#### RD-3 — A prop that `init` copies is a starting value

2026-12-31. Unimplemented: #6 implements the part of the runtime. The compiler has no issue yet. **Implemented** by #15 for the part of the runtime.

**Decision.** `init` runs once, so a model field that it copies from a prop starts with the prop's value and then belongs to the component. A later change of the prop doesn't reach it. The author says what else should happen:

| What the component needs | What the author writes |
| --- | --- |
| Show the parent's value | The view reads the prop. There is no model field |
| Start from the parent's value and then keep its own | `init` copies the prop |
| Edit the value, and take the parent's when it changes | `init` copies the prop, and `runtime` links them |
| Start again for another subject, such as another text | The parent gives the child a `key` |

The link is one effect:

```ts
runtime: (props, { query }) => {
  effect(() => {
    query.value = props.query.value;
  });
};
```

##### RD-3 §Properties

1. **A change of the prop leaves a copied field as it is.**
2. **With the link, the parent's change replaces the field,** a local edit included. A parent that sets an equal value replaces nothing. Text that was typed before the script loaded survives the first run of the effect.
3. **`key` works on every component in a view,** and not only on the rows of a list. A new key ends the instance and makes a new one.
4. **Nothing warns.**

**Why the copy stays by default.** Both answers are right in some component. A search field should follow the address when the user goes back. A draft must not disappear because another device saved the same note. The default is the one that never loses what the user typed, and it is what "once per instance" says. The other needs one visible line, in the function whose lifetime it has.

**What lost:**

- **The compiler makes a copied field follow its prop,** as a linked signal does. The author can't see it at the place, it loses drafts, and it works only while `init` is a plain object literal: in a longer function, the compiler can't tell which field comes from which prop.
- **`init` runs again when a prop changes.** Every field is reset, also the ones that have nothing to do with the prop.
- **A warning when `init` copies a prop.** The compiler reads one module, so it can't see whether a parent ever changes the prop, and it would warn about correct code such as the example in `repo:RD-2`. A check in the browser would ship to every user (`CONTRIBUTING.md` §1.1 and §1.3).

**Read.** The four behaviors, on the prototype's runtime with hand-written client code, in Chromium, Firefox and WebKit ([props.txt](../checks/architecture-1/props.txt)). `key` was read as a list with one item. The compiler has no rule for it outside a list yet.
