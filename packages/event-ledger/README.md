# Event Ledger

Append-only Activity Events and Corrections in a SQLite-backed Cloudflare Durable
Object. Call through the internal `EVENT_LEDGER` binding. There is no public route.

```ts
import { openEventLedger, replayEffectiveHistory } from "@zs-home/event-ledger";

const ledger = openEventLedger(env.EVENT_LEDGER);
const result = await ledger.appendActivityEvent(activityEvent);
const effective = replayEffectiveHistory(await ledger.readHistory());
```

Each append validates and snapshots its input before a synchronous transaction
classifies the identifier, allocates the next sequence and writes the chained
entry. Duplicate retries return the first receipt and retain the first Provenance.
Corrections retain the original Activity Event and apply in append order.

## Verification

`verifyHistory(entries, trustedHead?)` checks sequence, format, links, full entry
digests, stored comparison digests and payload semantics. The client verifies a
fixed, paged prefix before returning history. The object's internal page reader
can return damaged digest fields for diagnosis; trusted consumers must verify
before replay. Indexed columns are cross-checked against canonical payloads.

A trusted head must be stored separately to detect a replaced history or tail
truncation. The ledger cannot authenticate evidence URLs or Identity Bindings.
Collectors and Correction writers own those checks. No One Mind content or
credentials may enter any payload.

## Limits and failures

- Development: Node 22.13+, Node 24, or Node 26+. Execution: Cloudflare Workers with SQLite DO storage.
- Maximum canonical payload: 1 MiB. Read pages: at most 1,000 entries and 16 MiB.
- A client read fixes the head first and verifies the complete returned prefix.
- Storage and RPC failures throw `EventLedgerStorageError`. Retry the identical
  identifier and payload after an uncertain commit. The client gets a fresh stub
  on each operation so a failed object instance does not poison future retries.
- Triggers prevent accidental UPDATE and DELETE. They are not protection against
  an administrator rewriting storage. Replay performs the integrity check.
- Point-in-time recovery and real platform write failures cannot be proved locally.
- No Cloudflare resources are created by `npm run check`.

## Paged recovery

Use the management-only `LedgerRecoveryWorkflow` with `RECOVERY_ENABLED=true`
and private R2. Unversioned requests keep the bounded v1 behavior.

1. Retain the source head independently. Invoke `{version: 2, mode: "backup", expectedHead}`
   with the source binding and name. Pages contain up to 128 entries and 2 MiB
   of canonical UTF-8 JSON. The manifest allows 1,000 pages and at most 512 KiB,
   half the 1 MiB Workflow step output limit. Restore and verification each use
   one step per page plus two to check the manifest and head. At most 1,002
   steps run, leaving 22 of the 1,024 steps free.
   Keep the returned `backupId` and manifest `digest` with the head outside R2.
2. Remove the source binding. With `RESTORE_ENABLED=true` and a fresh `drillId`
   in the isolated recovery namespace, invoke
   `{version: 2, mode: "restore", drillId, backupId, expectedHead, expectedDigest}`
   using the retained digest. Repeat the same request after an interruption.
   Ordinary reads and appends are blocked during a partial import.
3. Turn off `RESTORE_ENABLED` and repeat with `mode: "verify"` to compare every
   page and the head after reopening. Disable the Workflow after the drill.

## Tests

Run `npm ci --no-audit --no-fund && npm run check` from the repository root.
The tests include fixed independent Python RFC 8785 / SHA-256 fixtures, concurrent
RPC writers, failure injection, eviction, restart, paging, corruption, Corrections,
and parity of the generated Workers validator with existing Node fixtures.

`npm run smoke:workers` runs a separate local-only harness in plain Wrangler.
This catches runtime code generation and filesystem dependencies that the test
pool can permit. The production entry remains binding-only.

Invalid client sequence bounds throw `RangeError` before any RPC. Locally detected
page gaps or invalid chains throw `EventLedgerIntegrityError`; transport failures
remain `EventLedgerStorageError` with the original cause. A failed remote RPC may
hide its original error type, so callers must retain its cause for diagnosis.

The local smoke route requires a compile-time opt-in injected only by
`scripts/ledger-smoke.mjs`. Without it the route returns 404 before storage access.
The smoke check exercises both the default refusal and the opted-in local path.
Never use the smoke configuration for deployment or add the opt-in to production.

The binding is a trusted internal capability, not a per-caller authorization
system. Authenticated Scope enforcement, payload redaction, and reviewed Identity
Bindings are required before any Collector, API, or MCP gateway gets this binding.
See the [trusted consumer boundary](../../specs/event-ledger/spec.md#integrity-and-reading).
