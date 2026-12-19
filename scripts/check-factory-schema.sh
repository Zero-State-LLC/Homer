#!/usr/bin/env bash
# Drift check for the pinned software-factory Work Packet schema snapshot.
# Compares the snapshot's sha256 with PIN.json, then (when gh can read the
# private upstream repo) with the upstream file at the pinned commit and at
# upstream main. Run locally; CI cannot read the private upstream repo.
# Exit 0: snapshot matches the pin, pinned upstream and upstream main. Exit 1: mismatch.
# Exit 2: upstream not readable (unchecked - this is not a pass).
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
dir="$root/specs/integration-contracts/upstream/software-factory"
pin_fields="$(python3 - "$dir/PIN.json" <<'PY'
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote

try:
    pin = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
except (OSError, ValueError):
    sys.exit("error: cannot parse PIN.json")
if not isinstance(pin, dict):
    sys.exit("error: PIN.json must be a JSON object")
for key in ("repository", "commit", "path", "sha256"):
    if key not in pin:
        sys.exit(f"error: PIN.json is missing {key}")

repo, commit, path, digest = (pin[key] for key in ("repository", "commit", "path", "sha256"))
if (not isinstance(repo, str)
        or not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo)
        or any(part in (".", "..") for part in repo.split("/"))):
    sys.exit("error: PIN.json repository is not an owner/repo")
if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
    sys.exit("error: PIN.json commit is not a full SHA")
if (not isinstance(path, str) or not path or path.startswith("/")
        or any(part in ("", ".", "..") for part in path.split("/"))
        or re.search(r"[?#\\\x00-\x1f\x7f-\x9f\u2028\u2029]", path)):
    sys.exit("error: invalid PIN.json path")
if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
    sys.exit("error: PIN.json sha256 is not a SHA-256")
print(repo, commit, quote(path), digest, sep="\n")
PY
)"
{
  IFS= read -r repo
  IFS= read -r commit
  IFS= read -r path
  IFS= read -r want
} <<< "$pin_fields"

sha256_file() {
  python3 -c 'import hashlib,sys; print(hashlib.sha256(sys.stdin.buffer.read()).hexdigest())' < "$1"
}

[[ -f "$dir/work_packet.schema.json" ]] || { echo "error: snapshot file is missing" >&2; exit 1; }
have="$(sha256_file "$dir/work_packet.schema.json")"
[[ "$have" == "$want" ]] || { echo "error: snapshot sha256 $have does not match PIN.json $want" >&2; exit 1; }
echo "ok: snapshot matches PIN.json"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Use the HTTP status line rather than gh's exit code or its error text.
# If the request succeeded, copy the raw body without the response headers.
fetch() {
  local ref="$1" result=0 protocol status header
  gh api "repos/$repo/contents/$path?ref=$ref" --include \
    -H "Accept: application/vnd.github.raw" > "$tmp/response" 2>/dev/null || result=$?
  {
    IFS=' ' read -r protocol status header || return 2
    status="${status%$'\r'}"
    [[ "$protocol" == HTTP/* ]] || return 2
    [[ "$status" != 404 ]] || return 1
    [[ "$result" == 0 && "$status" == 200 ]] || return 2
    while IFS= read -r header; do
      if [[ -z "${header%$'\r'}" ]]; then
        cat > "$tmp/schema" || return 2
        return 0
      fi
    done
    return 2
  } < "$tmp/response"
}

repo_readable() {
  local result=0 protocol status header
  gh api "repos/$repo" --include > "$tmp/repo" 2>/dev/null || result=$?
  {
    IFS=' ' read -r protocol status header || return 1
    status="${status%$'\r'}"
    [[ "$protocol" == HTTP/* && "$result" == 0 && "$status" == 200 ]]
  } < "$tmp/repo"
}

status=0
fetch "$commit" || status=$?
case "$status" in
  1)
    if repo_readable; then
      echo "error: upstream at pinned commit is missing the schema (HTTP 404)" >&2
      exit 1
    fi
    echo "UNCHECKED: cannot read $repo with the current gh login" >&2
    exit 2
    ;;
  2) echo "UNCHECKED: cannot read $repo with the current gh login" >&2; exit 2 ;;
esac
[[ "$(sha256_file "$tmp/schema")" == "$want" ]] || { echo "error: upstream at pinned commit differs from snapshot" >&2; exit 1; }
echo "ok: upstream at $commit matches snapshot"
status=0
fetch main || status=$?
case "$status" in
  1)
    if repo_readable; then
      echo "DRIFT: upstream main is missing the schema (HTTP 404); review and re-pin in a PR" >&2
      exit 1
    fi
    echo "UNCHECKED: cannot read the schema on $repo main" >&2
    exit 2
    ;;
  2) echo "UNCHECKED: cannot read the schema on $repo main" >&2; exit 2 ;;
esac
if [[ "$(sha256_file "$tmp/schema")" == "$want" ]]; then
  echo "ok: upstream main unchanged since the pin"
else
  echo "DRIFT: upstream main changed the schema; review and re-pin in a PR" >&2; exit 1
fi
