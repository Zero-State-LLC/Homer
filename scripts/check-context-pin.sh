#!/usr/bin/env bash
# Verify the agent-context Context Pin: fetch each pinned file at the pinned
# commit, check its sha256, then lint AGENTS.md with the pinned
# check-agents-md.sh. Fails closed on any mismatch or fetch error.
# Needs: bash, curl, python3. No credentials (agent-context is public).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pin="${CONTEXT_PIN_FILE:-$root/agent-context.pin.json}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Validate the entire pin before downloading. Emit NUL-separated fields so
# filenames with spaces or shell metacharacters survive the handoff to Bash.
python3 - "$pin" "$work/files" > "$work/manifest" <<'PY'
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote

pin = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
base = Path(sys.argv[2]).resolve()
repo, commit = pin["repository"], pin["commit"]
if not isinstance(repo, str) or not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
    sys.exit("error: pin repository is not an owner/repo")
if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
    sys.exit("error: pin commit is not a full SHA")

for path, digest in pin["files"].items():
    if (not path or path.startswith("/") or ".." in path.split("/")
            or re.search(r"[?#\\\x00-\x1f\x7f-\x9f\u2028\u2029]", path)):
        sys.exit("error: invalid pin path")
    dest = (base / path).resolve()
    if base not in dest.parents:
        sys.exit("error: invalid pin path")
    if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
        sys.exit(f"error: pin digest for {path} is not a SHA-256")
    url = f"https://raw.githubusercontent.com/{repo}/{commit}/{quote(path)}"
    sys.stdout.buffer.write(("\0".join((path, digest, str(dest), url)) + "\0").encode("utf-8"))
PY

# Keep the manifest on a separate descriptor so subprocesses cannot consume it.
while IFS= read -r -d '' path <&3 && IFS= read -r -d '' digest <&3 &&
  IFS= read -r -d '' dest <&3 && IFS= read -r -d '' url <&3; do
  mkdir -p "$(dirname "$dest")"
  curl -sSfL --path-as-is "$url" -o "$dest"
  actual="$(python3 -c 'import hashlib,sys; print(hashlib.sha256(sys.stdin.buffer.read()).hexdigest())' < "$dest")"
  if [[ "$actual" != "$digest" ]]; then
    echo "error: $path sha256 $actual does not match pin $digest" >&2
    exit 1
  fi
  echo "ok: $path matches pin"
done 3< "$work/manifest"

bash "$work/files/scripts/check-agents-md.sh" "$root/AGENTS.md"
