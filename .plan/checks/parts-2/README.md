# Probe for `repo:RD-15`

2027-01-01. Playwright 1.65.0: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. `parts` is the code of #4 at `36f804f`.

`questions.mjs` asks what the code does in the cases that `repo:RD-13` left open. `questions.txt` is its output:

| Line | Reading |
| --- | --- |
| `a property of the server` | A fresh field has no `value` attribute, and the reset of a form empties it. A hydrated one goes back to the server's value |
| `muted` | In Chromium and Firefox, the attribute does nothing once the element exists |
| `an old value` | The model has 5 and the server wrote 3. The element keeps 3, also after a write of 5 |
| `details that the user opened` | The element writes the user's change into its attribute |
| `a row that throws` | The row that stays has its new text. The new row before the failed one isn't told |
| `a hole in a template` | It fails with a `TypeError` |
| `static …` | A static `noscript` is a `Mismatch` in Chromium and WebKit. A static `template` hydrates |
