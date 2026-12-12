#!/usr/bin/env bash
# Exercise the pin validation and upstream checks without a GitHub connection.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
upstream="specs/integration-contracts/upstream/software-factory"
mkdir -p "$tmp/scripts" "$tmp/$upstream"
cp "$root/scripts/check-factory-schema.sh" "$tmp/scripts/"
cp "$root/$upstream/"{PIN.json,work_packet.schema.json} "$tmp/$upstream/"
export SCHEMA_FIXTURE="$tmp/$upstream/work_packet.schema.json"

cat > "$tmp/gh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == api && "$3" == --include ]]
if [[ "$2" != */contents/* ]]; then
  case "$SCHEMA_SCENARIO" in
    private-404)
      printf 'HTTP/2.0 404 Not Found\nContent-Type: application/json\n\n'
      printf '%s\n' 'gh: Not Found (HTTP 404)' >&2
      exit 1
      ;;
    *)
      printf 'HTTP/2.0 200 OK\r\nContent-Type: application/json\r\n\r\n{}\n'
      exit 0
      ;;
  esac
fi
scenario=equal
if [[ "$2" == *'?ref=main' || "$SCHEMA_SCENARIO" == pinned-missing || "$SCHEMA_SCENARIO" == private-404 ]]; then
  scenario="$SCHEMA_SCENARIO"
fi
case "$scenario" in
  equal)
    printf 'HTTP/2.0 200 OK\r\nContent-Type: application/json\r\n\r\n'
    cat "$SCHEMA_FIXTURE"
    ;;
  drift) printf 'HTTP/2.0 200 OK\n\n{}\n' ;;
  missing|pinned-missing|private-404)
    printf 'HTTP/2.0 404 Not Found\nContent-Type: application/json\n\n'
    printf '%s\n' 'gh: Not Found (HTTP 404)' >&2
    exit 1
    ;;
  forbidden)
    printf 'HTTP/2.0 403 Forbidden\n\n'
    exit 1
    ;;
  transport)
    printf '%s\n' 'connection reset by peer' >&2
    exit 1
    ;;
  *) exit 64 ;;
esac
STUB
chmod +x "$tmp/gh"

check() {
  local scenario=$1 expected=$2 diagnostic=$3 output status=0
  output="$(PATH="$tmp:$PATH" SCHEMA_SCENARIO="$scenario" bash "$tmp/scripts/check-factory-schema.sh" 2>&1)" || status=$?
  if [[ "$status" != "$expected" || "$output" != *"$diagnostic"* ]]; then
    printf 'FAIL: %s: expected exit %s and %s, got exit %s\n%s\n' \
      "$scenario" "$expected" "$diagnostic" "$status" "$output" >&2
    exit 1
  fi
  printf 'ok: %s returned %s\n' "$scenario" "$status"
}

check equal 0 'ok: upstream main unchanged'
check drift 1 'DRIFT: upstream main changed'
check missing 1 'DRIFT: upstream main is missing the schema (HTTP 404)'
check pinned-missing 1 'error: upstream at pinned commit is missing the schema (HTTP 404)'
check private-404 2 'UNCHECKED: cannot read'
check forbidden 2 'UNCHECKED: cannot read the schema on'
check transport 2 'UNCHECKED: cannot read the schema on'

check_pin() {
  local field=$1 value=$2 diagnostic=$3
  python3 - "$root/$upstream/PIN.json" "$tmp/$upstream/PIN.json" "$field" "$value" <<'PY'
import json
from pathlib import Path
import sys

original, fixture, field, value = sys.argv[1:]
pin = json.loads(Path(original).read_text(encoding="utf-8"))
pin[field] = value
Path(fixture).write_text(json.dumps(pin), encoding="utf-8")
PY
  check "invalid-$field" 1 "$diagnostic"
}

check_pin commit main 'error: PIN.json commit is not a full SHA'
check_pin repository 'Example/software-factory#fragment' 'error: PIN.json repository is not an owner/repo'
check_pin path '../work_packet.schema.json' 'error: invalid PIN.json path'
check_pin sha256 invalid 'error: PIN.json sha256 is not a SHA-256'
