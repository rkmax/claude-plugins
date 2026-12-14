# claude-plugins

Claude Code plugin marketplace. Plugins:

- **graph** — The Graph Blueprint: split a goal into pieces, fan out parallel worker agents with different angles, verify their output with a fresh-context verifier, merge what survives, and return one clear actionable report.
- **what-how** — Split a request into the outcome wanted (WHAT) and the method it prescribes (HOW), clarify the WHAT, then choose whether the HOW is weighed, kept as a non-binding advisory, or dropped.
- **unlead** — Find the answer a prompt steers toward and rephrase the question so the evidence can decide it.
- **draft** — Write one message across many prompts: `/draft` keeps everything you type away from the model until `/send` hands it over in one piece.

## Layout

```
.claude-plugin/marketplace.json          marketplace manifest
plugins/graph/
  .claude-plugin/plugin.json
  skills/graph/SKILL.md                  orchestration pipeline, invoked as /graph
  agents/graph-researcher.md             gather facts and sources            (Worker tier)
  agents/graph-comparator.md             weigh options against criteria      (Decision tier)
  agents/graph-checker.md                validate concrete claims            (Worker tier)
  agents/graph-gap-finder.md             find what the framing misses        (Worker tier)
  agents/graph-verifier.md               refute worker claims, fresh context (Decision tier)
plugins/what-how/
  .claude-plugin/plugin.json
  skills/what-how/SKILL.md               request splitter, invoked as /what-how
plugins/unlead/
  .claude-plugin/plugin.json
  skills/unlead/SKILL.md                 leading question review
plugins/draft/
  .claude-plugin/plugin.json
  hooks/hooks.json, hooks/register.ts    mod: /draft and /send, keeps typed prompts as parts
  hooks/draft.ts                         draft state and the text /send hands over
  tests/draft.test.ts, tests/draft.sh    behavior tests (claude plugin test, run by check.sh)
```

In the graph plugin, Worker tier nodes run on `sonnet` and Decision tier nodes on `fable` at max effort, both pinned in their frontmatter.

## Install

Add the marketplace and install the plugins:

```sh
claude plugin marketplace add rkmax/claude-plugins   # or a local checkout path
claude plugin install graph@rkmax-claude-plugins
claude plugin install what-how@rkmax-claude-plugins
claude plugin install unlead@rkmax-claude-plugins
claude plugin install draft@rkmax-claude-plugins
```

## Usage

```
/graph <question or investigation>
/what-how [--weighed | --advisory | --what] <request>
/unlead:unlead <prompt>
```

### draft

| You type | What happens |
|---|---|
| `/draft` | Opens a draft. Every message after it is kept as a part and never reaches the model; each one answers `kept (N)`. |
| `/send [text]` | Sends every part, in order, as one message (plus the text, if any), and clears the draft. |
| `/draft list` | In a draft: its parts, numbered. Outside one: the saved drafts. |
| `/draft edit N text` | Replaces part N. |
| `/draft drop N` | Removes part N. |
| `/draft save` | Closes the draft without sending and keeps it, visible from every session. |
| `/draft open N` | Reopens saved draft N. Sending or cancelling it removes the saved copy. |
| `/draft cancel` | Closes the draft and discards it. |

draft is a Claude Code mod (a hooks module), so it needs a Claude Code version with mods. A kept message leaves the input box empty for the next part. Slash commands typed while a draft is open run as usual and are not kept. Pasted images are not kept, only the text; the `kept (N)` line says so when a part carries one. Drafts live in `$XDG_STATE_HOME/claude-draft/` (default `~/.local/state/claude-draft/`): the open draft of a session in `open/<session_id>.json` (`{"parts": [...]}`), which a status line can read for the part count, and saved drafts in `saved/`.

The graph skill scales the fan-out to the goal: only the angles the question needs are launched. The verifier is mandatory whenever the report drives a decision. The skill only produces reports; it never edits files.
