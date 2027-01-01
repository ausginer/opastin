# Review of the prototype: an interface of its own for `parts`

**The prototype answers its question, and the owner can evaluate it.** Both flows work in Chromium, Firefox and WebKit and show every case of the plan. `runtime` runs on what `parts` publishes. **One promise of `repo:RD-26` needs a decision first:** outside a list, a text that the user typed can end up under another record, and `runtime` then tells the model of it. Today's code doesn't do that (`reviewer-1`).

This isn't a feature proof and accepts nothing for production.

**Reviewed:** `20517eb926a76c70425dfb5152be9f92f9f64891` against `1e56f9251f9c34cc83599d2724f5abb9c09edd00`, for #17. **Against:** [`repo:RD-26`](../../decisions/RD-26.md), with what stays from `repo:RD-24` and `repo:RD-18`, and the [plan](../../parts-interface-plan.md). **Evidence of this review:** [`checks/parts-13`](../../checks/parts-13/README.md).

| Finding | Tier | When | In short |
| --- | --- | --- | --- |
| `reviewer-1` | A | Before adoption | Outside a list, a typed text can move to another record |
| `reviewer-2` | A | Before adoption | "The last write wins" holds for one object, and not between a group or a list and a part inside it |
| `reviewer-3` | A | Contract | A list and a place skip a template object that they have already, also after a direct write to its part |
| `reviewer-4` | A | Contract | When one cleanup throws, the other rows never end |
| `reviewer-5` | B | Before adoption | The sizes: two rows compare with a bundle that lacks code, and the largest cause isn't named as such |
| `reviewer-6` | B | Before adoption | The speed: the first render of a long text takes 40 to 57 % more script time, and the report doesn't say it |
| `reviewer-7` | B | Contract | `onDifference` runs before the caller has the group |
| `reviewer-8` | B | Contract | An own class can't convert the value of a field that the user changes |
| `reviewer-9` | B | Contract | A group and a part have members at run time that the types don't show |

"Before adoption" means that the answer can change what the owner decides. "Contract" means that the architect can settle it in the contract that follows.

## Scope

**Covered:** the source of both packages; the examples, the `README.md` of `parts` and the published JSDoc; the tests of both packages in the three engines; both flows, step by step, in the three engines; each property of `repo:RD-26`; the six answers; the sizes, repeated and divided; the speed, read twice more.

**Not covered:** a complete set of rows and witnesses, which a prototype doesn't owe. So no mutation was repeated, and the only one that was run shows that the fuzz works. Also not covered: Safari itself, real `mx-*` elements, and the two documents that are known to describe the old interface.

**Runs:**

- `parts`: 623 of 623 tests pass in each engine. `runtime`: 250 of 251 in each, and the one that fails is the known one.
- **The known failure is a change of the contract and not a defect.** In a scratch copy, the row passes when it expects the same `li`, and expects that this `li` gets its property. Its other expectations hold as they are.
- Typecheck and lint pass in both packages.

## What the prototype shows, property by property

| Property | Result |
| --- | --- |
| 1, 4 to 11, 14, 18, 20 | Hold |
| 2 | Holds. Every import of `parts` in `runtime` is by the package's name |
| 3 | Holds by its words, and not by its reason: `reviewer-9` |
| 12 | Holds for an attribute and for a property that the user can't change. For a field: `reviewer-8` |
| 13 | Holds, except for a template object that is the same: `reviewer-3` |
| 15 | Holds while no cleanup throws: `reviewer-4` |
| 16 | Holds for two writes of one object: `reviewer-2` |
| 17 | Holds for rows. The reason why that is enough is wrong: `reviewer-1` |
| 19 | Holds. A typed text that goes with a dropped element is covered only by `remade`, as the implementer says |

**What supports it beside the rows:** in each engine, 12,000 updates of random views and 3,000 hydrations of other HTML give what fresh nodes give, also after the next write. No typed text got to another row, no element changed before a `Mismatch`, and each text that was kept was told. For property 11, a function with a list that nothing calls adds 0 bytes to a bundle of 1,820.

