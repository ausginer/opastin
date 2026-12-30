set shell := ["bash", "-euo", "pipefail", "-c"]

[private]
_eslint := "eslint --flag unstable_native_nodejs_ts_config -c eslint.config.ts --ignore-pattern 'packages/**'"

# List available recipes
default:
    @just --list

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------

# Build all packages
build:
    nx run-many -t build --skipNxCache

# Delete build artefacts for all packages
clean-build:
    nx run-many -t clean:build --skipNxCache

# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

# Run every test in the repository, in one Vitest process, for the engines in
# `OP_TEST_ENGINES` (Chromium by default).
#
# One process rather than a package fan-out, which would pay a browser per
# package. The root configuration contributes every project the per-package
# configurations do, and `repo`, which runs the repository's own `.scripts`
# tests. Per-package runs stay available: `cd packages/<name> && just test`.
#
# The packages that the tests import by name resolve to their builds, as a
# consumer's do, so they are built first.
test *ARGS: build
    vitest run {{ ARGS }}

# ---------------------------------------------------------------------------
# Bundle size
# ---------------------------------------------------------------------------

# Weigh every measured package, and check its budget where it has one
size:
    nx run-many -t size --parallel=1 --skipNxCache

# ---------------------------------------------------------------------------
# Type checking
# ---------------------------------------------------------------------------

# Type-check the packages, then the root program: the repository's own scripts
# and its root configuration files
typecheck:
    nx run-many -t typecheck --skipNxCache
    tsrs -p tsconfig.json --noEmit

# ---------------------------------------------------------------------------
# Formatting
# ---------------------------------------------------------------------------

# Format every package, then the repository-level files no package owns.
# One authority over the whole tree: `oxfmt` writes every file type it
# supports, Markdown included, so every file has exactly one formatter.
fmt:
    nx run-many -t fmt --skipNxCache
    oxfmt . '!packages/**'

# Check formatting everywhere without writing: the same single authority
fmt-check:
    nx run-many -t fmt:check --skipNxCache
    oxfmt --check . '!packages/**'

# ---------------------------------------------------------------------------
# Linting
# ---------------------------------------------------------------------------

# Check that the workspace manifests keep their dependencies at exact versions,
# then lint every package, then the repository-level files no package owns
lint:
    node .scripts/checks/exact-versions.ts
    nx run-many -t lint --skipNxCache
    oxlint --ignore-pattern 'packages/**' .
    {{ _eslint }} .

# Lint and auto-fix everywhere
lint-fix:
    nx run-many -t lint:fix --skipNxCache
    oxlint --fix --ignore-pattern 'packages/**' .
    {{ _eslint }} --fix .

# ---------------------------------------------------------------------------
# Misc
# ---------------------------------------------------------------------------

# Regenerate `.oxlintrc.migrated.json` from `eslint.base.config.ts`.
# `.oxlintrc.json` is written by hand and extends it.
oxlint-migrate:
    node .scripts/dev/oxlint-migrate.ts
    oxfmt .oxlintrc.migrated.json
