# Scoped runner controller protocol

Status: accepted by Danny on 2026-11-22, by his continuation, for repository
implementation, extending ADR 002. ZER-34 remains open until actual host enrollment
and live drain/resume evidence are verified. No credentials or policy changes.
Amended by ADR 013 (accepted by Danny on 2026-11-24): `homer-intake` serves poll
and report, and `homer-catalog` serves enrollment and the lifecycle controls.
Amended by the fleet monitoring spec (ZER-80): fleet reports, below. Amended
in ZER-113: a monitored machine has no enrollment, poll or report, and a fleet
collector's binding names only configured machines.

## Proposed amendment: client-server Homer on AWS (draft)

Not accepted. Applies only if Danny accepts the draft
[client-server intent](../../docs/intent/client-server-aws.md) and
ADRs [015](../adr/015-client-server-react-rest.md) to
[021](../adr/021-mcp-server.md). The accepted text
below is unchanged until then. O-numbers are the intent's open questions.

- **Services.** `homer-intake` keeps poll and report; `homer-catalog`'s
  enrollment and lifecycle controls move to `homer-api`
  ([ADR 018](../adr/018-three-services-by-caller.md)). The paths become
  `GET /v1/machines/{id}/desired-state` and `POST /v1/machines/{id}/reports`,
  with the machine id in the path instead of the query (D30). Bodies, status
  codes and refusals are unchanged. The admin routes move to
  `/api/v1/machines/{id}/...` ([API map](../api/README.md)).
- **Machine sign-in.** `RUNNER_CONTROLLER_AUD`, `FLEET_COLLECTOR_AUD` and their
  Access applications become Homer-issued machine tokens, created by an admin at
  enrollment and carrying the `runner-controller:report` or `fleet:report`
  Permission ([ADR 019](../adr/019-identity-and-access-on-aws.md), D27). "Only workload
  identities with an explicit reviewed machine binding may poll or report" is
  unchanged.
- **Storage.** Bindings, reports and the heartbeat become `fleet.*` tables;
  compare-and-swap and atomic rejection of superseded intent become a
  `SERIALIZABLE` transaction ([ADR 017](../adr/017-postgresql-storage.md)).
  "Appended through the Event Ledger binding" becomes the `homer_intake` append
  role.

## Decision and boundaries

Homer supplies desired state and records authenticated host reports. GitHub remains
Authority for job assignment. Host reports are labelled host-reported, never
independent proof of GitHub state. The first implementation is the protocol plus
a portable reconciliation core; native service adapters require verified machine
OS and a method that actually closes job admission without interrupting active work.
No arbitrary command, shell, SSH, registration token or reboot API.

## Server contract

- Poll and report are `homer-intake` routes, and the admin routes below are
  `homer-catalog` routes, behind its admin audience (ADR 013). Both Workers use
  the same Access issuer and `CATALOG_NAME`, so an enrolled digest is the one
  intake verifies.
- Separate optional RUNNER_CONTROLLER_AUD, held by `homer-intake` only; it must
  differ from read/admin audience. Intake holds neither of those, so the
  deployment gives the controller paths their own Access application.
  Only workload identities with an explicit reviewed machine binding may poll/report.
  Accept the exact workload audience as a string or a singleton array. Empty,
  mixed and repeated audience arrays are refused. Human subjects are refused.
  Admin audience is not a controller capability. Missing config denies access.
- Admin enrolls a machine-to-principal digest and nonsecret evidence reference using
  a revision precondition. Never infer bindings from machine alias or source login.
  Bindings may be disabled and replaced; changes are audited. No credentials created.
- Poll returns only that machine's desired metadata, current revision and stable
  operation id. No fleet enumeration or other machine information.
- Reports carry exact operation id/revision, stable report id, observed UTC time,
  listener running/stopped/unknown, job busy/idle/unknown and acceptingJobs boolean
  or null. Strict bounded schemas refuse unknown fields. No free-form host logs.
- Durable report idempotency returns the original receipt for identical retries;
  changed content with the same id conflicts. Duplicate retries do not freshen the
  heartbeat. Reject new reports for superseded intent or revoked binding atomically.
  An already accepted identical report may return its original receipt after an
  intent change only while its machine binding remains authorized. A newly rejected
  pending report stays in the outbox with an explicit recovery blocker; never
  silently discard evidence or replay the old host action.
- Store authenticated principal digest and server receipt time. Freshness budget
  must be explicitly configured. Missing/expired/future observations stay unknown
  or stale; offline is never inferred idle. Preserve report history.
