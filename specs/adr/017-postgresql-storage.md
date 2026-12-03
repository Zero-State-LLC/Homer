# ADR 017: PostgreSQL replaces the SQLite Durable Objects

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decisions: D4, D12, D21 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Decided: D35, D38, D44.

## Context

Five SQLite-backed Durable Object classes hold all of Homer's records
[verified: `CREATE TABLE` statements in `packages/*/src/*.ts`, 2026-11-30].
A Durable Object runs one request at a time, and its `transactionSync` runs a
block with no other request in between. The specs lean on that:

- The Event Ledger assigns the next `sequence` and links `previous_digest` to
  the last entry inside one synchronous transaction
  ([event-ledger spec](../event-ledger/spec.md)).
- Every revisioned history (catalog, runner fleet, Buzz channels, bindings)
  checks "the next revision is exactly expected + 1" and inserts in one
  transaction; concurrent writers cannot both win
  ([catalog spec](../catalog-worker/spec.md)).
- A lifecycle operation checks its preconditions and changes config, binding
  and history with "no async gap between check and mutation"
  ([runner-lifecycle spec](../runner-lifecycle/spec.md)).
- History "cannot be edited or deleted".

A Node.js process cannot open a Durable Object, and Badri wants PostgreSQL
(D4). PostgreSQL runs many transactions at once, so each guarantee above must be
restated in its terms. Nothing is deployed, so no data is migrated.

## Decision

1. **One database, one schema per concern**: `ledger`, `catalog`, `fleet`,
   `buzz`, `evidence`, `identity` (new, [ADR 019](019-identity-and-access-on-aws.md)),
   and later `alerts` (the Buzz phase). There is one tenant
   (D21), so the Durable Object name `CATALOG_NAME`, which named shared objects,
   is dropped.
2. **Tables.** Each SQLite table becomes a PostgreSQL table with the same
   columns and constraints, in its concern's schema:

   | Durable Object (file) | SQLite tables | PostgreSQL |
   | --- | --- | --- |
   | `EventLedgerObject` (`packages/event-ledger/src/ledger-object.ts`) | `ledger_meta`, `entries` | `ledger.meta`, `ledger.entries` |
   | `MappingCatalogObject` (`packages/catalog-worker/src/store.ts`) | `catalog_history` | `catalog.history` |
   | `RunnerFleetObject` (`packages/catalog-worker/src/runner-store.ts`) | `runner_history`, `runner_operations`, `controller_bindings`, `controller_reports`, `fleet_collector_bindings`, `fleet_reports`, `fleet_snapshot`, `fleet_reservations`, `fleet_held_diagnostics` | `fleet.<same names>` |
   | `BuzzChannelCatalogObject` (`packages/catalog-worker/src/buzz-store.ts`) | `buzz_channel_history` | `buzz.channel_history` |
   | `WorkflowJobEvidenceObject` (`packages/intake-worker/src/job-evidence-store.ts`) | `workflow_job_evidence` | `evidence.workflow_job_evidence` |
   | None (Cloudflare Access held this) | — | `identity.members`, `identity.member_history`, `identity.sessions`, `identity.access_tokens`, `identity.agent_registrations`, `identity.machine_tokens` |

   The existing indexes come along. Column types follow PostgreSQL: `bigint`
   for sequences and revisions, `timestamptz` for instants, `text` for
   digests.
3. **Ledger appends are serialized.** An append runs in one transaction that
   first takes `pg_advisory_xact_lock` on a fixed ledger key, then reads the
   head, checks Duplicate and Conflict, computes the digests and inserts. Unique
   constraints on `sequence`, `event_key` and `correction_id` back it up, so a
   race that slips past the lock fails instead of forking the chain.
4. **Canonical bytes stay exact.** `entry_json` stays `text` holding the
   canonical JSON, never `jsonb`, because `jsonb` reorders keys and drops
   duplicate keys and would break digest verification. A `jsonb` copy may be
   added for queries but is never the source of truth.
