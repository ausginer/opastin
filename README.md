# opastin

A signal-based component framework that renders on the server and hydrates in the browser.

| Package | What it is |
| --- | --- |
| [`@opastinjs/parts`](packages/parts) | The template format, a template's HTML on the server, and the parts that attach to it and write into the DOM |
| [`@opastinjs/runtime`](packages/runtime) | Components on signals: the server's HTML, hydration and updates. It needs a compiler that doesn't exist yet |

Nothing here is released.

## Development

Development runs in the devcontainer, `.devcontainer/`.

```sh
aube install
just build
just test
just lint
```

[`CONTRIBUTING.md`](CONTRIBUTING.md) says how code is written, and [`AGENTS.md`](AGENTS.md) how agents work here.
