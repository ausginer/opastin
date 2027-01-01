# Probe for `repo:RD-7`

2027-01-01. Playwright: Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2, headless on Linux. The elements are the build of [material-x](https://github.com/ausginer/material-x) at `3761ac9fdb7699f92cc182f868a2b774a64ff966`, and the hydration is the prototype's, from `proto/pure-view-1` at `c355c95`.

`mx-elements.mjs` asks what real `mx-*` elements do to the contract of `repo:RD-6`. `mx-elements.txt` is its output, the same in the three engines:

| Line | Reading |
| --- | --- |
| `changes by themselves` | Five of the 20 element types give themselves a `tabindex` or a `popover` when they connect. None changes its children |
| `clone, then write` | After `cloneNode`, a written `value` hides the accessor and the field stays empty. After `importNode`, the field shows it |
| `hydrated value` | The server's value and an empty one agree with the model, and a typed one is reported and kept. A write of an equal value makes the field stop following its `value` attribute |
| `click on mx-checkbox` | The events fire and `checked` stays as it was |
| `empty place in a slot` | An empty text node hides a slot's fallback content, and `mx-list-item` takes it for content. A comment does neither |
| `moved row` | A moved row keeps the field's value and loses the focus. The row that isn't moved keeps the focus |
| `declarative shadow root` | In a page, the parser makes a shadow root of it, and the child nodes don't show it. In a template it stays a `template` element |
