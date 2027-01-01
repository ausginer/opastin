# Readings and witnesses of the `parts` package

2027-01-01, for #4, by the [plan](../../parts-plan.md). The witnesses and the sizes are read with the code of `repo:RD-16` at `bec495f`, the hydration with the code of `repo:RD-15` at `47e8da2`, and the speed of the list with the code of `repo:RD-13` at `918a59e`. Playwright 1.65.0, headless on Linux: Chromium 158.0.8127.18, and WebKit 27.2 where it is named. Other work kept the machine's load at about 70 on 12 cores during the readings of the list, and at about 33 during those of hydration.

| File | Question | Result |
| --- | --- | --- |
| `witnesses.mjs` | Does a row fail when the mechanism of its property is changed? | `witnesses.txt`. Each change fails at least one row. The one for property 10 survives in Chromium and fails in WebKit, as the plan says |
| `solid-reorder.mjs` | Does Solid's `reconcileArrays` meet property 12? | No, below |
| `hydration.mjs` | What does the comparison of properties cost? | `hydration.txt`, below |
| `string-equal.mjs` | Is the server's string still the same after the repair of its time? | Yes, below |
| `speed.mjs` | Is the list as fast as the prototype's? | `speed.txt`, below |
| `size.mjs` | What does a consumer's bundle have? | `size.txt`, below |

Each script runs from the repository's root with `node`.

## Reordering

The plan calls Solid's `reconcileArrays` good enough. It moves rows whose order doesn't change: when `[1, 2, 3]` becomes `[4, 2, 5]`, it takes row 2 out of the document and puts it back, and a field in the row loses the focus. Property 12 forbids it. So `list-part.ts` has its own reordering, which keeps the longest sequence of rows in place. No code is derived from Solid's, and the package needs no notice.

## Speed

Both sides run in one page and alternate sample by sample, because the load of the machine changes between pages. The times are the lower quartile of 60 samples.

- **Updates are equal or faster:** change every tenth, swap, remove and clear are within 8 % of the prototype, or faster.
- **Creating rows costs more script time:** about 1 µs more for each row, which is 14 % to 22 % when rows are created in an empty list and 9 % to 10 % when they replace others or are appended. With the layout that follows, the difference is inside the noise, from -13 % to +16 %.
- **A part of it is `document.importNode`,** which property 13 needs. In two more runs, `cloneNode` in its place brought the creation of 1,000 rows from +14 % and +19 % to +7 % and -5 %. For 10,000 rows it made no clear difference. The rest wasn't traced to one cause.

The first version was 20 % to 50 % slower at creating rows and about twice as slow at a swap. It made a text node for each cell, put the rows through a fragment, and searched the order through a second map. That was repaired.

## Hydration

`repo:RD-15` compares a property that the user can't change with the attribute or the text that the server wrote. For 1,000 rows with four such properties each, that takes 0.9 ms to 1.1 ms more script time for attributes, and 1.5 ms more for texts. That is about 0.25 µs for each attribute and 0.4 µs for each text. Rows without such a property show 0.1 ms to 0.3 ms more, where the same code read twice differs by up to 0.2 ms.

## The server's string

`repo:RD-16` asks for a time in proportion to what is read and written. The string now keeps the template's HTML since the last place apart, and searches only that for the start tag. The [probe of the feature proof](../parts-3/string-time.mjs) gives 4 ms to 10 ms for 16,000 rows with a line feed after each hole or at the start of each value, and 4 ms to 8 ms without one. It was 6 s. The string is the same as the one from the code at `1a91008` for 200,000 random templates, of which 36,368 have a doubled line feed (`string-equal.txt`).

## Size

Minified, and with Brotli, in bytes, bundled by Rolldown from the source. `just size` in the package weighs four of the rows with Size Limit, whose numbers are a little lower.

| What a bundle uses | Minified | Brotli |
| --- | --- | --- |
| Everything | 9551 | 3275 |
| Attach and render fresh | 8575 | 2864 |
| Only attach | 7469 | 2565 |
| Only render fresh | 6400 | 2281 |
| Render fresh without lists | 4553 | 1654 |
| Only the string | 1095 | 543 |

Hydration beside fresh rendering costs 583 bytes with Brotli. The prototype's was about 0.9 KB. The changes of `repo:RD-15` added 89 bytes to everything, and those of `repo:RD-16` another 57. A bundle that only renders fresh has the comparison too, because `PropertyPart` has both halves.
