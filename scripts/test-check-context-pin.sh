#!/usr/bin/env bash
# Verify the Context Pin checks offline, including each expected refusal.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export CONTEXT_FIXTURES="$tmp/fixtures"
export CONTEXT_FIXTURE_COMMIT=0123456789abcdef0123456789abcdef01234567
mkdir -p "$tmp/bin" "$CONTEXT_FIXTURES/scripts" "$CONTEXT_FIXTURES/templates"
printf '%s\n' 'test -n "${CONTEXT_CHECKER_MARKER:-}" && : > "$CONTEXT_CHECKER_MARKER"; test -f "$1"' > "$CONTEXT_FIXTURES/scripts/check-agents-md.sh"
printf '%s\n' 'template contents' > "$CONTEXT_FIXTURES/templates/file [draft] 100%.md"

cat > "$tmp/bin/sleep" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$1" >> "$CONTEXT_SLEEPS"
STUB
chmod +x "$tmp/bin/sleep"

cat > "$tmp/bin/curl" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == -sSfL && "$2" == --path-as-is && "$3" == --connect-timeout && "$4" == 10 && "$5" == --max-time && "$6" == 30 && "$7" == -w && "$8" == '%{http_code}' && "${10}" == -o ]]
url="$9"
out="${11}"
printf '%s\n' "$url" >> "$CONTEXT_CALLS"
attempt="$(grep -Fxc "$url" "$CONTEXT_CALLS")"
base="https://raw.githubusercontent.com/Example/agent-context/$CONTEXT_FIXTURE_COMMIT"
case "$url" in
  "$base/scripts/check-agents-md.sh") file="scripts/check-agents-md.sh" ;;
  "$base/templates/file%20%5Bdraft%5D%20100%25.md") file="templates/file [draft] 100%.md" ;;
  *) printf 'unexpected fixture URL: %s\n' "$url" >&2; exit 22 ;;
esac
if [[ "$file" == "templates/file [draft] 100%.md" ]]; then
  case "${CONTEXT_RETRY_SCENARIO:-}" in
    retry-transient)
      if [[ "$attempt" -eq 1 ]]; then
        printf '000'
        printf 'curl: (7) Failed to connect\n' >&2
        exit 7
      elif [[ "$attempt" -eq 2 ]]; then
        printf '503'
        printf 'curl: (22) The requested URL returned error: 503\n' >&2
        exit 22
      fi
      ;;
    offline-exhausted)
      printf '000'
      printf 'curl: (7) Failed to connect\n' >&2
      exit 7
      ;;
    http-404-no-retry)
      printf '404'
      printf 'curl: (22) The requested URL returned error: 404\n' >&2
      exit 22
      ;;
  esac
fi
cp "$CONTEXT_FIXTURES/$file" "$out"
printf '200'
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
    "retry-transient": (pin, ""),
    "offline-exhausted": (pin, f"error: offline or failed to fetch {path} after 3 attempt(s) (curl exit 7)"),
    "http-404-no-retry": (pin, f"error: failed to fetch {path} after 1 attempt(s) (curl exit 22, HTTP 404)"),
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
    "repo-dot-segment": (dict(pin, repository="Example/.."), "error: pin repository is not an owner/repo"),
    "path-traversal": (dict(pin, files={"templates/../../escape": files[path]}), "error: invalid pin path"),
    "path-dot-segment": (dict(pin, files={"templates/./file.md": files[path]}), "error: invalid pin path"),
    "path-empty-segment": (dict(pin, files={"templates//file.md": files[path]}), "error: invalid pin path"),
    "path-newline": (dict(pin, files={path + "\n": files[path]}), "error: invalid pin path"),
    "path-outside-files": (dict(pin, files={".": files[path]}), "error: invalid pin path"),
    "missing-checker": (dict(pin, files={path: files[path]}), "error: pin is missing scripts/check-agents-md.sh"),
}
for name, (data, diagnostic) in cases.items():
    (tmp / f"{name}.json").write_text(json.dumps(data), encoding="utf-8")
    (tmp / f"{name}.stderr").write_text(diagnostic, encoding="utf-8")
PY

check() {
  local scenario="$1" expected_status="$2" expected_calls="${3:-}" expected_sleeps="${4:-}" expected_stderr stderr status=0 calls="" sleeps=""
  local calls_file="$tmp/$scenario.calls" sleeps_file="$tmp/$scenario.sleeps" marker="$tmp/$scenario.checker"
  : > "$calls_file"
  : > "$sleeps_file"
  rm -f "$marker"
  expected_stderr="$(cat "$tmp/$scenario.stderr")"
  stderr="$(PATH="$tmp/bin:$PATH" CONTEXT_PIN_FILE="$tmp/$scenario.json" \
    CONTEXT_CALLS="$calls_file" CONTEXT_SLEEPS="$sleeps_file" \
    CONTEXT_CHECKER_MARKER="$marker" CONTEXT_RETRY_SCENARIO="$scenario" \
    bash "$root/scripts/check-context-pin.sh" 2>&1 > "$tmp/$scenario.stdout")" || status=$?
  if [[ "$status" != "$expected_status" || "$stderr" != "$expected_stderr" ]]; then
    printf 'FAIL: %s expected exit %s and stderr [%s], got exit %s and stderr [%s]\n' \
      "$scenario" "$expected_status" "$expected_stderr" "$status" "$stderr" >&2
    exit 1
  fi
  if [[ -n "$expected_calls" ]]; then
    calls="$(wc -l < "$calls_file" | tr -d ' ')"
    if [[ "$calls" != "$expected_calls" ]]; then
      printf 'FAIL: %s expected %s curl calls, got %s\n' "$scenario" "$expected_calls" "$calls" >&2
      exit 1
    fi
  fi
  if [[ -n "$expected_sleeps" ]]; then
    sleeps="$(tr '\n' ',' < "$sleeps_file")"
    if [[ "$sleeps" != "$expected_sleeps" ]]; then
      printf 'FAIL: %s expected sleeps [%s], got [%s]\n' "$scenario" "$expected_sleeps" "$sleeps" >&2
      exit 1
    fi
  fi
  if [[ "$expected_status" -eq 0 && ! -f "$marker" ]]; then
    printf 'FAIL: %s did not run check-agents-md.sh\n' "$scenario" >&2
    exit 1
  fi
  if [[ "$expected_status" -ne 0 && -f "$marker" ]]; then
    printf 'FAIL: %s ran check-agents-md.sh on failure\n' "$scenario" >&2
    exit 1
  fi
  printf 'ok: %s returned %s\n' "$scenario" "$status"
}

check valid 0 2
check retry-transient 0 4 '1,2,'
check offline-exhausted 1 3 '1,2,'
check http-404-no-retry 1 1
check bad-digest 1 1
check invalid-digest 1 0
check short-commit 1 0
check invalid-repo 1 0
check repo-dot-segment 1 0
check path-traversal 1 0
check path-dot-segment 1 0
check path-empty-segment 1 0
check path-newline 1 0
check path-outside-files 1 0
check missing-checker 1 0
