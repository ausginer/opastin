# opastin

A signal-based HTML templating and web component implementation.

| Package | What it is |
| --- | --- |
| [`@opastin/html`](packages/html) | Tagged HTML templates whose values can be signals and directives |
| [`@opastin/dom-parts`](packages/dom-parts) | An experiment with the DOM Parts proposal. It exports nothing yet |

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
