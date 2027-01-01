# Probe for `repo:RD-25`

2027-01-01. Playwright 1.65.0: Chromium, Firefox and WebKit, headless on Linux.

| File | Question | Result |
| --- | --- | --- |
| `order.mjs` | Does the order of the attributes decide the value of a range? | `order.txt`, the same in the three engines. In HTML it doesn't: `value="150" max="200"` gives 150 in a page and in a template. A script that writes `value` first and `max` after it gets 100 |
