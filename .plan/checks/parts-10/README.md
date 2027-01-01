# Probes for the interface of `parts`

2027-01-01, for `repo:RD-24`, with `parts` at `7b2e879`. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. Other work ran on the machine, so the times only show large differences.

Each script runs with `node` from the repository's root. The code in `designs/` is evidence for a choice and not a draft: it has one small template, no types, and the parts are copies that were changed by a script.

| Script | Question | Result |
| --- | --- | --- |
| `probe.mjs defects` | What happens when a write starts during another one, or before `finish()`? | `defects.txt`, below |
| `probe.mjs dom-parts` | What do browsers have of the DOM Parts proposal? | `dom-parts.txt`. Nothing, in Chromium with its former flags either. Chromium reads `<?marker?>`, `<?start?>` and `<?end?>` as nodes of their own, and the others read them as comments |
| `designs/where-hydration-is.mjs` | What does it cost when the code of hydration isn't in the parts? | `where-hydration-is.txt`, below |
| `designs/what-a-hole-has.mjs` | What does a hole have to carry, so that a bundle has only what it uses? | `what-a-hole-has.txt`. The table in `repo:RD-24` |
| `tsrs -p .plan/checks/parts-10/types` | Does TypeScript infer the parts and the values from the literal? | Yes. It passes, and each `@ts-expect-error` in it is an error that a user would see |

## Writes inside writes

- **A list is wrong after a write that starts inside another one.** When a new row's `connectedCallback` writes three rows, the page has `1, 2, 3, 2`, and the next write doesn't repair it. This is the same in the three engines.
- **In Chromium, `blur` comes from the removal of a row.** A listener that writes to the list makes the outer write throw `NotFoundError`. Firefox and WebKit fire no such event.
- **`ContentPart` is right in the same case.**
- **`finish()` overwrites a newer value** of a property with `server: 'nothing'`, in the three engines.

Two more lines of `defects.txt` show what an interface for anyone should not have. The element's own content gets a comment when it is hydrated or emptied, and not when it is fresh. An attribute's name that is given a second time, and wrong, writes another attribute.

## Where the code of hydration is

In bytes with Brotli, for one component that is created and hydrated by the same code:

| Bundle | Classes today | Functions, and the component names both halves | Functions, and `hydrate` brings its half | Classes, and `hydrate` brings its half |
| --- | --- | --- | --- | --- |
| Creates, with a list | 2625 | 2685 | 2409 | 2426 |
| Creates, without a list | 1973 | 2011 | 1774 | 1797 |
| Both, with a list | 3218 | 3286 | 3339 | 3304 |
| Both, without a list | 2597 | 2621 | 2779 | 3273 |

- **Separate functions alone save nothing.** The component's code is the same for both, so it names `hydrate` also where nothing hydrates.
- **The last number is what the class in the hole repairs.** There, `hydrate` chooses the class by the kind of the hole, and so names every class.

The sizes of the two scripts don't compare with each other, because their components connect the parts in different ways. Each design keeps the elements at hydration and ends an update in the same DOM as a fresh render. No design was clearly faster.
