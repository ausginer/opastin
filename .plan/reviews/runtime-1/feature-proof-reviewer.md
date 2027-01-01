# Feature proof: the `runtime` package

**Verdict after the [recheck](#recheck): accepted** at `de3ac89898426e4df30e19ff04b9e94ec8736c71`, with no open finding. The three engines were read at `6ccdbd322433f844e587f801974f01d89eb34f06`, and [what changed after it](#the-last-difference) is only comments, the `README.md` and records.

**The first verdict: not accepted yet, with two blocking findings,** at `35cb6d2224b78afc8231675320a7c05feb3dcda9` (pull request #15, for #6), read against `main` at `4dcaf5c2ee8cb346a92e7b81d6e0edf590454bc9`. Everything else that the contract asks for holds in Chromium, Firefox and WebKit, apart from the smaller findings below.

**Contract:** `repo:RD-19`, with `repo:RD-3`, `repo:RD-8`, `repo:RD-9`, `repo:RD-10` and `repo:RD-11`, and the properties of `repo:RD-2` and `repo:RD-4` that they name. **Plan:** [`runtime-plan.md`](../../runtime-plan.md). **Evidence of this review:** [`checks/runtime-6`](../../checks/runtime-6/README.md).

| Finding | Tier | Blocks | In short |
| --- | --- | --- | --- |
| `reviewer-1` | A | Yes | A new row or branch stays missing when its data comes later in the same update |
| `reviewer-2` | A | Yes | `value` of a `select` shows another option than the model, and then changes the model |
| `reviewer-3` | A | No | An error that leaves `hydrate` after a repair leaves another page, and the repair isn't reported |
| `reviewer-4` | A | No | `hydrate` inside an effect subscribes that effect to what a listener reads |
| `reviewer-5` | B | No | An error in an `effect` isn't always reported, as `repo:RD-9` property 4 says |
| `reviewer-6` | B | No | The limit of the depth also counts a `runtime` that writes nothing |
| `reviewer-7` | B | No | The example of the `README.md` shows a failed load beside the text that came later |
| `reviewer-8` | B | No | The JSX types refuse ten attributes of HTML, such as `crossorigin` of `audio` |
| `reviewer-9` | B | No | Two published texts leave out a condition |
| `reviewer-10` | C | No | Five changes of the source and one type rule have no row |

## Scope

**Covered:** the whole source and every test of the package; the plan's rows against the tests and the witnesses; the `README.md` and the published JSDoc; the affected files and 50 mutations in the three engines; the reading of `restore.mjs`, and the same on a real page with the package itself; the architect's probes of properties 2, 3 and 22, now in the three engines.

**Not covered:** the real `mx-*` elements; Safari itself; the speed, because the machine had other work, and the sizes, which were both read from `checks/runtime-4`; what the compiler does for properties 18 and 20; a page that the browser kept whole in memory.

## Findings

### Local id `reviewer-1`, tier A, blocking: a new row or branch stays missing when its data comes later in the same update

- **Contract.** `repo:RD-19` property 8: after any sequence of writes, the DOM is what the server's string gives for the same props and model. Property 7 and its reason say that correct code can run once with values that don't fit, and that the package has to take it.
- **Current behavior.** An expression that exists already recovers: it runs again when its data comes. A new one doesn't. When an expression of a new row or branch throws, the list or the condition drops what it was making. Nothing then runs the list or the condition again, because they don't read the data themselves. So the place stays as it was, also after later writes of the data, until the list or the condition changes. The error is reported.
- **Evidence.** [`probe.txt`](../../checks/runtime-6/probe.txt), the same in the three engines, fresh and hydrated:
  - **`linked field, new row`.** The child's model copies the prop `names`, linked by the `effect` of `repo:RD-3`, and its list reads the prop `items`. A batch writes `names` and then `items`. The server gives two rows, and the page keeps one. With the two writes in the other order, both rows are there.
  - **`new branch`.** `open` shows a branch, and an `effect` of the package sets what the branch reads. The page stays empty for each value of `open`.
- **Why it is a problem.** The values fit at the end of the update, and the page lacks content. Whether it happens depends on the order of the writes and the subscriptions, which an author doesn't see. The `README.md` recommends this link for a field that follows its prop. The first application has lists whose data arrives in pieces.
- **The contract disagrees with itself.** `repo:RD-9` property 3 lets a place wait for the next value of its list or condition after an error. That is right for a real error, and the rows test it. It doesn't tell one from an error that the same update would have resolved.
- **Why the tests pass.** `updates.browser.test.ts` has this case for a row that exists already. The random models have no effect that passes a change on.
- **Required property.** After an update whose last values fit, the page shows them, for a new row or branch as for an old one. Otherwise the contract and the `README.md` name the condition on the author. Which one is the architect's choice.

### Local id `reviewer-2`, tier A, blocking: `value` of a `select` shows another option than the model, and then changes the model

- **Contract.** `repo:RD-19` property 8, and `repo:RD-10` property 1, which names `select` among the elements that work the same way. The JSX types accept `value` on a `select`.
- **Current behavior.** A `select` takes a value only when it has the option. Its own hole comes before its content, so in a fresh render the value is written before the options exist.
- **Evidence.** `probe.txt`, the lines that start with `select`, the same in the three engines. The options come from a list, and the model has `b`:

  | The server writes for `value` | Fresh | Hydrated | Hydrated after the user chose `c` |
  | --- | --- | --- | --- |
  | Nothing | Shows `a`. After the first `pageshow` the model is `a` too | Right | The choice is lost |
  | An attribute | The same | Shows `a`, and the model becomes `a` at once | Right |

  When the options arrive later, the page shows `a` and the model has `b`, fresh and hydrated.

- **Why it is a problem.** The user sees an option that the model doesn't have. Then the package's own `input` and `change` events, which are there to keep what the user did, replace the model's value with the first option. Nothing is reported. `repo:RD-16` property 5 asks for the value after the attributes and properties that it depends on. It doesn't name child nodes, and holes in the order of the HTML can't meet that.
- **What works.** A property hole for `selected` on each option is right in all these cases, in the three engines.
- **On a real page** with static options and nothing from the server, Firefox and WebKit restore the choice while they parse, and `hydrate` replaces it with the model's ([`restore-package.txt`](../../checks/runtime-6/restore-package.txt), `hydrate back`: `one` in place of `two`).
- **Why the tests pass.** No test of the package has a `select`.
- **Required property.** `value` of a `select` meets property 8 and keeps the user's choice, or the contract and the types exclude it and name `selected`. Which one is the architect's choice.

### Local id `reviewer-3`, tier A, not blocking: an error that leaves `hydrate` after a repair leaves another page, and the repair isn't reported

- **Contract.** `repo:RD-9` property 2: an error in `init` or in a view leaves `hydrate`, and the host still shows what it showed before. Property 7: a repaired `Mismatch` is reported.
- **Current behavior.** A repair replaces the component's element at once. When a later component throws another error, the replaced element stays, its effects have ended, and the `Mismatch` is dropped.
- **Evidence.** `probe.txt`, line `repair, then an error in init`: the host changes from `old` to `new`, and no error is reported beside the thrown one.
- **Why it doesn't block.** It needs two defects in one page, and what is shown is what the browser's model gives. The `README.md` promises an unchanged host for `mount` alone.
- **Required property.** The host stays and the mismatch is reported, or property 2 says that a repair before the error remains.

### Local id `reviewer-4`, tier A, not blocking: `hydrate` inside an effect subscribes that effect to what a listener reads

- **Contract.** No property names it. `repo:RD-19` property 3 says that `runtime` subscribes to nothing, and two rows check that `mount` and `hydrate` don't subscribe an effect that calls them.
- **Current behavior.** For a field that the user changed early, `hydrate` sends `input` and `change` before it returns. The listeners run inside the caller's effect, and each signal that they read becomes its dependency.
- **Evidence.** `probe.txt`, line `hydrate in an effect of the application`: a change of a signal that only the listener reads runs the effect again, which hydrates the host a second time.
- **Why it doesn't block.** It needs a `hydrate` inside an effect and input before it. Then it is hard to find, because it depends on what the user did.
- **Required property.** An effect that calls `hydrate` doesn't depend on what the listeners read.

### Local id `reviewer-5`, tier B, on the contract, not blocking: an error in an `effect` isn't always reported

- **Contract.** `repo:RD-9` property 4: an error in an `effect` of the package is always reported, also during the mount.
- **Current behavior.** The error is dropped when the effect runs again, or ends, in the same update.
- **Evidence.** `probe.txt`, the lines `effect fails` and `effect of an instance that the same batch removes`: no error is reported. When `effect` keeps the error at its end, every test still passes ([`further.txt`](../../checks/runtime-6/further.txt), first line). So no row decides which of the two is meant.
- **Why it is a problem.** The behavior looks sensible, because it is what property 7 of `repo:RD-19` does for a view. But "always" is wrong, and the `README.md` says it without an exception too.
- **Required property.** The contract, the `README.md` and a row say the same as the code.

### Local id `reviewer-6`, tier B, on the contract, not blocking: the limit of the depth also counts a `runtime` that writes nothing

- **Contract.** `repo:RD-19` property 22 counts "how deep new components with a `runtime` that writes are inside each other". The `README.md` says "when the `runtime` of each writes".
- **Current behavior.** Each level that has a `runtime` uses three rounds, whether it writes or not.
- **Evidence.** `probe.txt`, the lines with `levels`: with 33 levels whose `runtime` writes nothing, the one write of the component around them is refused. With 32 it arrives.
- **Required property.** Both texts count every new component that has a `runtime`.

### Local id `reviewer-7`, tier B, not blocking: the example of the `README.md` shows a failed load beside the text that came later

- **Current behavior.** In the `Reader` of the `README.md` and of `repo:RD-8`, a failed load sets `failed`, and nothing sets it back. After a new `id` loads well, the page has "The text can't be read" and the text.
- **Evidence.** `probe.txt`, line `the example of the README`.
- **Why it is a problem.** It is the first code that an author reads, and the pattern for the first application.
- **Required property.** The example shows one state at a time.

### Local id `reviewer-8`, tier B, not blocking: the JSX types refuse ten attributes of HTML

- **Contract.** `repo:RD-19` property 19 gives every element of `HTMLElementTagNameMap`, and names no attribute that is left out.
- **Current behavior.** The attributes come from the element's writable properties that are a text, a number or a boolean. One whose property is another type or has another name is missing, unless `FurtherAttributes` lists it.
- **Evidence.** [`types/result.txt`](../../checks/runtime-6/types/result.txt), of 136 attributes: `crossorigin` of `img`, `audio`, `link` and `script`; `popovertarget` of `button` and `input`; `commandfor` of `button`, although `command` is accepted; `sandbox` of `iframe`; `sizes` of `link`; `charset` of `meta`.
- **Why it is a problem.** Correct HTML is a type error. A reader with speech can need `crossorigin` on `audio`, and a menu needs `popovertarget`.
- **Required property.** An attribute that HTML defines for an element is accepted, or the `README.md` says which ones aren't.

### Local id `reviewer-9`, tier B, not blocking: two published texts leave out a condition

- **The JSDoc of `mount`** doesn't say that the props are values that JSON keeps. The plan asks for that in the JSDoc, and the `README.md` has it. Without hydration, an author has no reason to expect it. The type accepts a function, and the package calls it during the render and passes its result on (`probe.txt`, last line).
- **The `README.md` on a mismatch** says that the nearest component around the difference with one root element is rendered again. Property 12 adds: for which the server has an element. When the server's list has a row less, the component around the list is rendered again, and not a row (`probe.txt`, the lines with `server has`).
- **Required property.** Each text has the condition.

### Local id `reviewer-10`, tier C, not blocking: five changes of the source and one type rule have no row

- **Evidence.** `further.txt`, in Chromium. These changes survive all tests:
  - an effect that ends keeps its error (`reviewer-5`);
  - the `runtime`s start in the same round as the writes of the fields, before a setter's change of the model has reached the page;
  - the order of the rows of a list that has gone stays in its ref;
  - the end of a mount isn't a batch and subscribes the effect that calls it;
  - a new waiting thing doesn't start the count of quiet rounds again. I found no case that shows it.
- **Property 17** has no line in the type tests, although the plan lists it. I checked it by hand: an `init` with a parameter and no annotation makes the annotation in `view` an error. An `init` without any parameter doesn't, so the property is slightly too wide.

## What holds

- **Early and restored input (`repo:RD-10`).** `restore.mjs` gives the saved reading again. On a real page with the package itself, the model equals the page after a reload and after the way back, in each engine, hydrated and fresh, and every restored value but the one of the `select` stays ([`restore-package.txt`](../../checks/runtime-6/restore-package.txt)). In Chromium the events come after `pageshow`, and in Firefox and WebKit during `hydrate`.
- **Properties 2, 3 and 22 in the three engines.** `repo:RD-19` assumed that Firefox and WebKit agree with Chromium. They do: who sees whose write, the order with an opened component, chains of effects, and the limits at 34 and 26 levels.
- **A list with a row less, a row more, two rows exchanged, no row, or another element.** The page is right each time, and the mismatch is reported.
- **Effects and an `asyncComputed` inside an `effect`** end before its next run and at its end.
- **One translation in a list of 1,000 rows** computes one expression and changes one node (`repo:RD-8` property 6).
- **The plan.** Apart from property 17, each of its rows has a test, and each of its witnesses is in `witnesses.mjs`. The witness that survives there is right as described: the ended mount has nothing left to compare.

## What was run

**The affected files,** which are all of the package's tests. `verify` [run 53089511937](https://github.com/ausginer/opastin/actions/runs/53089511937) is a full run on the reviewed head, and it passed. The 12 browser files passed with 173 of 173 tests in each of Chromium, Firefox and WebKit, and the 2 Node files with 9 of 9. All 182 tests also passed locally in Chromium, in a fresh clone.

**50 mutations repeated in the three engines,** one engine at a time, each with the files of its rows ([`repeat.txt`](../../checks/runtime-6/repeat.txt)). Each engine catches the same 49 with the same number of rows, and misses the same one.

| Property | Mutations |
| --- | --- |
| `RD-19` 1 | A removed row does not end; a scope does not end the ones inside |
| `RD-19` 2 | `runtime` starts when the instance is made; the parent starts first; the order by height; the count does not start again after a `runtime`; an ended instance starts |
| `RD-19` 3 | No batch; `runtime`, `mount` and `hydrate` subscribe |
| `RD-19` 4 to 6 | The effects are not captured; a run has no scope; the returned function runs before the removal, and twice |
| `RD-19` 7 | An error is reported at once; a later `runtime` starts at once; one quiet round; the error of an ended owner is reported |
| `RD-19` 8, 10, 11 | A kept row's item is not updated; a value is written at once; one effect for an element; a removed row gets its value |
| `RD-19` 9 | Only the first node of a group |
| `RD-19` 12 | What threw does not end; the first attempt starts, and does not end; a component without a root element repairs itself; a text taken for an element; everything is rendered again; the end of the host is not compared |
| `RD-19` 13 | The first map stays; the order is not followed; the ref of a condition stays |
| `RD-19` 16 | `<` is not escaped |
| `RD-3` 1, 3 | A copied field follows its prop; a new key keeps the component |
| `RD-9` | A later error goes on; an error in `runtime`, a repair, and a repair of the host are not reported; an error stays after a later success |
| `RD-10` | All six: early, not bubbling, to a dropped element, none at `pageshow`, at each `pageshow`, and the listener that stays, which survives |
| `RD-11` | A signal is wrapped; `undefined` counts as not provided |

**11 mutations read from the implementer's record in Chromium:** the same fragment is made again; the nodes after the last hole are not compared; the order goes before the rows; `document` is read at load; `component` has a value; the two of property 21; an omitted prop is nothing; an error in a view is not reported; a dropped repair is reported; and a fragment subscribes its place. Four of them show in Node, and none rests on something that engines implement differently.

**Nine further mutations** ran in Chromium only, with all tests (`reviewer-10`).

## Recheck

**Verdict: accepted** at `6ccdbd322433f844e587f801974f01d89eb34f06`, against `repo:RD-21`, `repo:RD-22`, `repo:RD-23` and `repo:RD-25`. The findings of the first report are repaired, and what the repairs changed breaks no other property that was read. Evidence: [`checks/runtime-9`](../../checks/runtime-9/README.md).

It was read in two parts on 2027-01-01, because the owner stopped it in between: the first at `f3cc77eaac0361c5cda705858eade98a28275b7f`, the second at `6ccdbd3`. Between the two, the source changes only in comments.

| Finding | Tier | Blocks | State |
| --- | --- | --- | --- |
| `reviewer-1` to `reviewer-10`, and the architect's own |  |  | Closed |
| `reviewer-11` | B | No | Closed by `repo:RD-21` property 23 and the `README.md` |
| `reviewer-12` | A | No | Closed as a condition on the author, by the same |
| `reviewer-13` | B | No | Closed by the JSDoc of `view` |
| `reviewer-14` | B | No | Closed at `de3ac89` by `repo:RD-23` property 1, the `README.md` and the JSDoc of `hydrate` |
| `reviewer-15` | C | No | Closed at `642577f` by `repo:RD-25` property 1 |

### The findings of the first report

| Finding | What was read |
| --- | --- |
| `reviewer-1` | The probes that showed it give the server's page in the three engines, with no error. In about 2,200 comparable states of random views for each way and engine, none differs from the server, and about 270 of them come directly after a state that failed |
| `reviewer-2` | The types refuse `value` of a `select`. With `selected`, 1,200 random states are right in each engine, and the restored choice stays on a real page where the browser restores it |
| `reviewer-3` | The host has the same elements after one repair, one inside another and a second attempt of the host, and nothing is reported. What the user typed in a repaired part is still there |
| `reviewer-4` | The effect runs once |
| `reviewer-5` | The contract, the `README.md`, the JSDoc and the rows say what the code does |
| `reviewer-6` | The `README.md` counts each component that has a `runtime` |
| `reviewer-7` | The example has one field for the state. This was read in the text, and its row passes |
| `reviewer-8` | The test of the attributes is what `attributes.mjs` writes from the standard's index as read today, and the typecheck passes |
| `reviewer-9` | Both texts have their condition |
| `reviewer-10` | The changes that survived now fail a row in each engine, apart from the order of a list that has gone, which the plan accepts. Property 17 has its type test |
| The architect's own, `repo:RD-23` property 1 | One pair of events at the `select`, also with `multiple`, and at the checked button of each of two groups. A button without `checked` is now outside the contract (`reviewer-12`) |

### Local id `reviewer-11`, tier B, not blocking: a `select` without a selected option isn't always told

- **Contract.** `repo:RD-21` property 23: without a selected option the page shows the first one, "and the model is told of that as of a choice of the user". The `README.md` says that the `select` gets an `input` and a `change` event for it.
- **Current behavior.** The events come only in `hydrate` and at the first `pageshow`. A `select` that is mounted after the page has loaded, or that loses its selected option in a later update, gets none.
- **Evidence.** [`probe.txt`](../../checks/runtime-9/probe.txt), the lines `no option is selected`, the same in the three engines: the page shows `a`, the model has `none`, and there is no event.
- **Why it is a problem.** An author who relies on the sentence has a model that differs from the page, and nothing reports it. The view breaks the author's condition, so the behavior itself can be right.
- **Required property.** Both texts say when the events come.
- **Closed at `6ccdbd3`.** `repo:RD-21` property 23 and the `README.md` name the two moments, and that nothing tells the model later. This is what the probe shows.

### Local id `reviewer-12`, tier A, not blocking: a chosen radio button without a `checked` hole is told to nobody

- **Contract.** `repo:RD-23` property 1: among radio buttons, the events go "only to the one that is checked now".
- **Current behavior.** Only elements with an editable property are looked at. When the user chose a button of the group that has no `checked` in the view, the one that lost the choice differs, and it gets no events. The chosen one gets none either.
- **Evidence.** `probe.txt`, line `a radio button without a hole that the user chose`, the same in the three engines: the page shows `none`, the model has `b`, and no `change` comes.
- **Why it doesn't block.** It needs a group in which one button says nothing about `checked`.
- **Required property.** The checked button gets the events, or the `README.md` says that each button of a group needs `checked`.
- **Closed at `6ccdbd3`.** The code stays, and each button of a group has `checked` or none has. The `README.md` and the JSDoc of `view` say so, with what happens otherwise. The example of the `README.md` tells the model of a choice before and after the model's, once, in the three engines ([`texts.txt`](../../checks/runtime-9/texts.txt)).

### Local id `reviewer-13`, tier B, not blocking: the published JSDoc leaves out conditions that the `README.md` has

- **Contract.** `repo:RD-18` property 5: each condition on the caller is written in the published JSDoc. The plan asks for the ones that an author of a view can break.
- **Current behavior.** The list "The caller guarantees that" of `renderToString` has the nesting, the URL and the characters. No JSDoc of `runtime` names `noscript`, an expression inside `script`, `style` or `template`, `shadowrootmode`, or a `value` that the field reads back.
- **Evidence.** A search in `packages/runtime/src`, and the JSDoc of `renderToString`, `mount` and `hydrate`. The same list was incomplete at `35cb6d2`, and the first report missed it.
- **Required property.** The JSDoc has these conditions, or says where the whole list is.
- **Closed at `6ccdbd3`.** The JSDoc of `view` has each condition that the plan lists, in the words of the `README.md`, and `renderToString`, `mount` and `hydrate` point to it.

### Local id `reviewer-14`, tier B, not blocking: a field without `value` or `checked` in the view gets no events

- **Contract.** `repo:RD-23` property 1 speaks of an element whose editable property differs from the model. So it has such a property in the view.
- **Current behavior.** The `README.md` says: "What the user typed or checked before `hydrate` stays. When every `runtime` has run, such a field gets an `input` and a `change` event, so an ordinary listener tells the model." The JSDoc of `hydrate` says the same of "a field". Neither says that the view has to write `value` or `checked`. Without it, the text stays and no event comes, also not at the first `pageshow`.
- **Evidence.** `texts.txt`, line `no value in the view`, the same in the three engines: the page has `typed`, the model is empty, and the listener heard nothing.
- **Why it is a problem.** A field with a `ref` and a listener, and no `value`, is ordinary code. So is a group of radio buttons of which none has `checked`, which `repo:RD-21` property 23 allows. The author relies on the sentence, and early input is lost to the model without an error.
- **Why it doesn't block.** The code does what the contract says. The first report had the same text before it and missed this.
- **Required property.** Both texts say which fields get the events.
- **Closed at `de3ac89`.** `repo:RD-23` property 1 says that an element without such a property in the view isn't compared, keeps what the user did and gets no event. The `README.md` and the JSDoc of `hydrate` say the same, and name the `select` with `selected` on its options and the group of radio buttons without `checked`. The `README.md` also names the first `pageshow`. This is what the code does: only a property hole that the user can change is compared, in `hydrate` and at `pageshow`. `texts.txt` shows it for a text field.

### Local id `reviewer-15`, tier C, on the contract, not blocking: a property hole can't come after the content of its element

- **Contract.** `repo:RD-25` property 1: the compiler puts the hole of a property that the user can change "after every other hole of its element".
- **Current behavior.** The whole content of an element is a hole of it too (`repo:RD-18` property 2). A hole that the server writes as an attribute is in the start tag, so it always comes before the content, as `selected` of an `option` does before its text.
- **Why it is a problem.** The compiler of #7 can't meet the sentence as it is written. The reason of the decision needs only the other attributes and properties.
- **Required property.** The sentence covers the attributes and properties of the element alone.
- **Closed at `642577f`.** The sentence names the element's other attributes and properties, and leaves the content where HTML has it. A compiler can meet that: the holes of a start tag can have any order, and the `value` of a `textarea`, which the server writes as text, comes after all of them.

### The last difference

`6ccdbd3..de3ac89` was read on 2027-01-01. In the package it changes the JSDoc of `hydrate` and one paragraph of the `README.md`, and no code. Everything else is in `.plan/`. So the readings at `6ccdbd3` hold for `de3ac89`, and no probe, mutation or engine was run again. The two full runs of `verify` on `de3ac89`, [53203725138](https://github.com/ausginer/opastin/actions/runs/53203725138) and [53203725413](https://github.com/ausginer/opastin/actions/runs/53203725413), were still running when this was written, so their result isn't part of this reading.

### What was run

- **All 251 tests** passed locally in Chromium, Firefox and WebKit, at `f3cc77e`, in a fresh clone. At `6ccdbd3`, `verify` [run 53200304607](https://github.com/ausginer/opastin/actions/runs/53200304607) is a full run and passed in the three engines. Typecheck, lint and format pass for the package at both.
- **40 mutations repeated in the three engines** ([`repeat.txt`](../../checks/runtime-9/repeat.txt)), the ones that touch what the repairs changed. Each engine catches the same 36 with the same number of rows. Six of them fail one or two rows more than the implementer's record, because `d5bd233` added a test after that reading. The four that survive are right as the record describes them: a listener that only memory shows, an extra try, an extra run of the package's effect, and an order in which each repair puts back an element of its own.
- **The other 40 mutations of [runtime-8](../../checks/runtime-8/README.md#witnesses)** are read from the implementer's record in Chromium. The repairs don't change their mechanisms, and 31 of them were repeated in the three engines for the first report.
- **The earlier probes, both restore probes on a real page, and the limits of one update,** in the three engines. The limits are the ones of the `README.md`.
- **The tests' templates** have the form of `repo:RD-18`, and the parser makes of each HTML string what it says.
- **The size** is the one of the implementer's record.
- **The speed of a first render:** no difference above the noise between `3c74bf7` and `6ccdbd3` ([the numbers](../../checks/runtime-9/README.md#speed)).

### What wasn't read

- **The speed on a quiet machine.** Other work kept it busy during every run. A control with the same code on both sides takes the place of a quiet machine, and a cost of a few percent can't be excluded. The comparison with the prototype wasn't repeated.
- **What the compiler does** for `repo:RD-25` property 1 and `repo:RD-21` properties 18 and 20, the real `mx-*` elements, and Safari itself.