**For someone without opastin,** the first flow is a fair example: the view is 118 lines of plain functions. Mistakes that the types find: a missing value, a value that isn't in a hole, a wrong part, a `Document` as host. One that they don't find is `group.write` with another literal that has the same kinds of holes. Its values then go into the old elements. The JSDoc names this condition.

## The two flows

Each case of the plan is there, and gives the same in the three engines ([`flows.txt`](../../checks/parts-13/flows.txt)), with no error in the console:

- the text that was typed before the script stays, is told as `kept`, and is what **Add** adds;
- rows come, go and reverse with their elements, and the buttons work after that;
- **One more** writes one number and the class;
- **Bought** and **Not yet** exchange the literal of a row under its key;
- the status changes between nothing, text and a template with a button;
- with `/?different`, the page is told of the class that was corrected and the row that was made again. Only that row has new elements;
- the reader keeps every element, its heading follows the early text, and each of its seven buttons does what it says.

The flow doesn't show a list that is shifted, and the plan doesn't ask for it there.

## The six answers

1. **Right.** When a row was made again, and also when the whole host was, each `init`, source and `runtime` ran once. That a repair can be less than a component is right too, and `reviewer-1` is what follows from it.
2. **Right.** When two rows changed places, no source ran.
3. **Right,** also with static text around the hole, with two holes in one `textarea`, and in the `title` of an `svg`.
4. **Right.**
5. **The price is right:** 72 to 81 bytes, and no time that shows. The rule protects less than the decision expects (`reviewer-1`).
6. **Right for two writes of one list or one group. The exception is now run, and it is wider than the answer says** (`reviewer-2`).

## Findings

### Local id `reviewer-1`, tier A: outside a list, a typed text can move to another record

- **Decision.** `repo:RD-26` property 17 protects the fields of a row. Its reason says: "Outside a list, no field can shift." That is wrong in two cases.
- **Current behavior,** the same in the three engines ([`probe.txt`](../../checks/parts-13/probe.txt), `17a` to `17c`):
  - **A place with another record.** The server wrote the form for Ann, with key 1, and the user typed "for Ann". The browser has the form for Bob, with key 2. The name is corrected to Bob, and "for Ann" stays in his form, as `kept`. The same two forms as rows of a list give `replaced`, and the text is gone.
  - **Conditions beside each other.** The server showed the fields Coupon and Phone, and the browser shows Phone and Note. The labels are corrected, and the coupon then stands in Phone and the phone number in Note.
- **`runtime` is less safe than today** ([`runtime-typed-text.txt`](../../checks/parts-13/runtime-typed-text.txt)). A component showed Ann on the server and shows Bob in the browser. At `7b2e879`, it was made again and the text was lost. Now, the text stays, `input` and `change` are sent, and the listener gets `note for Bob: call Ann`.
- **Why it is a problem.** It is the harm that property 17 exists to prevent: "a comment that was typed under one entry would be sent under another. A lost text is better than that". A place has a key for another record in the same form (13), but the server's HTML has no key, and `hydrate` can't tell by itself that the two differ.
- **How often.** It needs a page whose data changed between the server and the browser, in a place where the same literal shows it. In a list, the decision calls that an ordinary case.
- **Required property.** A text that was typed for one record doesn't get to another one, wherever the template is, or the decision says where that isn't promised. How far a difference has to reach is the architect's call, because a wider reach also loses texts that are where they belong.

### Local id `reviewer-2`, tier A: the last write doesn't win between a group and a part inside it

- **Decision.** Property 16: "The last write wins, for a part and for a group."
- **Current behavior,** the same in the three engines (`16a` to `16c`). While the outer object writes, a custom element writes to an inner part that comes later. The outer one then writes its older value over it:
  - a group over the text of one of its parts, which is the implementer's exception;
  - **a list over a part of its next row.** The answer to question 6 says "Yes in a list";
  - a group over the whole list that is one of its parts.
- **Why it is a problem.** The value that the page wrote last is lost without an error. A direct write to one part of a row is a pattern of the flow itself (20). The `README.md` says "the last one wins" for "the same group or part", and a reader doesn't see from it that this case is excluded.
- **How often.** It needs code that runs during the write, such as `attributeChangedCallback`. By `repo:RD-24`, `runtime` isn't affected through its effects, because the engine holds their writes back.
- **Required property.** Either the later write wins here too, or the property and the `README.md` say that an outer write goes over an inner one. The implementer's reason against the first is plausible: a group would have to know of each write to a part.

