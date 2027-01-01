# The repository's record

The record of the repository itself, under the `repo` scope. A decision is a file in [`decisions/`](decisions/), and its number comes from `.scripts/next-id.sh repo:RD`. A finding is a GitHub issue, as [`findings.md`](../.agents/docs/findings.md) says.

To read a decision: `.scripts/entry.sh repo:RD-1`. To list them:

```sh
grep -h '^#### ' .plan/decisions/*.md | sort -V
```

## Plans

- [`parts-plan.md`](parts-plan.md): the `parts` package, for #4. Its contract is `repo:RD-16`. Its readings are in [`checks/parts-1/`](checks/parts-1/README.md).
- [`template-conditions-plan.md`](template-conditions-plan.md): what the static HTML of a template has to be, for #13. Its contract is `repo:RD-18`, which supersedes `repo:RD-17` and `repo:RD-16`. Its readings are in [`checks/parts-6/`](checks/parts-6/README.md) and [`checks/parts-8/`](checks/parts-8/README.md).

## Open questions

What the prototype and its handoff left open, and when each has to be settled. The first package needs only the first group.

**Settled before the first package:**

| Question | Answer |
| --- | --- |
| A parent changes a prop that `init` copied | `repo:RD-3` |
| A condition whose result is text | `repo:RD-7` property 3 |
| Firefox and WebKit | The prototype holds in both, and `repo:RD-7` names what the parsers add |
| Escaping of text and attributes, and URLs | `repo:RD-7` properties 4 and 5 |
| Escaping of the props that the page carries | `repo:RD-4` property 6, which `runtime` implements |
| A property written before a custom element is upgraded | `repo:RD-7` property 13 |
| Real custom elements in a template | `repo:RD-7`. The first application uses the `mx-*` elements |

**Settled by the plan of `runtime`:**

- **Data that arrives later.** This is the first question of that plan, because the first application depends on it. The application is a reader for learning a language: a text that is stored only on the device, its translation by an AI, speech, and subtitles that follow the speech. No server can render that text. So the server's HTML can only be the page around it, and everything else is a fresh render, a long list and frequent small updates. `init` can't read the device (`repo:RD-2` property 4), so `runtime` loads the data, and what the view shows until then needs a form.
- Errors in a view, in an effect and in `runtime`.
- The type of a ref on a component. It is the component's root element, and TypeScript knows only that it is an element.
- What a page does with a form that the browser fills in again after a reload. It isn't known in which engines this comes after the scripts.
- A click before the script has loaded. An `input` of type `checkbox` keeps it, and hydration reports it. `mx-checkbox` changes nothing by itself and only fires events, so nothing in the page shows that the user clicked.
- What the page shows and does until its elements are defined. Hydration waits for them (`repo:RD-7` property 13), so their code is part of the time until the page reacts.

**Settled by the plan of `compiler`:** the paths to the holes at build time; how a view writes a property or an attribute of a custom element; hot reload. For the second, the public attributes of the `mx-*` elements are their input, so an attribute is right for nearly everything, `checked` of `mx-checkbox` included. The exception that was read is `value` of a text field, whose attribute is only the default.

**Settled before the first application:** routing, and how the application gets the `mx-*` elements, because their package isn't on npm.

**Waits until something needs it:**

- Hydration as a module that loads by itself. It costs 583 bytes with Brotli beside fresh rendering ([readings](checks/parts-1/README.md#size)).
- A child that inspects its children. They stay opaque.
- Exit animation. A part removes its nodes at once, so this needs a removal that waits.
- Streaming. HTML in document order needs nothing new. Parts that arrive out of order would need a placeholder.
- Developer tools.
- `moveBefore`, until WebKit has it.
