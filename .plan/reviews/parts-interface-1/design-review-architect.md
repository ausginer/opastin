# Design review: an interface of its own for `parts`

**Verdict: the direction holds, and the prototype can start, by `repo:RD-26`.** The package, the class in the hole, the hydration outside the parts and the three functions are right. The design had gaps that would have cost a user of the package without opastin the most, and a better form for the values closes four of them.

**Reviewed:** `repo:RD-24` and `.plan/parts-interface-plan.md` at `ea16018e8ae2fbd3242e3f6ae14a8e1d24932dde`, by an architect who didn't write them.

## Scope

**Covered:** the decision, the plan and the probes of [parts-10](../../checks/parts-10/README.md), against `repo:RD-4`, `repo:RD-6`, `repo:RD-18` and `repo:RD-21`, and against the source of both packages and the code that connects values in their tests. New probes are in [parts-11](../../checks/parts-11/README.md).

**Not covered:** the sizes of parts-10 were read and not repeated. Nothing here was tried with `runtime`, which is the prototype's task.

## Findings

Each is answered in `repo:RD-26`, under the property in brackets. The tier is what it would be if the design were built as it was written.

### Local id `design-1`, tier A: the parts inside a place or a row are out of reach (20)

- **Design.** The package makes the groups inside places and rows, and returns only the parts of the outer one.
- **Why it is a problem.** A user can't add a listener to a button in a row, write one value of one row, or keep an element. Today, his own function makes the row and has all of them. `runtime` needs them too, for its effects and its refs.
- **Required property.** Whoever writes a template reaches its parts, wherever it is made.

### Local id `design-2`, tier A: a value can get into the wrong hole, and the types stop at the first level (4, 7)

- **Design.** The values are an array beside the template.
- **Evidence.** [`types/separate.ts`](../../checks/parts-11/types/separate.ts) passes with a row that lacks a value, with a symbol as a value, and with the class and the text exchanged.
- **Required property.** A value stands where it is shown, and a mistake in a nested template is an error too.

### Local id `design-3`, tier A: the same template doesn't always mean the same content (13)

- **Design.** A place that gets the same template keeps its elements. A row keeps them while its key stays.
- **Why it is a problem.** `runtime` shows a fragment anew for each key, and two instances of one component can follow each other in a place. Both have the same template, and the second would get the elements, the typed text and the listeners of the first. A row whose template changes under its key isn't described.
- **Required property.** The template and the key decide together, in a place as in a row.

### Local id `design-4`, tier A: an object from JSON becomes HTML (8)

- **Evidence.** In [`values.txt`](../../checks/parts-11/values.txt), a text field that holds `{"template":…}` writes an `img` with an `onerror` into the page. `renderToString` of `runtime` gives the values of a view to the same function. `JSON.parse` returns `any`, so the types don't help.
- **Today's code does the same,** in `parts` at `7b2e879`. By `CONTRIBUTING.md` §1.1, a value against its type is the caller's mistake, so this isn't proposed as a finding of its own. The new interface avoids it without a check.
- **Required property.** Nothing but the package's own tag makes a template.

### Local id `design-5`, tier A: a typed text can be sent from another row (17)

- **Design.** When rows are shifted, their values are corrected, and a field keeps what the user typed. The decision names this and leaves its weight to the prototype.
- **Why it is a problem.** The list doesn't have to be wrong for it: one new entry at the top of a page of 20 is enough. A lost text can be typed again. One that was sent under another entry can't be taken back.
- **Required property.** What the user typed never ends in another row.

### Local id `design-6`, tier A: one difference costs the whole host (18, 19)

- **Design.** The user has no cursor, and `hydrate` throws `Mismatch`.
- **Why it is a problem.** Today a caller can catch it in each group, as `runtime` does. Without the cursor, one more element in one row makes the whole host again. The plan also left open how `runtime` goes on with its own repair. Nothing said how the user learns of a correction.
- **Required property.** A difference costs the smallest template around it, and the caller learns of each one in one way.

### Local id `design-7`, tier A: the last write doesn't win in a group, and a list can be closed while it writes (15, 16)

- **Evidence.** [`writes.txt`](../../checks/parts-11/writes.txt): a group shows values of two writes. A list that a `blur` closes ends one row twice and another never. A write after the end throws for a place that was a root.
- **Required property.** The order holds for a group too, and what has ended isn't written to.

### Local id `design-8`, tier A: a part of the user's own works only for values that an attribute takes (12, 15)

- **Evidence.** For a list of class names, the server writes `class="a,b"` ([`values.txt`](../../checks/parts-11/values.txt)). The design also didn't say that such a part ends with its group, so one that listens to something would go on.
- **Required property.** The class says what the server writes, and its part ends with the group.

### Local id `design-9`, tier B: a template that nothing uses stays in the bundle (11)

- **Evidence.** [`unused.txt`](../../checks/parts-11/unused.txt): Rolldown keeps a tagged literal at the top of a module, with the class of its list. Today's templates are objects, and leave.
- **Required property.** An unused template costs nothing.

### Local id `design-10`, tier B: smaller gaps

- A literal could have another class in the same hole on its next run, and the old part would stay (4).
- The hole for the element itself was missing in the record. In the types of parts-10, it needs `undefined` among the values (6).
- The host was an element only. A shadow root works already (10).
- It wasn't said that the nodes of a group go when it ends, nor that the server's nodes stay when `hydrate` throws (15).
- The compiler can't leave the classes out for the server, because a hole without one isn't planned. The reason is corrected.

## Considered, and left as it is

- **The purpose of the package (1) and the class in the hole (5).** I have no argument against either. The kilobyte on the server stays the only price of the second one. The text of 5 says that a hole names a class. The hole for the element itself names none, because nothing is written there.
- **A list as a hole of its own, and hydration outside the parts.** The readings support both.
- **Own classes for content.** They would publish how a place keeps its nodes, and the function of property 20 covers what such a class would mostly be for.
- **A check of the template's form while developing.** A user without a compiler writes the static HTML of `repo:RD-18` property 5 by hand. Most mistakes show at the first hydration as a difference, which `hydrate` now reports. It can come later without a change to the interface.
- **`Symbol.dispose`.** The three engines of the probes have it, with `using`.
- **Markers in the HTML.** They would end the shifted rows, and give up the page that an author would write. `repo:RD-6` has the reasons, and nothing new speaks against them.
