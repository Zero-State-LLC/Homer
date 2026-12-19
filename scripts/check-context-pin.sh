#!/usr/bin/env bash
# Verify the agent-context Context Pin: fetch each pinned file at the pinned
# commit with bounded retries, check its sha256, then lint AGENTS.md with the
# pinned check-agents-md.sh. Fails closed on any mismatch or offline/fetch error.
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

try:
    pin = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
except (OSError, ValueError):
    sys.exit("error: cannot parse pin file")
if not isinstance(pin, dict):
    sys.exit("error: pin file must be a JSON object")
for key in ("repository", "commit", "files"):
    if key not in pin:
        sys.exit(f"error: pin file is missing {key}")

base = Path(sys.argv[2]).resolve()
repo, commit, files = pin["repository"], pin["commit"], pin["files"]
if (not isinstance(repo, str)
        or not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo)
        or any(part in (".", "..") for part in repo.split("/"))):
    sys.exit("error: pin repository is not an owner/repo")
if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
    sys.exit("error: pin commit is not a full SHA")
if not isinstance(files, dict) or not files:
    sys.exit("error: pin files must be a non-empty object")

entries = []
for path, digest in files.items():
    if (not isinstance(path, str) or not path or path.startswith("/")
            or any(part in ("", ".", "..") for part in path.split("/"))
            or re.search(r"[?#\\\x00-\x1f\x7f-\x9f\u2028\u2029]", path)):
        sys.exit("error: invalid pin path")
    dest = (base / path).resolve()
    if base not in dest.parents:
        sys.exit("error: invalid pin path")
    if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
        sys.exit(f"error: pin digest for {path} is not a SHA-256")
    url = f"https://raw.githubusercontent.com/{repo}/{commit}/{quote(path)}"
    entries.append((path, digest, str(dest), url))
if "scripts/check-agents-md.sh" not in files:
    sys.exit("error: pin is missing scripts/check-agents-md.sh")
for row in entries:
    sys.stdout.buffer.write(("\0".join(row) + "\0").encode("utf-8"))
PY

fetch_file() {
  local path="$1" url="$2" dest="$3"
  local max_attempts=3 attempt=1 rc http_code
  while true; do
    rm -f "$dest"
    rc=0
    http_code="$(curl -sSfL --path-as-is --connect-timeout 10 --max-time 30 \
      -w '%{http_code}' "$url" -o "$dest" 2>"$work/curl.err")" || rc=$?
    if [[ "$rc" -eq 0 && -f "$dest" ]]; then
      return 0
    fi
    rm -f "$dest"
    # Retry transient transport failures and HTTP 408/429/5xx only.
    if (( attempt < max_attempts )); then
      case "$rc:$http_code" in
        5:*|6:*|7:*|18:*|28:*|35:*|52:*|55:*|56:*|92:*|*:408|*:429|*:500|*:502|*:503|*:504)
          sleep "$attempt"
          attempt=$((attempt + 1))
          continue
          ;;
      esac
    fi
    if [[ "$http_code" =~ ^[0-9]{3}$ && "$http_code" != "000" ]]; then
      echo "error: failed to fetch $path after $attempt attempt(s) (curl exit $rc, HTTP $http_code)" >&2
    else
      echo "error: offline or failed to fetch $path after $attempt attempt(s) (curl exit $rc)" >&2
    fi
    return 1
  done
}

# Keep the manifest on a separate descriptor so subprocesses cannot consume it.
while IFS= read -r -d '' path <&3 && IFS= read -r -d '' digest <&3 &&
  IFS= read -r -d '' dest <&3 && IFS= read -r -d '' url <&3; do
  mkdir -p "$(dirname "$dest")"
  fetch_file "$path" "$url" "$dest"
  actual="$(python3 -c 'import hashlib,sys; print(hashlib.sha256(sys.stdin.buffer.read()).hexdigest())' < "$dest")"
  if [[ "$actual" != "$digest" ]]; then
    echo "error: $path sha256 $actual does not match pin $digest" >&2
    exit 1
  fi
  echo "ok: $path matches pin"
done 3< "$work/manifest"

bash "$work/files/scripts/check-agents-md.sh" "$root/AGENTS.md"
