#!/usr/bin/env bash
# Verify the Context Pin checks offline, including each expected refusal.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export CONTEXT_FIXTURES="$tmp/fixtures"
export CONTEXT_FIXTURE_COMMIT=0123456789abcdef0123456789abcdef01234567
mkdir -p "$tmp/bin" "$CONTEXT_FIXTURES/scripts" "$CONTEXT_FIXTURES/templates"
printf '%s\n' 'test -f "$1"' > "$CONTEXT_FIXTURES/scripts/check-agents-md.sh"
printf '%s\n' 'template contents' > "$CONTEXT_FIXTURES/templates/file [draft] 100%.md"

cat > "$tmp/bin/curl" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == -sSfL && "$2" == --path-as-is && "$4" == -o ]]
base="https://raw.githubusercontent.com/Example/agent-context/$CONTEXT_FIXTURE_COMMIT"
case "$3" in
  "$base/scripts/check-agents-md.sh") file="scripts/check-agents-md.sh" ;;
  "$base/templates/file%20%5Bdraft%5D%20100%25.md") file="templates/file [draft] 100%.md" ;;
  *) printf 'unexpected fixture URL: %s\n' "$3" >&2; exit 22 ;;
esac
cp "$CONTEXT_FIXTURES/$file" "$5"
STUB
chmod +x "$tmp/bin/curl"

python3 - "$tmp" <<'PY'
import hashlib
import json
import os
from pathlib import Path
import sys

tmp = Path(sys.argv[1])
fixtures = Path(os.environ["CONTEXT_FIXTURES"])
path = "templates/file [draft] 100%.md"
files = {
    name: hashlib.sha256((fixtures / name).read_bytes()).hexdigest()
    for name in (path, "scripts/check-agents-md.sh")
}
pin = dict(repository="Example/agent-context", commit=os.environ["CONTEXT_FIXTURE_COMMIT"], files=files)
wrong_digest = "0" * 64
cases = {
    "valid": (pin, ""),
    "bad-digest": (
        dict(pin, files={**files, path: wrong_digest}),
        f"error: {path} sha256 {files[path]} does not match pin {wrong_digest}",
    ),
    "invalid-digest": (
        dict(pin, files={**files, path: "not-a-digest"}),
        f"error: pin digest for {path} is not a SHA-256",
    ),
    "short-commit": (dict(pin, commit=pin["commit"][:7]), "error: pin commit is not a full SHA"),
    "invalid-repo": (dict(pin, repository="Example/agent-context#fragment"), "error: pin repository is not an owner/repo"),
    "path-traversal": (dict(pin, files={"templates/../../escape": files[path]}), "error: invalid pin path"),
    "path-newline": (dict(pin, files={path + "\n": files[path]}), "error: invalid pin path"),
    "path-outside-files": (dict(pin, files={".": files[path]}), "error: invalid pin path"),
}
for name, (data, diagnostic) in cases.items():
    (tmp / f"{name}.json").write_text(json.dumps(data), encoding="utf-8")
    (tmp / f"{name}.stderr").write_text(diagnostic, encoding="utf-8")
PY

check() {
  local scenario="$1" expected_status="$2" expected_stderr stderr status=0
  expected_stderr="$(cat "$tmp/$scenario.stderr")"
  stderr="$(PATH="$tmp/bin:$PATH" CONTEXT_PIN_FILE="$tmp/$scenario.json" \
    bash "$root/scripts/check-context-pin.sh" 2>&1 > "$tmp/$scenario.stdout")" || status=$?
  if [[ "$status" != "$expected_status" || "$stderr" != "$expected_stderr" ]]; then
    printf 'FAIL: %s expected exit %s and stderr [%s], got exit %s and stderr [%s]\n' \
      "$scenario" "$expected_status" "$expected_stderr" "$status" "$stderr" >&2
    exit 1
  fi
  printf 'ok: %s returned %s\n' "$scenario" "$status"
}

check valid 0
check bad-digest 1
check invalid-digest 1
check short-commit 1
check invalid-repo 1
check path-traversal 1
check path-newline 1
check path-outside-files 1
