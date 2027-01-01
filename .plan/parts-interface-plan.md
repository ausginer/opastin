# Plan: the interface of `parts`

The plan for `repo:RD-24`, whose properties the numbers below name. It starts with a [prototype](../.agents/docs/agent-workflow.md#architecture-prototypes), and stops for the owner. The contract with its rows and witnesses, and the production implementation, come after his evaluation.

**It builds on #15,** because property 2 can only be tried with `runtime`. Its branch starts at `7b2e879`. #15 doesn't wait for this work: nothing is released, and the tests of `runtime` are what shows that the new interface loses nothing.

## The prototype's task

Build `parts` with the interface of `repo:RD-24`, and `runtime` on top of it, as code at the normal source paths. The old interface goes: nothing is kept beside the new one.

**The owner can run two flows,** each with one command:

1. **A page without opastin.** Plain TypeScript with `parts` alone: a string from Node, hydration in the browser, a field that the user changes before the script loads, a list that gets, loses and reorders rows, a place that changes between nothing, text and a template, and a part of the page's own for an attribute. This is the flow that decides whether the interface is good, so its code is what the owner reads first.
2. **The reader of `runtime`'s tests,** on the new `parts`.

## Approach

- **Hydration keeps its walk.** The cursor and the comparison work as they do today, and `hydrate` owns them. A part is made when its nodes are known, with its value.
- **The heavy code of a list is in its class:** the keys and the reordering. `hydrate` only makes the rows and gives them to it. This is what makes property 11 hold.
- **What the tests' `Instance` does becomes the package's.** The rows that use it can then run on the published interface, which shows whether the interface is enough.

## What the prototype has to answer

Each of these can change the decision.

1. **Does `runtime` need anything that isn't published (2)?** It does work of its own when a place makes or ends a component, renders a component again after a `Mismatch` while the walk goes on, and tells the model of early input. Say how each is done, and which rows of its tests don't pass.
2. **How does one description of content serve the three functions and `runtime` (8)?** On the server it is a template with its values. In the browser, `runtime` has to attach its effects to what is made.
3. **Can the package see by itself that a hole is the whole content of an element (6),** also in `title` and `textarea`, whose content the parser reads as text?
4. **How does a user learn that an editable property has another value than the model** (`repo:RD-18` property 11), now that he doesn't call the hydration of a part?
5. **What does property 17 do to shifted rows?** Hydrate a list whose first row is missing in the page, with a text typed into one of the fields.
6. **Is the order of writes in property 16 possible in a list** without a cost for each ordinary write?

An argument against a property goes to the architect, as with every plan.

## Readings

- **Size,** minified and with Brotli, for the bundles in the table of `repo:RD-24` and for `mount` and `hydrate` of `runtime`, against `7b2e879`. A bundle that hydrates and is larger than today is reported with its cause.
- **Speed,** in Chromium, with the operations of [parts-1](checks/parts-1/speed.mjs) and [runtime-4](checks/runtime-4/speed.mjs), against `7b2e879`. The [probes](checks/parts-10/README.md) show no clear difference, but they have one small template.

The probes show that the sizes are possible. They aren't a draft of the code.

## What isn't in the prototype

Attributes with static text around a hole, parts of the user's own for content, markers in the HTML, streaming, a complete set of rows and witnesses, and the package's published documentation beyond what the first flow needs.

## After the owner's evaluation

The architect writes the contract, which supersedes `repo:RD-18` and states its properties once, with what `repo:RD-24` adds. So one record has all that is in force, and its reasons, which are now in seven. It also settles what changes in `repo:RD-4` property 3 and `repo:RD-21` property 21. The unit then owes a feature proof, in the three engines.
