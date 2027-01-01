# Probes for `repo:RD-8` to `repo:RD-12`, and for `repo:RD-14` in its place

2027-01-01. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `@preact/signals-core` 1.15.0. `parts` is the unfinished code of #4 at `3de0038`.

| File | Question | Result |
| --- | --- | --- |
| `effects.mjs` | In which order do the engine's effects run, who gets their errors, and what ends with an owner? | `effects.txt`: `plain` is the engine alone, and `waits` holds an error back until the notified effects have run |
| `types/` | What does TypeScript infer when a model field can be a signal, and how do custom elements, refs and an asynchronous `runtime` fare? | `types/result.txt` |
| `restore.mjs` | When does the browser put a form's values back, and which events come with it? | `restore.txt`: a line shows only the moments when a value changed, and no event came in any |
| `parts-needs.mjs` | Does `parts` have what `runtime` needs from it? | `parts-needs.txt`: yes. The write to a dropped element is one that `runtime` avoids |
| `reader.mjs` | What does a long text cost, and what does each way to mark the current sentence? | `reader.txt`. Chromium only, a few repetitions, and other work ran on the machine |

`reader.mjs` takes the path to the engine's module in `SIGNALS`. `effects.mjs` needs the engine where Node finds it. In `parts-needs.mjs` and `reader.mjs`, the code that stands for `runtime` is the least that the question needs, and no model for it.
