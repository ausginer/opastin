# Plan: the interface of `parts`

The plan for `repo:RD-26`, whose properties the numbers below name. It starts with a [prototype](../.agents/docs/agent-workflow.md#architecture-prototypes), and stops for the owner. The contract with its rows and witnesses, and the production implementation, come after his evaluation.

**It builds on #15,** because property 2 can only be tried with `runtime`. Its branch starts at `7b2e879`. #15 doesn't wait for this work: nothing is released, and the tests of `runtime` are what shows that the new interface loses nothing.

## The prototype's task

Build `parts` with the interface of `repo:RD-26`, and `runtime` on top of it, as code at the normal source paths. The old interface goes: nothing is kept beside the new one.

**The owner can run two flows,** each with one command:

1. **A page without opastin.** Plain TypeScript with `parts` alone, in these steps:
   - a string from Node, and hydration in the browser;
   - a field that the user changes before the script loads;
   - a list that gets, loses and reorders rows, with a button in each row that has a listener, and a write to one value of one row;
   - a row whose template changes while its key stays;
   - a place that changes between nothing, text and a template;
   - a part of the page's own for `class` that takes a list of names;
   - server's HTML that differs in one attribute and in one element, and what the page is told of it.

   This is the flow that decides whether the interface is good, so its code is what the owner reads first.

2. **The reader of `runtime`'s tests,** on the new `parts`.

## Approach

- **Each hole has its value in the literal,** and a function of the user's own returns the literal. `repo:RD-26` has the reasons, and [parts-11](checks/parts-11/README.md) the price.
- **Hydration keeps its walk.** The cursor and the comparison work as they do today, and `hydrate` owns them. A part is made when its nodes are known, with its value.
- **Everything that changes the server's nodes waits for the end of the walk:** corrections, templates that are made again, and properties that the server couldn't write. So a failure has nothing to undo.
- **The heavy code of a list is in its class:** the keys and the reordering. `hydrate` only makes the rows and gives them to it. This is what makes property 11 hold.
- **What the tests' `Instance` does becomes the package's.** The rows that use it can then run on the published interface, which shows whether the interface is enough.

## What the prototype has to answer

Each of these can change the decision.

1. **Does `runtime` need anything that isn't published (2)?** It makes and ends components with a place, and tells the model of early input. Its repair after a `Mismatch` becomes the package's (18), and may then reach less than a whole component, so `repo:RD-21` property 12 is read anew. Say how each is done, and which rows of its tests don't pass.
2. **How does `runtime` attach its effects to what is made (8, 20)?** Three things are needed there:
   - a source runs once for the first render, and not a second time to subscribe;
   - a row that stays doesn't compute its values again when the list changes, because its signals already write them;
   - a component that follows another one of the same kind in a place gets new elements (13).
3. **Can the package see by itself that a hole is the whole content of an element (6),** also in `title` and `textarea`, whose content the parser reads as text?
4. **In which form does the caller learn of each difference (19)?** `runtime` has to find the elements whose value the model doesn't know, and leave out the ones that were dropped.
5. **What does it cost that a typed text doesn't reach another row (17)?** Hydrate a list whose first row is missing in the page and whose last one is too many, with a text typed into one of the fields.
6. **Is the order of writes in property 16 possible** in a list and in a group, without a cost for each ordinary write? The cases of [`writes.mjs`](checks/parts-11/writes.mjs) have to come out right in the three engines.

An argument against a property goes to the architect, as with every plan.

## Readings

- **Size,** minified and with Brotli, for the bundles in the table of `repo:RD-24` and for `mount` and `hydrate` of `runtime`, against `7b2e879`. A bundle that hydrates and is larger than today is reported with its cause. Properties 17 to 19 come on top of that table, so give their share by itself.
- **Speed,** in Chromium, with the operations of [parts-1](checks/parts-1/speed.mjs) and [runtime-4](checks/runtime-4/speed.mjs), against `7b2e879`. The probes show no clear difference, but they have one small template.

The probes ([parts-10](checks/parts-10/README.md), [parts-11](checks/parts-11/README.md)) show that the sizes, the types and the form are possible. They aren't a draft of the code.

## What isn't in the prototype

Attributes with static text around a hole, parts of the user's own for content, a hole without a class for a smaller server bundle, markers in the HTML, streaming, a complete set of rows and witnesses, and the package's published documentation beyond what the first flow needs.

## After the owner's evaluation

The architect writes the contract, which supersedes `repo:RD-18` and states its properties once, with what `repo:RD-26` adds. So one record has all that is in force, and its reasons, which are now in eight. It also settles what changes in `repo:RD-4` property 3 and `repo:RD-21` properties 12 and 21. The unit then owes a feature proof, in the three engines.
