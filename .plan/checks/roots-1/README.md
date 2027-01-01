# Probes for `repo:RD-13` and `repo:RD-14`

2027-01-01. Does a component, or a row of a list, need one root element? Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux.

| File | Question | Result |
| --- | --- | --- |
| `wrapper.mjs` | Is an element around a view neutral? | `wrapper.txt`, the same in the three engines. With `display: contents`, the content still leaves its named slots, and the parser puts the element outside the table. The terms are no longer children of the `dl`, which HTML allows for a `div`. A `select` keeps its options |
| `list-part.diff`, `rows-with-any-roots.browser.test.ts` | Can a row have any number of roots, and what does it cost? | `rows.txt`. Chromium only |
| `repair.mjs` | Where does the repair of a mismatch happen when a component has no root element of its own? | `repair.txt`. `repaired` names the component that was rendered again, and `kept` the server's elements that stayed. Chromium only, with `parts` at `3de0038` |

The patch is against the uncommitted `list-part.ts` of #4 on 2027-01-01, and the test goes beside that package's other tests. `repair.mjs` runs from a checkout with `node_modules`. Its code for `runtime` is the least that the question needs, and no model for it.
