#!/usr/bin/env bash
# Fast structural check for this markdown-only skill repo:
# frontmatter validity and agent cross-references, then each plugin's
# tests/*.sh (plugins that ship code).
set -euo pipefail
cd "$(dirname "$0")/../.."

python3 - <<'PY'
import pathlib
import json
import re
import subprocess
import sys

import yaml

root = pathlib.Path.cwd()
errors = []

# Model rule (CLAUDE.md): Worker-tier nodes are pinned to sonnet
# with effort medium, Decision-tier nodes to fable with effort max.
PINNED_SONNET = {"graph-researcher", "graph-checker", "graph-gap-finder"}
PINNED_DECISION_MAX = {"graph-verifier", "graph-comparator"}


def frontmatter(path):
    text = path.read_text()
    match = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not match:
        errors.append(f"{path.relative_to(root)}: missing frontmatter block")
        return None
    try:
        data = yaml.safe_load(match.group(1))
    except yaml.YAMLError as exc:
        errors.append(f"{path.relative_to(root)}: invalid YAML frontmatter: {exc}")
        return None
    if not isinstance(data, dict):
        errors.append(f"{path.relative_to(root)}: frontmatter is not a mapping")
        return None
    for field in ("name", "description"):
        if not data.get(field):
            errors.append(f"{path.relative_to(root)}: missing required field '{field}'")
    return data


agent_files = sorted(root.glob("plugins/*/agents/*.md"))
for path in agent_files:
    data = frontmatter(path)
    if data is None:
        continue
    name = data.get("name")
    if name and name != path.stem:
        errors.append(
            f"{path.relative_to(root)}: name '{name}' does not match filename '{path.stem}'"
        )
    model = data.get("model")
    if path.stem in PINNED_SONNET:
        if model != "sonnet" or data.get("effort") != "medium":
            errors.append(
                f"{path.relative_to(root)}: model rule: Worker node must declare"
                f" 'model: sonnet' and 'effort: medium', found {model!r}"
                f" and {data.get('effort')!r}"
            )
    elif path.stem in PINNED_DECISION_MAX:
        if model != "fable" or data.get("effort") != "max":
            errors.append(
                f"{path.relative_to(root)}: model rule: Decision node must declare"
                f" 'model: fable' and 'effort: max', found {model!r}"
                f" and {data.get('effort')!r}"
            )
    else:
        errors.append(
            f"{path.relative_to(root)}: model rule: agent is in no tier;"
            " add it to PINNED_SONNET or PINNED_DECISION_MAX"
        )

skill_files = sorted(root.glob("plugins/*/skills/*/SKILL.md"))
for path in skill_files:
    data = frontmatter(path)
    if data is None:
        continue
    name = data.get("name")
    if name and name != path.parent.name:
        errors.append(
            f"{path.relative_to(root)}: name '{name}' does not match directory '{path.parent.name}'"
        )
    plugin_root = path.parents[2]
    body = path.read_text()
    for ref in sorted(set(re.findall(r"`(graph-[a-z][a-z-]*)`", body))):
        if not (plugin_root / "agents" / f"{ref}.md").exists():
            errors.append(
                f"{path.relative_to(root)}: references agent '{ref}' but "
                f"{plugin_root.relative_to(root)}/agents/{ref}.md does not exist"
            )

# A pinned plugin.json version keeps installed copies on the cached files
# until the string changes, so any change under plugins/<name>/ since
# origin/main must bump it or users never receive the change.
base = subprocess.run(
    ["git", "merge-base", "origin/main", "HEAD"], capture_output=True, text=True
).stdout.strip()
for manifest in sorted(root.glob("plugins/*/.claude-plugin/plugin.json")):
    plugin_dir = manifest.parents[1].relative_to(root)
    if not base or subprocess.run(
        ["git", "diff", "--quiet", base, "--", str(plugin_dir)]
    ).returncode == 0:
        continue
    old = subprocess.run(
        ["git", "show", f"{base}:{manifest.relative_to(root)}"],
        capture_output=True, text=True,
    )
    version = json.loads(manifest.read_text()).get("version")
    if old.returncode == 0 and version == json.loads(old.stdout).get("version"):
        errors.append(
            f"{manifest.relative_to(root)}: {plugin_dir} changed since origin/main"
            f" but version is still {version!r}; bump it so installed copies update"
        )

# Every marketplace entry must point at a plugin that exists under the
# same name, and every plugin directory must be listed, or installs fail
# (or the plugin is never offered) while the rest of this check passes.
marketplace_path = root / ".claude-plugin" / "marketplace.json"
listed = set()
for entry in json.loads(marketplace_path.read_text()).get("plugins", []):
    name, source = entry.get("name"), entry.get("source")
    listed.add(name)
    if not isinstance(source, str) or not source.startswith("./"):
        continue
    manifest = root / source / ".claude-plugin" / "plugin.json"
    if not manifest.is_file():
        errors.append(
            f"{marketplace_path.relative_to(root)}: plugin '{name}' source"
            f" {source} has no .claude-plugin/plugin.json"
        )
        continue
    manifest_name = json.loads(manifest.read_text()).get("name")
    if manifest_name != name:
        errors.append(
            f"{marketplace_path.relative_to(root)}: plugin '{name}' points at"
            f" {source}, whose plugin.json is named {manifest_name!r}"
        )
for manifest in sorted(root.glob("plugins/*/.claude-plugin/plugin.json")):
    name = json.loads(manifest.read_text()).get("name")
    if name not in listed:
        errors.append(
            f"{manifest.relative_to(root)}: plugin '{name}' is not listed in"
            f" {marketplace_path.relative_to(root)}"
        )

if not agent_files:
    errors.append("plugins/*/agents/: no agent files found")
if not skill_files:
    errors.append("plugins/*/skills/: no SKILL.md files found")

if errors:
    print(f"check failed: {len(errors)} error(s)")
    for error in errors:
        print(f"  - {error}")
    sys.exit(1)

print(f"check passed: {len(agent_files)} agents, {len(skill_files)} skills validated")
PY

for t in plugins/*/tests/*.sh; do
  [ -e "$t" ] || continue
  bash "$t" >/dev/null || { echo "check failed: $t"; bash "$t" | grep FAIL; exit 1; }
done
echo "plugin tests passed"
