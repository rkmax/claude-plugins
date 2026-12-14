#!/usr/bin/env bash
# claude-draft: while a draft is open every prompt is kept and blocked, so the
# model never sees half of a message; /send hands the parts over in order and
# clears the draft; list, edit, drop, save, open and cancel manage it.
#
#   bash plugins/draft/tests/draft.sh
set -euo pipefail

BIN="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)/bin/claude-draft"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
export XDG_STATE_HOME="$TMP"

failures=0
check() { if eval "$2"; then printf 'PASS  %s\n' "$1"; else printf 'FAIL  %s\n' "$1"; failures=$((failures + 1)); fi; }

# submit PROMPT [SESSION]: run the hook as Claude Code does on UserPromptSubmit
submit() {
  jq -cn --arg p "$1" --arg s "${2:-s1}" '{session_id:$s, hook_event_name:"UserPromptSubmit", prompt:$p}' |
    python3 "$BIN" hook >"$TMP/out"
}
passed() { [ ! -s "$TMP/out" ]; }
reason_has() { jq -e --arg t "$1" '.decision == "block" and (.reason | contains($t))' "$TMP/out" >/dev/null 2>&1; }

submit "fix the test";                check "without a draft prompts pass" passed
submit "/draft";                      check "/draft opens a draft" 'reason_has "Draft open"'
submit "first idea, do nothing yet";  check "a part is kept and counted" 'reason_has "kept (1)"'
submit "send";                        check "a bare 'send' is a part, not the end" 'reason_has "kept (2)"'
submit "look [Image #1]";             check "a pasted image is flagged" 'reason_has "image is not kept"'
submit "/draft edit 2 second idea";   check "edit replaces a part" 'reason_has "Part 2 replaced"'
submit "/draft drop 3";               check "drop removes a part" 'reason_has "2 left"'
submit "/draft edit 9 x";             check "edit of a missing part is refused" 'reason_has "No part 9"'
submit "/draft list";                 check "list shows the parts" 'reason_has "2. second idea"'
submit "/send and now do it";         check "/send passes to its command" passed
python3 "$BIN" send s1 >"$TMP/sent"
check "send hands over every part in order, /send text last" \
  'grep -q -- "--- 1 ---" "$TMP/sent" && grep -q "first idea" "$TMP/sent" && grep -q -- "--- 3 ---" "$TMP/sent" && grep -q "and now do it" "$TMP/sent"'
submit "next request";                check "send clears the draft" passed

submit "/draft"; submit "parked thought"; submit "/draft save"
check "save closes and keeps the draft" 'reason_has "Draft saved (1 part)"'
submit "next request";                check "after save prompts pass" passed
submit "/draft list" s2;              check "saved drafts are listed from another session" 'reason_has "parked thought"'
submit "/draft open 1" s2;            check "open reopens a saved draft" 'reason_has "reopened (1 part)"'
submit "/send" s2; python3 "$BIN" send s2 >"$TMP/sent"
check "sending a reopened draft carries its parts" 'grep -q "parked thought" "$TMP/sent"'
submit "/draft list" s2;              check "sending a reopened draft removes the saved copy" 'reason_has "No saved drafts"'

submit "/draft"; submit "kept then saved"; submit "/draft save"; submit "/draft open 1"; submit "/draft cancel"
check "cancel discards the draft" 'reason_has "Draft discarded"'
submit "/draft list";                 check "cancel of a reopened draft removes the saved copy" 'reason_has "No saved drafts"'
submit "next request";                check "after cancel prompts pass" passed

submit "/draft:draft";                check "namespaced /draft:draft opens a draft" 'reason_has "Draft open"'
submit "/draft:send"; python3 "$BIN" send s1 >"$TMP/sent"
check "namespaced /draft:send sends" 'grep -q "sent it empty" "$TMP/sent"'
python3 "$BIN" send s1 >"$TMP/sent"
check "send without a draft says nothing was open" 'grep -q "No draft was open" "$TMP/sent"'

[ "$failures" -eq 0 ] || { printf '%d failure(s)\n' "$failures"; exit 1; }