5. **Compare-and-swap revisions.** Each history table has `UNIQUE (revision)`.
   A write inserts `expected + 1` in a transaction that first checks the head is
   `expected`. A lost race is a unique violation, reported as today's
   `409 revision_conflict`.
6. **Multi-step changes are atomic.** Lifecycle operations, enrollment and fleet
   admission run in one transaction at `SERIALIZABLE` isolation. A
   serialization failure is retried by the server only while nothing has been
   sent to the caller; otherwise the caller gets the outcome it gets today for
   an uncertain write.
7. **History is immutable at the database.** The service roles
   ([ADR 018](018-three-services-by-caller.md)) get `INSERT` and `SELECT` on
   history tables, never `UPDATE`, `DELETE` or `TRUNCATE`. A trigger also
   refuses them, so the owner role cannot change history by mistake. Tables
   that are current state by design (`fleet_snapshot`, `fleet_reservations`)
   say so in their phase spec.
8. **Drizzle is the ORM (D38).** The schema is declared with Drizzle in
   `packages/db`, and Drizzle Kit generates numbered, forward-only SQL
   migrations, reviewed and committed, applied before any service starts. What
   Drizzle does not model is written as custom SQL migrations beside them: the
   triggers that refuse `UPDATE` and `DELETE`, the role grants, and any
   function. Store modules use Drizzle queries, and Drizzle's `sql` template for
   what needs exact SQL: the advisory lock, `SERIALIZABLE` transactions with
   their retry, and canonical `text` for ledger entries. Each migration is
   recorded in the Deploy Receipt ([ADR 020](020-versions-and-deploys-on-aws.md)).
9. **The calendar's 2,000-entry limit stays in v1** (D44). Phase P1 ports the
   whole-history read and the `413 calendar_history_too_large` refusal as they
   are. A scalable read (an effective-event table, or a scheduled projection) is
   revisited later.
10. **Recovery.** The archive export and restore and the hosted drills are
    deferred (D12). The archive format in the specs is kept for when they
    return. RDS automated backups are off until v1 is live (D35).

## Options considered

| Option | Keeps the specs' guarantees | Scale | Why not |
| --- | --- | --- | --- |
| **PostgreSQL on RDS (chosen)** | Yes, through locks, constraints, isolation and grants | Indexes, time-range reads, read replicas later | — |
| SQLite files on the EC2 instance | Yes; one writer | Limited to one instance; backups and replicas by hand | Badri removed SQLite (D4) |
| DynamoDB | Needs conditional writes for every chain step | High | No multi-row transaction across a chain plus a projection without care; Badri chose PostgreSQL |
| Keep Durable Objects behind a gateway | Yes | As today | Keeps Cloudflare (D5) |

## Consequences

- Each store module becomes a PostgreSQL store with the same interface
  (`read`, `replace`, `appendActivityEvent`, `readHistory` and so on). Tests
  that exercise those interfaces against workerd are rewritten against a real
  PostgreSQL in Docker Compose and CI. The deep-module boundary stays where it
  is, so the callers and Projections do not change.
- `runner-store.ts` (887 lines) is split along its table groups when it is
  ported (phase P3): configuration and operations, controller bindings and
  reports, fleet intake.
- The Durable Object migration tags (`v1`, `runner-v1`, `v2`,
  `job-evidence-v1`) and the `script_name` bindings disappear.
- The RPC limits behind today's bounds (a 32 MiB RPC result,
  `readHistory` pages of 1,000) no longer apply. Each phase spec restates which
  bounds stay, as product limits, and which go.

## References

- [Event Ledger spec](../event-ledger/spec.md),
  [catalog spec](../catalog-worker/spec.md),
  [runner lifecycle](../runner-lifecycle/spec.md),
  [runner work evidence](../runner-work-evidence/spec.md)
- [PostgreSQL: explicit locking (advisory locks)](https://www.postgresql.org/docs/current/explicit-locking.html)
- [PostgreSQL: transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- [PostgreSQL: JSON types (`jsonb` does not keep key order)](https://www.postgresql.org/docs/current/datatype-json.html)
