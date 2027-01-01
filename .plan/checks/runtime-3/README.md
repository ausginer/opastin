# Probes for the plan of `runtime` after `repo:RD-16`

2027-01-01. `@preact/signals-core` 1.15.0, in Node 26.13.1, with `parts` at `1a91008`.

| File | Question | Result |
| --- | --- | --- |
| `waiting-value.mjs` | A batch changes the limits of a range and its value. When is the value written? | `waiting-value.txt` |
| `types/` | Do the JSX types report the names that an attribute hole can't have? | Yes. TypeScript 6.0.3, 7.0.2 and the native 7.1.0-beta accept `names.tsx` with exit 0, so each line marked `@ts-expect-error` is an error. `xml:lang` and `xlink:href` are errors without being named, and so is every element of SVG, because `repo:RD-14` property 19 takes those of `HTMLElementTagNameMap` |

`waiting-value.mjs` uses the parts with a stand-in for the element, which limits its value as a range does. A real range in three engines gives the same for the batch ([parts-4](../parts-4/README.md)). `SIGNALS` is the path to the engine's module.

| Way | Reading |
| --- | --- |
| An effect per hole, written at once | A batch that writes `max` and then the value ends at 100 in place of 150. A row that the same batch removes still gets its value |
| An effect per element, the value last | The order is right, but what the user chose is lost when another attribute of the element changes |
| An effect per hole, the value waits | Each case is right, except a first render in which the value's hole comes before the limit's. There, nothing else has been notified that the value could wait for. So the order of the holes (`repo:RD-16` property 5) is needed too |

The wait takes 0.4 µs more for each value, 5.7 ms in place of 3.6 ms for 5,000 in one batch. It is one run, on a machine that may have had other work.
