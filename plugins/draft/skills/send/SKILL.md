---
name: send
description: Send the open draft to the model in one piece, then clear it
allowed-tools: Bash(python3:*)
disable-model-invocation: true
---

!`python3 "${CLAUDE_PLUGIN_ROOT}/bin/claude-draft" send "${CLAUDE_SESSION_ID}"`
