# The prototype of the interface of `parts`: its answers and readings

2027-01-01, for `repo:RD-26`, with the prototype against `7b2e879`. Chromium 158.0.8127.18, headless on Linux with 12 processors. Each script runs with `node` from the repository's root.

| Script | Question | Result |
| --- | --- | --- |
| `size.mjs` | What does a page weigh, before and now? | `size.txt`, minified and with Brotli |
| `speed.mjs` | How long do the operations of [parts-1](../parts-1/speed.mjs) and [runtime-4](../runtime-4/speed.mjs) take, and the hydration of a list? | `speed.txt` |

## The questions of the plan

1. **`runtime` needs nothing that isn't published.** All its modules import `@opastinjs/parts` by name. A component is a block whose sources run first and give a template. The place gets that template, and the key of the template is the block, so a following component of the same kind gets new elements. A block ends after the write that removed its nodes. Early input comes from the differences of kind `kept`. The repair in the page is the package's. It makes elements again and runs no component a second time. When `hydrate` throws `Mismatch`, `runtime` makes the whole host from the same template. So for `repo:RD-21` property 12, a repair can now be less than a component, and never restarts one. 250 of 251 rows pass. The row that doesn't is "should render only the component again that differs" in `mismatch.browser.test.ts`: it expects a new `li` for another text, and that text is now corrected in the `li` that is there. The rows keep their bodies over an adapter, `tests/support/connect.ts`, and the reader is in the new form.
2. **Effects are attached through `setup`.** A source runs inside its effect, and its first value goes into the literal. `setup` then gives the block its parts, and later runs write to them. A value from between the two waits for the part. A row that stays keeps its template object, and `list` leaves a row with the same object alone, so nothing in it is computed again.
3. **Yes, the package sees by itself that a hole is the whole content,** from the parsed literal, and once for each literal. In `title` and `textarea`, the parser reads the mark as text, and the package finds it there.
4. **The third argument of `hydrate` gets each difference,** when the page is right and the parts are ready. `corrected` and `remade` have the element and a `Mismatch` as the reason, `kept` and `replaced` the element and the property. `runtime` takes the elements of `kept`. It isn't told of a field whose element was dropped with a template that was made again.
5. **The rule for typed text costs about 80 bytes, and its time doesn't show.** See below for both. Each field of a row that differs gets the template's value.
6. **Yes in a list, and in a group with one exception.** A write that starts during another one of the same object waits for it. An ordinary write pays for two flags and a `try`. The cases of `writes.mjs` are in `packages/parts/tests/writes.browser.test.ts` and pass in the three engines. The exception: when a group writes, and code of the page writes to one of its parts whose hole comes later, the group then writes its own, older value over it. To repair it, the group would have to know of every write to a part. A write that waits also isn't in the document yet when the inner call returns.

## Size

The component is the one of [parts-10](../parts-10/README.md): a table with a title and rows of three holes. "Before" writes by hand what the package does now.

- **Every bundle with browser code is larger than before.** A page that creates gets 288 to 552 bytes more, and one that hydrates 793 to 1542.
- **The repair (properties 17 to 19) is 235 to 250 bytes of that.** The rule that a typed text doesn't reach another row is 77 to 81 of them.
- **The rest isn't divided exactly.** It comes from what the package does for its caller now: the group with its parts, `setup` and the end, the order of writes, and the walk over all holes, which a caller did hole by hole. The start and the end of a list that stay are found without a map, which is about 200 bytes.
- **The server's bundle with a view is 2.4 to 2.8 kB larger,** because the class in the hole brings the code of the browser. `renderToString` alone is smaller than before.

## Speed

Other work ran on the machine: the load was 57 to 80. A difference below a third says nothing here, and repeated runs changed the sign of several rows.

- **With layout, no clear difference** in the operations on the table.
- **In the script alone, small updates of a long list cost more.** To swap two of 1,000 rows takes 0.2 to 0.3 ms more, and to change or remove some up to 0.2 ms more. For `parts` alone, a part of it is that the caller makes every row's template again. For `runtime`, whose rows keep their template, it is that both packages look the rows up by key.
- **The end of a text of 5,000 sentences** takes about 3 ms more in the script, because each part is ended.
- **Hydration of 1,000 rows** takes 1 to 2 ms more when the HTML is the same.
- **A list that is shifted by one row** takes 33 ms, twice as long as to make it new, because each row is corrected. The rule for a typed text isn't visible in it.
