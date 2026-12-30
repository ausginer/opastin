#!/usr/bin/env bash
set -euo pipefail

if [ -z "$WORKSPACE_DIR" ]; then
  echo "workspace folder was not set"
  exit 0
fi

# Installs Playwright's Chromium, Firefox and WebKit builds, which the locked
# `playwright` package pins. Chromium is the one engine local runs use by
# default. Firefox and WebKit run locally only when `OP_TEST_ENGINES` names
# them, as a feature proof does. WebKit launches where the development image carries its system
# libraries.
# `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` keeps `aube install` from downloading
# browsers, so this is where the three come from. Installing is a no-op when a
# build is already in Playwright's cache.

PLAYWRIGHT="$WORKSPACE_DIR/node_modules/.bin/playwright"

if [ ! -x "$PLAYWRIGHT" ]; then
  echo "playwright is not installed yet: run aube install, then aube exec playwright install chromium firefox webkit"
  exit 0
fi

"$PLAYWRIGHT" install chromium firefox webkit
