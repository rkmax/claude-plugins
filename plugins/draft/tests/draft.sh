#!/usr/bin/env bash
# The draft mod's tests (tests/*.test.ts), run by Claude Code's own test kit.
#
#   bash plugins/draft/tests/draft.sh
set -euo pipefail

DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
out=$(claude plugin test "$DIR" 2>&1) || { printf '%s\n' "$out" | sed 's/^(fail)/FAIL/'; exit 1; }
printf '%s\n' "$out" | grep '^(pass)' | sed 's/^(pass)/PASS /'
