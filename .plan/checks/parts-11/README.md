# Probes for the review of the interface of `parts`

2027-01-01, for `repo:RD-26` and its [review](../../reviews/parts-interface-1/design-review-architect.md), with `parts` at `7b2e879`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. Rolldown 1.3.2. Other work ran on the machine, so the times only show large differences.

Each script runs with `node` from the repository's root. The code in `forms/` is evidence for a choice and not a draft: it has one small template and no types, and reuses the changed copies of [parts-10](../parts-10/README.md).

| Script | Question | Result |
| --- | --- | --- |
| `values.ts` | What does a value that the types don't allow become on the server? | `values.txt`. An object from JSON becomes HTML, with its scripts. A list of class names becomes `a,b` |
| `unused.mjs` | Does a bundle keep a template that nothing uses? | `unused.txt`. It keeps a tagged literal at the top of a module, with its class and with each annotation that was tried. It drops an object, a call, and a function that returns the literal |
| `forms.mjs` | What does a literal cost whose holes have their values, against a constant template with an array of values? | `forms.txt`, below |
| `writes.mjs` | What happens when a write starts inside another one, for a group and for a list that is closed? Does a shadow root hydrate? | `writes.txt`, below |
| `tsrs -p .plan/checks/parts-11/types` | Which mistakes does TypeScript find in each form? | It passes. `separate.ts` has three mistakes, and none is an error. In `together.ts`, each `@ts-expect-error` is an error that a user would see |

## The two forms

- **Size with Brotli:** 2584 and 2608 bytes for a bundle that creates, and 3440 and 3464 for one that hydrates too. The second number is the literal with its values.
- **Time for 1,000 rows:** the same within the noise to create and to change them. When nothing changes, the literal with its values takes 0.1 to 0.3 ms more.
- **Both** keep the elements at hydration and end an update in the same text as a fresh render.
- **Not read:** the size and the time of the server's string in the second form.

## Writes inside writes

A group's write is played with today's parts, one value after another.

- **A group:** an element that writes the group when its attribute changes leaves `3` from the later write beside `two` from the earlier one. This is the same in the three engines.
- **A list that is closed while it writes,** in Chromium, where the removal of a row fires `blur`: one row is ended twice, and a new one never.
- **A list that is closed when its new row connects,** in the three engines: two rows are made, and none is ended.
- **A write after the end** to a place that was a root throws a `TypeError`.
- **A shadow root** works as the host of `ServerCursor`. Only the type refuses it.
