# Intent — Durable Object recovery beyond the Event Ledger

Author: Zer0StateFry
Date: 2026-11-30
Status: Stage 0 draft for human review
Product: Homer (`Zero-State-LLC/Homer`)
Sequenced after: [#126](https://github.com/Zero-State-LLC/Homer/pull/126) (Event Ledger offline recovery, issue [#124](https://github.com/Zero-State-LLC/Homer/issues/124))
Related: [#125](https://github.com/Zero-State-LLC/Homer/pull/125) (separate authorization for restore and enrollment paths)

This file is a proto-spec. It comes **before** specify. It authorizes no code,
no binding, no bucket and no deployment.

## Problem / why now

Homer keeps durable state in five SQLite Durable Objects. #126 proposes
recovery, with the live source unavailable, for one of them: the Event Ledger.
Its scope is the Event Ledger package only. The other four hold state that the
Event Ledger does not contain and cannot rebuild.

| Owning store | What it holds | Recovery path today |
| --- | --- | --- |
| Runner fleet state | Runner configuration history, operation history, controller and Fleet Collector bindings, controller report and Fleet Report receipts; beside them, Fleet Report reservations, the latest fleet snapshot and held diagnostics | None |
| Buzz channel allowlist | Immutable, audited revisions of the reviewed channel list; an empty one at revision zero admits no channel | None |
| Workflow-job evidence | Immutable `workflow_job` observations and their receipts, behind the `JOB_EVIDENCE` binding; new rows are refused at 10,000 | None; the deployment guide says so |
| Repository mapping catalog | Revisions of Repository-to-Project mappings, with audit fields | A v1 archive, capped at 1,000 revisions and 768 KiB of encoded JSON, that restores into an isolated target. Its managed Workflow exports the live source before and after |

[Runner fleet store](../../packages/catalog-worker/src/runner-store.ts#L294-L887) · [Buzz channel store](../../packages/catalog-worker/src/buzz-store.ts#L10-L63) · [Job evidence store](../../packages/intake-worker/src/job-evidence-store.ts#L83-L217) · ["no archive or restore path yet"](../../docs/deployment/intake.md?plain=1#L157-L159) · [Catalog archive](../../packages/catalog-worker/src/archive.ts#L50-L75) · [Catalog restore](../../packages/catalog-worker/src/store.ts#L69-L85) · [Catalog recovery runner](../../packages/catalog-worker/src/recovery-runner.ts#L30-L65)

So a restored Event Ledger comes back alone. Collection cannot resume
correctly without the mappings that admit Repositories, the bindings that
admit a controller or a Fleet Collector, the allowlist that admits a Buzz
channel, and the evidence that Job Attempt timing is built from. The Event
Ledger runbook already warns that the catalog is a separate recovery artifact
and that "restoring one does not restore the other."
[Runbook: reconcile and retain](../../docs/deployment/event-ledger-recovery.md?plain=1#L49-L64)

The three stores with no path are the urgent part: today their loss is
permanent at the application layer. The mapping catalog is included for one
gap only: its managed drill cannot run when its source is gone, which is the
case recovery exists for. Whether the hosting platform keeps its own backups
of these objects is unverified, and this intent does not rely on it.

**Proposed release condition.** This intent proposes that a first production
deploy wait for a recovery path for all five stores. That is a proposal for
Danny to accept or decline. It is not part of the Release Gate today. Without
it, a Release Gate can be met while no store has a qualified, source-absent
managed Workflow for recovery: one that restores and verifies with the source
binding absent and has passed a drill. By that measure coverage is 0 of 5 at
`fbe8984`, where the two managed recovery Workflows both refuse to run
without their source binding. It becomes 1 of 5 once #126 is built and
drilled, and 5 of 5 once this intent is too. Those counts are a plan,
conditional on implementation and drills. They are not a measurement.
[Event Ledger Workflow gate](../../packages/event-ledger/src/recovery-workflow.ts#L19-L25) · [Catalog Workflow gate](../../packages/catalog-worker/src/recovery-workflow.ts#L14-L20)

## Proposed outcome

Observable done, once a later accepted spec is built:

- **Each owning store has an offline backup.** An authorized operator can
  back up one fixed checkpoint of each of the four stores to private R2 and
  verify it by reading it back.
- **Restore without the source.** Each backup restores into an empty Durable
  Object in a separate recovery namespace, with the source binding removed, and
  verifies against an expected checkpoint and digest retained independently of
  both the source and the bucket.
- **An interrupted restore can finish.** A restore stopped part-way continues
  from the verified part that same import wrote. It does not need a new empty
  target, and no one else can use the target meanwhile.
- **One evidence model.** Each store reports the same things #126 defines for
  the Event Ledger: the age of its last verified backup, how far that backup
  trails the live store, the last failed attempt, and when a restore from it
  was last verified. Unknown stays unknown.
- **The whole store, as it was.** Every table of a store is backed up at one
  checkpoint and restored unchanged: revisions and audit fields, bindings and
  enrollment decisions, receipts, and also reservations, held diagnostics and
  the latest fleet snapshot. Each store then answers a repeated or changed
  delivery exactly as the source would have at that checkpoint, including the
  binding checks it makes first.
- **A compatible set.** A recovery drill names the checkpoint of each store
  and of the Event Ledger together, and shows by a stated rule that the five
  can be used together, or reports that they cannot.

## Affected users / systems

- Users: authorized recovery operators; whoever signs the Release Gate.
- Systems: `packages/catalog-worker` (three stores), `packages/intake-worker`
  (one store), their recovery Workers, private R2 backup storage,
  [`specs/catalog-worker/spec.md`](../../specs/catalog-worker/spec.md#catalog-recovery-contract),
  the runner and intake specs, and the deployment guides.

Stores are named here by the state they hold. Class and file names are listed
once, under Claims, because an open refactor may move them.

## Constraints

Product-true locks (do not reopen in implement). These are the invariants.
Each carries a stable label, C1 to C19. The rest of this file refers to a
constraint by its label.

### Backup and restore, on #126's model

- **C1 — After #126, on its rules.** This stream starts when #126 is
  accepted. It reuses that intent's rules instead of inventing a second set:
  create-only backup objects, a manifest committed last and verified by
  readback, an independently retained expected checkpoint and digest,
  restore into an isolated target, read-only verify, a recovery Worker that
  is disabled by default and needs an explicit management invocation, and
  separate backup age, lag and restore-verified evidence.
- **C2 — The source is never written.** Backup reads the source. Restore and
  verify run with the source binding absent.
- **C3 — Append-only stays append-only.** Stores whose history is immutable
  are restored with their original rows, order, revisions, audit fields and
  receipts. A restore never recasts history as the operator's new writes.
- **C4 — Start empty; resume only your own import.** A restore starts with
  an empty isolated target. Its durable progress is bound to four things:
  the source identity, the backup format version, the backup identity (its
  committed manifest) and the target. An uncertain commit is settled by
  reading the target and comparing it with the backup. What can be resumed
  depends on the format:
  - **Paged formats.** Each imported page and its progress commit together,
    in one transaction. After an interruption, a repeated attempt with the
    same four values continues from the verified matching part that import
    wrote.
  - **Whole-archive formats.** The mapping catalog's v1 format validates the
    whole archive and commits it in one transaction. Its target is empty or
    complete, never part-way, so there is no part to resume. An attempt
    interrupted before the commit starts again from the empty target.
- **C5 — Occupied targets.** An exact, complete match of the same backup
  returns its verification evidence. A verified matching part owned by the
  same import is resumed. Any other occupied target is refused. Nothing is
  overwritten or removed to make room, and a target that belongs to another
  backup, format, source or store is left untouched.
- **C6 — Partial targets stay isolated.** Until full verification succeeds,
  a target is reachable only by the import that owns it. No ordinary Worker
  binding, read audience or delivery path reaches it, and it accepts no
  ordinary writes. Verify is read-only, requires a complete matching target,
  and reports an incomplete import as incomplete.
- **C7 — Each format states its page limits.** Every new backup format sets
  a limit per page in entries and in bytes, and a valid row of the largest
  permitted size must fit one page. The job-evidence store's 10,000-row
  admission limit is a separate matter from any archive byte limit: neither
  implies the other.
- **C8 — Existing limits and refusals hold.** The mapping catalog's v1
  archive, its caps and its tests stay. So does its restore, which still
  refuses a target that holds any history. The exact-match answer in C5
  comes from the source-absent orchestration reading the target and
  comparing; it never calls that restore a second time. The job-evidence
  capacity ceiling stays fail-closed. A larger format gets its own version.
  [Mapping v1 restore contract](../../docs/deployment/cloudflare-catalog.md?plain=1#L191-L199)

### What a restore means

- **C9 — Faithful, not a repair.** A restore returns what the store held. It
  returns the job-evidence store's capacity ceiling and whatever was
  admitted, as admitted. It does not judge what was ingested, and it is no
  substitute for deduplication or retention.
- **C10 — Short-lived state is restored, not refreshed.** The next Fleet
  Report can replace the latest fleet snapshot. It cannot bring back the
  rest:
  - A Fleet Collector stops sending a held diagnostic once a Fleet Report
    carrying it is acknowledged. The store keeps each occurrence apart from
    the snapshot, for its one Alert. Those rows are restored.
  - An unexpired reservation decides whether changed content under a
    reserved report identifier is refused, and counts toward the rate limit.
    Those rows are restored.
  - Expiry and retention keep using the stored times against the current
    time. A restore renews nothing and re-stamps nothing.

  If the spec instead excludes any of these tables, it must take the backup
  from a quiescent store and state a tested rule that reconciles the
  difference.
  [Collector acknowledgement](../../packages/fleet-collector/src/report.ts#L74-L80) · [Held diagnostics](../../packages/catalog-worker/src/runner-store.ts#L783-L819) · [Reservation and admission](../../packages/catalog-worker/src/runner-store.ts#L693-L735)
- **C11 — Authorization is checked before any receipt, in today's order.**
  The two receipts are guarded differently, and a restore keeps both orders
  exactly:
  - **Controller report.** The current controller check for that Machine and
    principal runs first. A repeated report then returns its original
    receipt only when the stored Machine, principal and content match and
    the binding revision stored with it is still the current one. After the
    binding revision changes, the same report is refused.
  - **Fleet Report.** Admission first checks the current Fleet Collector
    binding: it is enabled, it names the same principal, and it covers every
    Machine in the report. Only then is the receipt looked up, by report
    identifier and digest. That lookup does not compare binding revisions.
    A later revision that keeps the principal enabled and still covers the
    report's Machines returns the stored receipt. One that disables the
    principal returns `forbidden`.

  A principal that is not currently authorized gets a refusal, never a
  stored receipt.
  [Controller receipt](../../packages/catalog-worker/src/runner-store.ts#L522-L539) · [Fleet Report admission](../../packages/catalog-worker/src/runner-store.ts#L677-L715)
- **C12 — Server history only.** Restored receipts are the server's record.
  They do not reconstruct what a Fleet Collector had acknowledged, what its
  queue lost, or where anything was delivered.
- **C13 — Authority is unchanged.** GitHub remains the Authority for Runner
  registration and jobs. Restoring Homer's stores restores Homer's
  Observations and decisions, not the Source System's facts.
  [Runner](../../CONTEXT.md?plain=1#L219-L221)

### The recovery set and who may act

- **C14 — Five valid checkpoints can still disagree.** Intake commits a
  Fleet Report's receipt only after that report's Activity Events are in the
  Event Ledger. A restored fleet store whose receipts run ahead of the
  restored Event Ledger is therefore not a state Homer was ever in. The spec
  lists each such ordering between stores and requires one of two things: a
  quiesced cut, where admission is paused while all five checkpoints are
  fixed, or correlation evidence that proves the same ordering for the
  checkpoints chosen. A set that fails the rule is reported as incompatible
  and is not usable, whatever each store reports alone.
  [Commit order](../../packages/intake-worker/src/fleet.ts#L95-L139)
- **C15 — After the checkpoint is unknown.** A backup taken without the
  source cannot list a revocation, binding change or allowlist change made
  after its checkpoint. That interval is unknown unless separate evidence
  covers it. A drill says so and never reports it as empty.
- **C16 — Trust roots need a fresh Human decision.** A restored target stays
  isolated. Before any cutover, which is separately authorized and outside
  this intent, a Human freshly authorizes each restored trust root:
  controller and Fleet Collector bindings, the Buzz channel allowlist and
  the Repository mappings. A restored decision is evidence of what was
  decided then, not authority now.
- **C17 — Recovery authority is separate.** Export and restore are reachable
  only through a recovery Worker under its own authorization, as #125
  proposes for restore and enrollment paths. Intake's delivery paths and the
  catalog read and admin audiences cannot invoke them.
- **C18 — Private in, allowlisted out.** Backups live in private storage
  with no public domain. Logs, Workflow outputs, issues, pull requests and
  receipts in the repository carry only fields on a stated allowlist: the
  store, the backup format version, checkpoints, counts, outcomes, reason
  codes, times and the compatibility result. No rows, no principal digests,
  no account identifiers, no hostnames, no credentials. Expected digests
  stay in the private recovery record.
- **C19 — Disabled by default.** Recovery Workers have no public route and
  no schedule, need an explicit management invocation, and are disabled
  again after a drill.

Non-goals:

- The Event Ledger's paged backup format or its restore. That is #126.
- Backup scheduling, retention periods, or RPO and RTO targets.
- Production cutover, or repointing a Worker binding at a restored object.
- Retention or deduplication of job evidence, or lifting its capacity ceiling.
- Changing which Worker binds which store. Any such change is #125's.
- Alert delivery history, which the Buzz Worker holds. It is out of scope
  here. This intent does not claim it can be rebuilt.
  [Alert delivery state](../../packages/buzz-collector/src/alerts.ts#L96-L105)
- Projection Checkpoints, which are derived from the Event Ledger.
- Relying on, or measuring, platform-level backups.

## Failure modes

| Failure | Required behavior |
| --- | --- |
| Source unavailable | Restore and verify succeed from the backup and the independent record alone. |
| Source advances during backup | The backup is of the fixed checkpoint, or the attempt is refused. It never mixes two states. |
| Backup object altered, missing, reordered or duplicated | Verification refuses it; the target is never declared usable. |
| Expected digest or checkpoint missing | The backup is unusable. A digest read from the bucket is not evidence. |
| Interrupted backup | No manifest, so nothing selectable. A repeated attempt reuses identical objects and refuses differing ones. |
| Restore of a paged format interrupted after some pages | A repeated attempt bound to the same source, format, backup and target continues from the verified part it owns. No page is imported twice and none is skipped. |
| Restore of a whole-archive format (mapping v1) interrupted before its one commit | The target is still empty. A repeated attempt restores the whole archive. There is no part to resume. |
| Final acknowledgement lost after a complete restore, in any format | A repeated attempt reads the target, finds an exact complete match and returns the verification evidence. It writes nothing. |
| Target holds a part written by another import, or any other state | Refused. Nothing is overwritten or removed, and that target is unchanged. |
| An ordinary read or delivery reaches a partial target | Refused. A partial target serves only its own import. |
| Store exceeds a format limit | Explicit refusal naming the limit, and the lag evidence shows the last recoverable checkpoint ageing. |
| Fleet store checkpoint holds a Fleet Report receipt that the restored Event Ledger does not cover | The drill reports the set as incompatible. It is not hidden by a per-store success. |
| A binding or allowlist entry was revoked after the checkpoint | The backup cannot show it. The drill reports the interval after the checkpoint as unknown, and C16 applies before any cutover. |
| A repeated delivery arrives from a principal that is not currently authorized | Refused by the authorization check, before any receipt is looked up. No stored receipt is returned. |

## Done when

- For each of the four stores, a synthetic history is backed up to private
  storage, the source binding is removed, and restore then verify both pass
  into an empty isolated target.
- The restored store re-exports to the exact canonical content of the backup,
  including after the object restarts.
- For each paged format, a restore stopped after some pages completes on a
  repeated attempt, with no page imported twice and none skipped.
- For the mapping catalog's v1 format, which commits the whole archive in one
  transaction, two cases replace the paged one. A restore interrupted before
  the commit leaves the target empty, and a repeated attempt restores the
  whole archive. A restore whose acknowledgement is lost after the commit is
  settled by reading the target: an exact complete match returns the
  verification evidence and nothing is written.
- For every format, a restore whose final acknowledgement was lost returns
  its evidence without a write. A second target that belongs to another
  backup is byte-identical before and after each of these cases.
- An ordinary read and an ordinary delivery against a partial target are both
  refused.
- Each new format's page limits in entries and bytes are tested at the limit
  and one past it, with a row of the largest permitted size.
- Runner fleet state: configuration, binding and operation revisions match.
  A repeated controller report returns its original receipt while the
  binding revision stored with it is current, and is refused after that
  revision changes.
- Runner fleet state, Fleet Report receipts, both outcomes on one restored
  store. A receipt is stored under Fleet Collector binding revision 1.
  Revision 2 adds a Machine to the same principal's set: the repeated Fleet
  Report still returns the stored receipt. Revision 3 disables that
  principal: the same Fleet Report gets `forbidden` and no receipt.
- Runner fleet state: a restored unexpired reservation still refuses changed
  content under its report identifier and still counts toward the rate limit;
  restored held diagnostics are still returned for Alerts inside their
  window, and lapse on the stored times.
- Buzz channel allowlist: the head revision and every earlier revision match,
  and a channel absent from the restored list is still refused.
- Workflow-job evidence: observation count and per-job history match, a
  repeated delivery returns its original receipt without adding a row, and a
  store restored at its ceiling still refuses a new row.
- Mapping catalog: the existing live-source drill still passes, and the new
  source-absent mode passes without it.
- A negative drill restores a fleet store holding a Fleet Report receipt ahead
  of the restored Event Ledger, and the set is reported incompatible.
- A drill's output marks the interval after each checkpoint as unknown, and
  the recorded cutover precondition names a fresh Human authorization for
  each trust root.
- A caller with only Intake's or a read audience's access cannot invoke
  export or restore.
- Each tampering case in the failure table is refused with a distinct reason
  code.
- Backup age, lag, last failed attempt and last verified restore are readable
  per store, and a failed attempt leaves the last success untouched.
- One drill receipt in `docs/receipts/` records the five checkpoints and the
  compatibility result, and a check refuses any field outside the allowlist.
- Existing tests for all four stores and the Event Ledger pass unchanged.

## Open questions for /grill-with-docs

| Question | Proposed default | Alternative to grill |
| --- | --- | --- |
| One spec or one per store? | One recovery contract, with a short section per owning store, so the evidence model cannot drift. | One issue and spec section per owning package, sharing a common module. |
| Order of work? | The three stores with no path first, smallest first: Buzz allowlist, runner fleet state, job evidence. Mapping catalog source-absent mode last. | Job evidence first, because it grows fastest. |
| How is lag measured for a revisioned store? | Revisions behind the live head. For receipts and evidence, rows behind. | Time since the newest row covered. |
| Does job evidence need paging on day one? | Yes: a store at its 10,000-row limit must fit the format, and no single-object byte limit has been shown to hold it. Reuse #126's page and manifest rules. | Back up only below a stated row count and refuse above it. |
| How is a compatible set established? | A quiesced cut: pause admission, fix all five checkpoints, resume. | Correlation evidence per ordering, so a drill needs no pause. |
| Where does the independent record live? | Wherever #126 settles for the Event Ledger; one place for all five. | A separate record per owning team. |
| Is short-lived state restored? | Yes, every table at the checkpoint, unchanged (C10). | Exclude the latest fleet snapshot only, with a quiescent backup and a tested reconciliation rule. |

## Claims

| Claim | Label |
| --- | --- |
| The catalog Worker declares `RunnerFleetObject`, `MappingCatalogObject` and `BuzzChannelCatalogObject`; intake declares `WorkflowJobEvidenceObject` behind `JOB_EVIDENCE`; the Event Ledger Worker declares the fifth class. | Verified at `fbe8984` in the [catalog Wrangler file](../../packages/catalog-worker/wrangler.jsonc#L16-L27), the [intake Wrangler file](../../packages/intake-worker/wrangler.jsonc#L18-L33) and the [Event Ledger Wrangler file](../../packages/event-ledger/wrangler.jsonc#L10-L14). Names may move; the stores do not. |
| Runner fleet state, the Buzz channel allowlist and job evidence have no export or restore method. | Verified by reading each complete class: [runner fleet](../../packages/catalog-worker/src/runner-store.ts#L294-L887), [Buzz channels](../../packages/catalog-worker/src/buzz-store.ts#L10-L63), [job evidence](../../packages/intake-worker/src/job-evidence-store.ts#L83-L217); and the [intake guide](../../docs/deployment/intake.md?plain=1#L157-L159). |
| Runner fleet state keeps reservations, the latest snapshot and held diagnostics beside its immutable history. | Verified in the [store tables](../../packages/catalog-worker/src/runner-store.ts#L294-L321). |
| A reservation refuses changed content and counts toward the rate limit; held diagnostics are kept apart from the snapshot for Alerts; a Fleet Collector drops a held diagnostic after acknowledgement. | Verified in [reservation and admission](../../packages/catalog-worker/src/runner-store.ts#L693-L735), [held diagnostics](../../packages/catalog-worker/src/runner-store.ts#L783-L819) and the [collector acknowledgement](../../packages/fleet-collector/src/report.ts#L74-L80). |
| A repeated controller report returns its receipt only when Machine, principal, binding revision and content match. | Verified in the [controller receipt](../../packages/catalog-worker/src/runner-store.ts#L522-L539). |
| Fleet Report admission checks the current binding (enabled, principal, Machines) and then looks the receipt up by report identifier and digest, without comparing binding revisions. | Verified in [Fleet Report admission](../../packages/catalog-worker/src/runner-store.ts#L677-L715). |
| Intake commits a Fleet Report receipt only after its Activity Events are in the Event Ledger. | Verified in the [commit order](../../packages/intake-worker/src/fleet.ts#L95-L139). |
| A repeated `workflow_job` delivery with the same payload digest returns its original receipt; new rows are refused at 10,000. | Verified in [admission](../../packages/intake-worker/src/job-evidence-store.ts#L109-L145) and the [limit](../../packages/intake-worker/src/job-evidence-store.ts#L29-L30). |
| The mapping catalog's v1 archive is capped at 1,000 revisions and 768 KiB and restores only into an empty target. | Verified in the [archive](../../packages/catalog-worker/src/archive.ts#L50-L75), the [limits](../../packages/catalog-worker/src/archive.ts#L3-L4), the [restore](../../packages/catalog-worker/src/store.ts#L69-L85) and the [recovery contract](../../specs/catalog-worker/spec.md#catalog-recovery-contract). |
| The catalog recovery Workflow refuses to run without a source binding and exports from the live source before and after. | Verified in the [Workflow gate](../../packages/catalog-worker/src/recovery-workflow.ts#L14-L20) and the [runner](../../packages/catalog-worker/src/recovery-runner.ts#L30-L65). |
| The Event Ledger recovery Workflow also refuses to run without a source binding, so no store has a source-absent managed Workflow at `fbe8984`. | Verified in the [Event Ledger Workflow gate](../../packages/event-ledger/src/recovery-workflow.ts#L19-L25). |
| The mapping catalog's v1 restore validates the whole archive and commits it in one transaction. | Verified in the [restore](../../packages/catalog-worker/src/store.ts#L69-L85) and the [catalog guide](../../docs/deployment/cloudflare-catalog.md?plain=1#L191-L199). |
| An empty Buzz channel allowlist admits no channel. | Verified in the [Buzz channel store](../../packages/catalog-worker/src/buzz-store.ts#L10-L63). |
| Catalog and Event Ledger are separate recovery artifacts. | Verified in the [Event Ledger runbook](../../docs/deployment/event-ledger-recovery.md?plain=1#L49-L64) and the [catalog guide](../../docs/deployment/cloudflare-catalog.md#catalog-archive-and-isolated-restore). |
| GitHub is the Authority for Runner registration and jobs. | Verified in the [glossary](../../CONTEXT.md?plain=1#L219-L221). |
| Orderings between stores other than the Fleet Report one. | Not enumerated here. The spec must list them from the code on its head. |
| Platform-level backups of these objects, and permanent loss in practice. | Unverified. Not relied on. |
| #126's rules: resumable import bound to backup, head and destination; page and progress committed together; backup age, lag, last failed attempt and restore-verified evidence. | Read on the pull request's head `562d8e4` on 2026-11-30; open, not accepted. This intent follows whatever is accepted there. |
| #125's separate authorization for restore and enrollment paths. | Read on the pull request's head `2bb4198` on 2026-11-30; open, not accepted. |

## Risk lines

[CONTRIBUTING.md](../../CONTRIBUTING.md#say-how-risky-the-change-is) asks for a line on each risk in the PR Summary.

- **Blast radius** — this pull request adds one Markdown file. The later
  implementation adds recovery methods to four stores, private backup objects
  and isolated restore state in two packages. It is near stored data and
  enrollment decisions.
- **Rollback cost** — the code is a two-way door: disable the recovery Workers
  or revert. Committed backups and an isolated import are durable writes that a
  revert does not undo, and a backup format version is a one-way door.
- **Error detection** — stable refusal reason codes, backup and restore
  receipts, age and lag evidence, the compatibility rule with its negative
  drill, and failure-injection tests at each write and acknowledgement.
- **Proof for a screen** — not applicable. Attach drill evidence from the
  reviewed head.

## Next

Wait for #126's acceptance. Then use /grill-with-docs on the open questions,
and specify the recovery contract with `## Workflows` in the owning specs,
re-verifying every class and file name on the current `main`. Do not implement
from this file alone.
[Order of work](../../CONTRIBUTING.md#order-of-work)