### Local id `reviewer-3`, tier A: a template object that is the same isn't written

- **Decision.** Property 13: a place or a row with the same template and key "keeps its elements, and writes the new values".
- **Current behavior.** A row shows 3, and its part gets 9 directly. Then the list gets the same row object, whose value is 3. The page keeps 9. A place does the same, and `group.write` with the same object writes 3. After a setter that threw once, a place skips the same object too: it keeps the old text, and the second write reports no error.
- **Why it is a problem.** The same call has two meanings. The JSDoc of `list` recommends keeping the objects of rows that didn't change, and the flow shows direct writes. Whoever does both can get a page that differs from the last thing he wrote. Neither `content` nor the `README.md` names it.
- **`runtime` needs this for a list:** its rows keep their template so that nothing is computed again (question 2).
- **Required property.** One rule for the three, or a difference that is stated where a user reads it.

### Local id `reviewer-4`, tier A: a cleanup that throws leaves the other rows alive

- **Decision.** Property 15: "it ends the groups inside it, and each part that has the method, each once."
- **Current behavior.** A list has three rows, each with a cleanup from `setup`. The first one throws when the group ends. The cleanups of the other two don't run. By the source, no later call can run them, because the group counts as ended.
- **Why it is a problem.** Timers, listeners on `window` and observers of every later row stay. By the source, `runtime` isn't affected: its scopes report each error and go on.
- **Required property.** An error in one cleanup doesn't keep the others from running, or the contract says that a cleanup must not throw.

### Local id `reviewer-5`, tier B: what the sizes say, and why the bundles grew

The numbers of `size.txt` repeat to the byte. Four things about them matter.

- **The two rows that only hydrate compare with an incomplete bundle.** In `size.mjs`, the page of "before" calls `new FreshNodes` and doesn't import it, so the bundle lacks the code for new rows. With the import:

  | Bundle                   | Before | Now  | Reported | Right     |
  | ------------------------ | ------ | ---- | -------- | --------- |
  | Hydrates, with a list    | 3116   | 4363 | +1538    | **+1247** |
  | Hydrates, without a list | 2504   | 3510 | +1315    | **+1006** |

- **"A page that creates gets 288 to 552 bytes more" is for `parts` alone.** With `runtime`, `mount` gets 602 to 1,006.
- **The causes are named, and the largest isn't named as the largest.** In bytes with Brotli, with a list, each thing taken out by itself ([`divide.txt`](../../checks/parts-13/divide.txt)):

  | What | Creates | Hydrates |
  | --- | --- | --- |
  | Code of the page that ends something during a write (15, 16) | 139 | 135 |
  | The start and the end of a list that stay, which is for speed | 179 | 177 |
  | The order of writes (16) | 59 | 57 |
  | `setup` (20) | 45 | 55 |
  | The repair (17 to 19) | – | 240 |
  | What is left when all of these are out | 138 | **592** |
  | The whole difference | 552 | 1247 |

  So the implementer's list is right. For a page that hydrates, what is left is the most, and most of it is in the walk: the module `hydrate` has 4,364 bytes minified, with the repair, and the cursor and the nodes that it replaces had 2,266.

- **The comparison with the decision's own table is missing.** In `repo:RD-24`, a page that creates and hydrates with a list is 3,302 bytes, "about 3 % larger than with the present parts". The prototype has 4,395, which is 40 % larger than `7b2e879`, and 4,159 without the repair, which is 32 %.
- **What offsets it.** The page's own code for this component is about 200 bytes smaller. A page saves that for each template, and pays for the package once.

### Local id `reviewer-6`, tier B: the first render of a long text is slower, and the report doesn't say it

