#!/usr/bin/env sh
# Prints one entry of a current-state record.
#
#     .scripts/entry.sh repo:RD-1
#
# A wrapper and nothing else: every argument goes to `records/entry.ts` unchanged.
set -eu
exec node "$(dirname "$0")/records/entry.ts" "$@"
