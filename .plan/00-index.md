# The repository's record

The record of the repository itself, under the `repo` scope. A decision is a file in [`decisions/`](decisions/), and its number comes from `.scripts/next-id.sh repo:RD`. A finding is a GitHub issue, as [`findings.md`](../.agents/docs/findings.md) says.

To read a decision: `.scripts/entry.sh repo:RD-1`. To list them:

```sh
grep -h '^#### ' .plan/decisions/*.md | sort -V
```

## Plans

- [`parts-plan.md`](parts-plan.md): the `parts` package, for #4. Its contract is `repo:RD-16`. Its readings are in [`checks/parts-1/`](checks/parts-1/README.md).
- [`runtime-plan.md`](runtime-plan.md): the `runtime` package, for #6. Its contract is `repo:RD-21`. Its readings are in [`checks/runtime-4/`](checks/runtime-4/README.md), [`checks/runtime-7/`](checks/runtime-7/README.md) and [`checks/runtime-8/`](checks/runtime-8/README.md).
- [`parts-interface-plan.md`](parts-interface-plan.md): an interface of its own for `parts`, for #17. Its contract is `repo:RD-27`, which supersedes `repo:RD-26` after a prototype and its [review](reviews/parts-interface-2/prototype-reviewer.md), and `repo:RD-18` once it is implemented. Its readings are in [`checks/parts-10/`](checks/parts-10/README.md) and [`checks/parts-11/`](checks/parts-11/README.md), the answers of the prototype in [`checks/parts-12/`](checks/parts-12/README.md), the review's probes in [`checks/parts-13/`](checks/parts-13/README.md), and the experiment that made it simpler in [`checks/parts-14/`](checks/parts-14/README.md).
- [`template-conditions-plan.md`](template-conditions-plan.md): what the static HTML of a template has to be, for #13. Its contract is `repo:RD-18`, which supersedes `repo:RD-17` and `repo:RD-16`. Its readings are in [`checks/parts-6/`](checks/parts-6/README.md) and [`checks/parts-8/`](checks/parts-8/README.md).

## Open questions

What the prototype and its handoff left open, and when each has to be settled. The first package needs only the first group.

**Settled before the first package:**

| Question | Answer |
| --- | --- |
| A parent changes a prop that `init` copied | `repo:RD-3` |
| A condition whose result is text | `repo:RD-18` property 3 |
| Firefox and WebKit | The prototype holds in both, and `repo:RD-18` names what the parsers add |
| Escaping of text and attributes, and URLs | `repo:RD-18` properties 4 and 5 |
| Escaping of the props that the page carries | `repo:RD-4` property 6, which `runtime` implements |
| A property written before a custom element is upgraded | `repo:RD-18` property 13 |
| Real custom elements in a template | `repo:RD-7`. The first application uses the `mx-*` elements |

**Settled by the plan of `runtime`:**

| Question | Answer |
| --- | --- |
| Data that arrives later, and what the view shows until then | `repo:RD-8` |
| Errors in a view, in an effect and in `runtime` | `repo:RD-22` |
| The type of a ref on a component | `repo:RD-21` property 14 |
| A form that the browser fills in again | `repo:RD-23` property 2. Chromium does it after the scripts, and without an event |
| A choice among options or radio buttons before the script has loaded | `repo:RD-23` property 1. Only the chosen one is told |
| `value` of a `select` | `repo:RD-21` properties 19 and 23. A view writes `selected` on each option |
| A click before the script has loaded | `repo:RD-23` property 3. It is lost |
| What the page does until its elements are defined | `repo:RD-23` property 4. `runtime` doesn't wait, and the page is the server's HTML |
| How many root elements a component has | Any number. `repo:RD-21` property 9, and `repo:RD-18` property 3 for the rows of a list |
| State that several components share, and contexts that change | `repo:RD-11` |

**Settled by the plan of `compiler`:** the paths to the holes at build time; how a view writes a property or an attribute of a custom element; hot reload. For the second, the public attributes of the `mx-*` elements are their input, so an attribute is right for nearly everything, `checked` of `mx-checkbox` included. The exception that was read is `value` of a text field, whose attribute is only the default.

A selector for the current row belongs to this plan too (`repo:RD-14`).

**Settled before the first application:**

- Routing.
- How the application gets the `mx-*` elements, because their package isn't on npm.
- A browser that translates the page by itself. The reader's text is in a foreign language, so browsers will offer it, and a translation that replaces text nodes would take them from the parts. `translate="no"` on the host should prevent it. Neither was read.

**Waits until something needs it:**

- Hydration as a module that loads by itself. It costs 583 bytes with Brotli beside fresh rendering ([readings](checks/parts-1/README.md#size)).
- A child that inspects its children. They stay opaque.
- Exit animation. A part removes its nodes at once, so this needs a removal that waits.
- Streaming. HTML in document order needs nothing new. Parts that arrive out of order would need a placeholder. Chromium 158 has one in HTML, `<?start?>` and `<?end?>` with a `template` for it, and Firefox and WebKit read it as comments ([dom-parts.txt](checks/parts-10/dom-parts.txt)).
- Developer tools.
- `moveBefore`, until WebKit has it.
