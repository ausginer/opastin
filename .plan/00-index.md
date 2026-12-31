# The repository's record

The record of the repository itself, under the `repo` scope. A decision is a file in [`decisions/`](decisions/), and its number comes from `.scripts/next-id.sh repo:RD`. A finding is a GitHub issue, as [`findings.md`](../.agents/docs/findings.md) says.

To read a decision: `.scripts/entry.sh repo:RD-1`. To list them:

```sh
grep -h '^#### ' .plan/decisions/*.md | sort -V
```

## Plans

- [`parts-plan.md`](parts-plan.md): the `parts` package, for #4. Its contract is `repo:RD-6`.

## Open questions

What the prototype and its handoff left open, and when each has to be settled. The first package needs only the first group.

**Settled before the first package:**

| Question | Answer |
| --- | --- |
| A parent changes a prop that `init` copied | `repo:RD-3` |
| A condition whose result is text | `repo:RD-6` property 3 |
| Firefox and WebKit | The prototype holds in both, and `repo:RD-6` names what the parsers add |
| Escaping of text and attributes, and URLs | `repo:RD-6` properties 4 and 5 |
| Escaping of the props that the page carries | `repo:RD-4` property 6, which `runtime` implements |
| A property written before a custom element is upgraded | `repo:RD-6` property 13 |

**Settled by the plan of `runtime`:**

- **Data that arrives later.** This is the first question of that plan, because the first application depends on it. The application is a reader for learning a language: a text that is stored only on the device, its translation by an AI, speech, and subtitles that follow the speech. No server can render that text. So the server's HTML can only be the page around it, and everything else is a fresh render, a long list and frequent small updates. `init` can't read the device (`repo:RD-2` property 4), so `runtime` loads the data, and what the view shows until then needs a form.
- Errors in a view, in an effect and in `runtime`.
- The type of a ref on a component. It is the component's root element, and TypeScript knows only that it is an element.
- What a page does with a form that the browser fills in again after a reload. It isn't known in which engines this comes after the scripts.

**Settled by the plan of `compiler`:** the paths to the holes at build time; how a view writes a property or an attribute of a custom element; hot reload.

**Settled before the first application:** routing. Whether the application uses the `mx-*` elements isn't known. If it does, they are the first test of `repo:RD-6` property 13 with real elements.

**Waits until something needs it:**

- Hydration as a module that loads by itself. The prototype's cost was about 0.9 KB with Brotli, and the readings of #4 give the real number.
- A child that inspects its children. They stay opaque.
- Exit animation. A part removes its nodes at once, so this needs a removal that waits.
- Streaming. HTML in document order needs nothing new. Parts that arrive out of order would need a placeholder.
- Developer tools.
- `moveBefore`, until WebKit has it.