- Admin reads per-machine host evidence, timestamps and operation state separately
  from desired configuration. Enabled completion requires running/accepting reports;
  maintenance completion requires stopped, idle, not accepting. Anything else is
  pending/blocked. These are host reports, not confirmed provider-side outcomes.

## Fleet reports (fleet monitoring)

Amended in ZER-80 by the fleet monitoring spec's Intake: a second report type
on this protocol, with one more principal kind. Nothing above changes for
runner principals, which keep their one-machine scope.

- A **fleet collector** principal has its own audience, `FLEET_COLLECTOR_AUD`,
  held by `homer-intake` only. It must differ from `RUNNER_CONTROLLER_AUD`
  (intake refuses with `503` when they are equal) and from the read and admin
  audiences, which intake does not hold. Only a workload identity with exactly
  that audience gets through; human subjects are refused.
- An admin binds the principal's digest to the `machineId`s it may report on
  with `PUT /v1/admin/fleet/collector` on `homer-catalog`: a revision
  precondition through `If-Match`, the next revision in the body, a nonsecret
  evidence reference, and an audit record of who and when. The binding may be
  disabled or replaced; history is immutable. Every `machineId` must be in the
  runner fleet configuration, or the binding is `409 unknown_machine`.
- `POST /v1/fleet/report` on `homer-intake` takes a `home.fleet-report/v1` body
  of at most 256 KiB. A report that does not validate gets `400`, and a report
  naming a machine outside the binding gets `403`; nothing is recorded.
- Idempotency: an identical retry of a `reportId` returns the original receipt;
  changed content under the same `reportId` is `409`.
- Each event is appended through the Event Ledger binding before the receipt
  is stored, so a receipt means every event is recorded. A Duplicate counts as
  success; a ledger Conflict is `409`.
- The report's snapshot becomes the fleet's latest unless the stored one has a
  later `collectedAt`. Receipts are immutable; the report body is not kept.
- At most 6 new reports a minute per principal; past that, `429`. A retry of a
  report already received is answered regardless.
- A fleet collector records observations only, and the intake returns no
  desired state to it.

## Workflows

1. Enrollment: operator reviews the machine principal and evidence, reads binding
   revision, then submits a compare-and-swap binding update.
2. Drain: controller persists intent, closes admission, observes job state and waits
   until idle before stopping. It records observations in a durable report outbox.
3. Resume: controller observes, starts the listener if needed, verifies it runs,
   then opens admission and reports the actual outcome.
4. Lost acknowledgement: restart reads the outbox and resends the same report;
   the server returns its original receipt before any newer host action runs.
5. Rejected outbox: preserve the pending report and return a recovery blocker for
   operator review. Never discard the report or replay its host action.
6. Evidence expiry: server returns remaining validity; the page expires fresh
   assertions to stale/unknown at that limit, including time spent fetching.

## Portable controller core

Use explicit interfaces for transport, trusted local adapter and durable journal.
Only poll, observe, closeAdmission, stop, start and openAdmission capabilities.
Before any mutation, validate bounded command shape and exact local machine identity.
Reject stale commands after a newer one has been accepted. Serialize local cycles.
For maintenance: close admission, observe again, wait if busy or unknown, stop only
when admission is closed and job idle, then observe. Never force stop or infer idle.
For enable: start, observe, open admission only after listener running; report what
is observed, not what was requested. No mutation retries on uncertain outcome;
next cycle reconciles observation first. Durable report outbox preserves report id
and content across restart/lost response, before accepting newer work. Acknowledged
reports clear the outbox only after exact matching receipt readback.
Transport/adapter errors yield sanitized typed failures, never raw exception text.
No production-ready native adapter is implied by passing synthetic tests.

## Acceptance

HTTP tests: exact workload audience and machine scope, no human/admin access,
missing bindings, revoked/replaced binding, CAS enrollment, duplicate receipt
preservation, changed duplicate, stale intent, invalid timestamps, unknown/stale
freshness and original receipt times across restart.
Controller public-interface tests: busy drain waits, unknown job never stops,
closed admission precedes stop, failed closure refuses stop, interrupted mutation
observes before retry, serialized cycles, stable report outbox across restart,
malformed commands, cross-machine commands and sanitized errors.

## Live enrollment gate

Confirm PC OS, Mac architecture, service ownership, runner IDs and allowed trusted
workflows. Qualify native adapters on a disposable runner before installing on the
personal machines. Never execute untrusted fork code. Existing CI routing and
production remain unchanged. Real evidence must include busy drain, idle resume,
lost acknowledgement and failed heartbeat; a fixture is not a live receipt.
