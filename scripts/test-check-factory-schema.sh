#!/usr/bin/env bash
# Test the schema check offline using a matching pinned ref and three main outcomes.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export SCHEMA_FIXTURE="$root/specs/integration-contracts/upstream/software-factory/work_packet.schema.json"

cat > "$tmp/gh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == api ]]
if [[ "$2" == *'?ref=main' ]]; then
  case "$SCHEMA_MAIN" in
    equal) cat "$SCHEMA_FIXTURE" ;;
    drift) printf '%s\n' '{}' ;;
    unavailable) exit 1 ;;
    *) exit 64 ;;
  esac
else
  cat "$SCHEMA_FIXTURE"
fi
STUB
chmod +x "$tmp/gh"

check() {
  local scenario=$1 expected=$2 diagnostic=$3 output status=0
  output="$(PATH="$tmp:$PATH" SCHEMA_MAIN="$scenario" bash "$root/scripts/check-factory-schema.sh" 2>&1)" || status=$?
  if [[ "$status" != "$expected" || "$output" != *"$diagnostic"* ]]; then
    printf 'FAIL: %s: expected exit %s and %s, got exit %s\n%s\n' \
      "$scenario" "$expected" "$diagnostic" "$status" "$output" >&2
    exit 1
  fi
  printf 'ok: %s returned %s\n' "$scenario" "$status"
}

check equal 0 'ok: upstream main unchanged'
check drift 1 'DRIFT: upstream main changed'
check unavailable 2 'UNCHECKED: cannot read the schema on'
