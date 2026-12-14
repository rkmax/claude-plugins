---
name: draft
description: Open a draft - what you type is kept away from the model until /send (list, edit N, drop N, save, cancel, open N)
argument-hint: "[list | edit N text | drop N | save | cancel | open N]"
disable-model-invocation: true
---

The draft plugin's hook did not intercept this command, so no draft is open. Tell the user in one line that the draft hook is not active in this session, and do nothing else.