- **Report.** It names small updates of a long list, the end of a long text and hydration, and says that a difference below a third says nothing.
- **Reading.** To show a text of 5,000 sentences with `runtime` takes more script time in each of three runs: 57 % in the implementer's own `speed.txt`, and 47 % and 40 % in [`speed.txt`](../../checks/parts-13/speed.txt). That is 12 to 22 ms, and above the report's own limit. With layout, it is 11 to 15 %, or 31 to 41 ms. To create or replace 1,000 rows also takes more script time in each run, by 7 to 30 %, in both packages.
- **Why it matters.** `repo:RD-26` says that to create rows takes "the same time within the reading's noise". The plan names the limit of that reading: one small template.
- **What repeats and is right:** the swap of two rows, 0.2 to 0.3 ms more; hydration of the same HTML, about 1 ms more for 1,000 rows; a shifted list, about twice the time of a new one. The 19 ms more for the end of a long text with layout didn't repeat.
- **Limit.** The machine had other work in every run. A decision about speed needs a quiet one.

### Local id `reviewer-7`, tier B: `onDifference` runs before the caller has the group

- **Contract.** The JSDoc says that the function gets each difference "when the page is right and the parts are ready".
- **Current behavior.** The function runs inside `hydrate`, so the caller has no group yet. `const group = hydrate(host, page, () => { group.write(…); })` throws a `ReferenceError`. `hydrate` takes that as its own failure and ends everything, and the page has no parts.
- **Why it is a problem.** To answer a difference with a write is a natural use, for example when a text was kept. The flow avoids it, because its function only changes the state.
- **Required property.** The caller can write from there, or the JSDoc and the `README.md` say that he can't yet.

### Local id `reviewer-8`, tier B: an own class can't convert the value of a field

- **Decision.** Property 12: "A user can write a class for an attribute or a property, and the string and the hydration work with it."
- **Current behavior.** A class writes a number into `value` of an `input`, and has `toAttribute`. TypeScript accepts it, and the server writes `value="3"`. At hydration, nothing was typed, and `hydrate` still tells `kept`, because it compares the property's `"3"` with the number 3 itself.
- **Contract.** The JSDoc of `editable` says that such a property needs a value that it reads back. The JSDoc for an own class says how the class compares, and doesn't say that this condition still holds.
- **Required property.** A field that nobody changed isn't told as changed, or the condition stands at the class too.

### Local id `reviewer-9`, tier B: members that the types don't show

- **Decision.** Property 3, with the reason in `repo:RD-24`: a tag "takes a member out of the types and leaves it on the object".
- **Current behavior.** The classes aren't exported, so the words of the property hold. But the group that a user gets has 11 members that `Group` doesn't show, such as `create`, `adopt`, `finish` and `isEnded`, and the part of a place has 4. `setup` gets the same object.
- **Why it is a problem.** Whoever looks at a group in a console, or writes JavaScript, finds `finish()`, which ends the parts and leaves the nodes.
- **Required property.** What a user holds has what the types show, or the property says that it means exported classes only.

## Smaller observations

No finding is proposed for these:

- After `[Symbol.dispose]()`, `insert` puts the nodes back into the page.
- An own class writes after its group has ended, unless it guards itself. Property 16 says that such a write does nothing, and the JSDoc of `Part` doesn't ask for the guard.
- A class whose constructor takes an `HTMLInputElement` is a type error, so the author takes an `Element` and casts.
- A row that is missing costs the template around the list. When a `main` has a heading and a list in one literal, all of it is made again. A list in a template of its own, as in the flow, loses less. This follows from property 18, and the `README.md` doesn't mention it.
- `setup` keeps the values of the first template. A listener that needs the present item has to look it up by its key, as the flow does.

## What the owner should know before he decides

- **The interface does what it was made for.** The flow reads as plain code, `runtime` needs nothing hidden, and its tests lose one row, for a reason that the decision intends.
- **`reviewer-1` is a choice about what the user typed,** and the point where the new design is less safe than the present code. The findings don't show that it needs another form of the interface.
- **The price is higher than the one in `repo:RD-24`:** a page that hydrates gets 1 to 1.25 kB more with `parts` alone and 0.8 to 1.5 kB with `runtime`, and not "about 3 %". In the divided page with a list, about a fifth is the repair.
- **The other findings can go into the contract.** None of them asks for another form of the templates, the three functions or the groups.
