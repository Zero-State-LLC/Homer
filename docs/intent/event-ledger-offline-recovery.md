# Intent — Event Ledger offline recovery

Author: Codex for Fry (Zer0StateFry)
Date: 2026-11-30
Status: Stage 0 draft for human review
Product: Homer (`Zero-State-LLC/Homer`)
Issue: [#124](https://github.com/Zero-State-LLC/Homer/issues/124)

## Problem

The Event Ledger retains Activity Events and Corrections in one append-only,
hash-chained sequence. Recovery must preserve the original entries and
Provenance so Projections can be rebuilt at the recovered checkpoint.
[Event Ledger terminology](../../CONTEXT.md?plain=1#L29-L53) · [Projection](../../CONTEXT.md?plain=1#L199-L206)

The v1 archive refuses histories above 1,000 entries or 4 MiB of canonical
archive JSON. The managed Workflow saves a single JSON object to private
R2. Its runner exports from the source before
looking for a stored backup and reads the source again after verifying the
target. Its Workflow requires a source binding in both modes, so a saved
archive alone cannot drive that Workflow during a source outage.
[v1 archive](../../packages/event-ledger/src/archive.ts#L5-L12) · [Bounded export and restore](../../packages/event-ledger/src/ledger-object.ts#L171-L195) · [Runner](../../packages/event-ledger/src/recovery-runner.ts#L43-L81) · [Workflow gate](../../packages/event-ledger/src/recovery-workflow.ts#L18-L25) · [R2 archive adapter](../../packages/event-ledger/src/recovery-workflow.ts#L38-L50)

## Proposed outcome

An authorized operator can create and verify a paged Event Ledger backup of
one fixed checkpoint and recover it into an isolated Durable Object when
the live source is unavailable. The operator can see the age of the last
verified backup, how far it trails the source, and whether a restore from
that backup has been verified.

Scope covers the Event Ledger package and its recovery spec and runbook.
The existing v1 archive and its ceiling tests remain in force. The paged
backup has its own format version. Restore evidence applies to the recovered
Event Ledger checkpoint.
[Current archive workflow](../../specs/event-ledger/spec.md?plain=1#L74-L112) · [Runbook scope](../../docs/deployment/event-ledger-recovery.md?plain=1#L49-L66)

## Affected users / systems

- Authorized recovery operators create, inspect and verify backups and
  restore a fixed checkpoint during a source outage.
- The Event Ledger package owns the recovery workflows. They use private
  backup storage and an isolated recovery Durable Object. The recovery spec
  and runbook record the contracts and drill procedure.

## Constraints

Product-true locks (do not reopen in implement):

- Keep v1 archive behavior and the 1,000-entry and 4 MiB ceiling tests.
- Preserve the exact append-only sequence and original Provenance at the
  trusted checkpoint. Use immutable, create-only pages and commit the
  manifest last, then verify it by readback.
- Retain the expected head and manifest digest independently of the source
  and backup bucket. Restore and verify in isolation with source access
  disabled.

Non-goals:

- Production cutover or repointing Collectors and Projections.
- Backup scheduling policy.

## Back up one checkpoint

- Record the verified source identity and expected head sequence and entry
  digest in separately trusted private evidence. A null head represents an
  empty Event Ledger. Bind each export and resume attempt to this source,
  checkpoint and backup format.
- Export bounded pages through that head in ledger sequence, starting at 1.
  Use deterministic page boundaries and encoding for a given checkpoint and
  format. A later append, including a Correction, stays beyond that prefix.
  Retain every complete entry with its original payload, Provenance,
  sequence, entry type, previous digest, entry digest and comparison digest.
- Check storage metadata, sequence continuity and entry digests, including
  each page's link to the preceding page and the final match to the trusted
  head. Bound page bytes, entries and work per step. A valid entry at the
  existing payload limit must fit the selected page format.
- Confirm each page's exact stored bytes before advancing the durable
  checkpoint. After a restart or lost acknowledgement, reconcile the last
  attempted page against its expected range and digest. Reuse an identical
  durable page, resume from the next sequence in the verified contiguous
  prefix, and refuse conflicting bytes, missing ranges or overlaps in the
  recorded progress. Selecting a different head starts a separate backup.
- Bind the format version, source checkpoint, total entry count and ordered
  page identities, sequence ranges, byte lengths and SHA-256 digests in a
  deterministic manifest. Each page digest covers the exact stored bytes.
  The independently retained expected manifest digest covers the entire
  manifest as stored.
- Write pages with create-only semantics. After every referenced page is
  durable and verified, conditionally create the immutable manifest as the
  last backup object. If another attempt already created it, accept an
  exact match and refuse any mismatch. Verify the committed manifest by
  reading it back. Only select backups with a verified committed manifest
  and a matching independent recovery record.
- Keep the expected head and manifest digest in private recovery evidence
  available to an authorized operator independently of both the backup
  bucket and the source. A crash before manifest commit leaves no selectable
  backup. A committed manifest without its independent record is unusable.

A bounded history read is already available internally. It accumulates and
validates a requested prefix for a caller. The backup workflow needs its
own durable progress and commit evidence.
[History reader](../../packages/event-ledger/src/client.ts#L28-L55)

## Restore with source access disabled

- Accept only the selected private backup, its independent recovery record,
  and a Durable Object in a separate recovery namespace. Start the drill
  with the source binding removed and prove both restore and verify succeed
  without access to the live object. Require an explicit management
  invocation and dedicated restore authorization. Keep the runner disabled
  by default.
- Match the manifest to the independently retained digest and head. Verify
  supported formats, exact page bytes, ordered coverage, entry counts,
  entry and comparison digests, uniqueness and Correction targets. Keep
  import progress private until full verification succeeds. Reject incomplete, malformed,
  mismatched or corrupt backups without exposing a partial history.
- Start with an empty isolated target. Bind durable progress to the backup
  identity, trusted head and destination. Commit each import page and its
  checkpoint together. A retry after an interruption can continue from a
  verified matching prefix owned by that import. Reconcile an uncertain
  commit by reading the target and comparing it to the backup.
  An exact completed match returns verification evidence. A different
  occupied target is refused. Keep ordinary appends out of the target during
  import and preserve the append-only history of every target.

  For the paged format, resumable isolated import and source-disabled execution
  replace two v1-only guarantees (single-transaction empty-on-failure restore
  and the live-source-unchanged check); v1 archives retain both.
- Reopen the completed target. Compare its complete canonical entries,
  count, sequence, digest chain and head with the committed backup and the
  independent checkpoint. Verify mode is read-only. It requires a complete
  matching target and reports an incomplete import as such.
- Use a synthetic restored ledger to replay supersession, retraction and a
  superseding Correction that restores a retracted event in sequence, then
  check the expected Projection.
  Check that identical retries of Activity Events and Corrections return
  their original Duplicate receipts, changed observed content gives
  Conflict, and both outcomes leave the head alone. A distinct next append
  must continue the restored sequence and digest chain. Use read-only
  checks on recovered real history.
  [Append and Correction semantics](../../specs/event-ledger/spec.md?plain=1#L20-L54) · [Existing restore checks](../../docs/deployment/event-ledger-recovery.md?plain=1#L35-L55)

## Backup and restore evidence

- Record the last verified durable backup time, checkpoint, entry count and
  manifest reference. Report backup age from that time. Failed, interrupted
  and unverified attempts leave the successful timestamp and checkpoint alone.
- Record the last failed attempt and a stable reason code. Track the last
  independently verified restore separately, with its checkpoint and time.
- Report head lag in entries against a fresh, comparable live source head
  on the same verified chain and show the head read time. Distinguish never
  backed up, a stale or missing head read, and a source identity or chain
  mismatch. An unknown lag remains unknown. Offline verification does not
  depend on this measurement.
- Limit operational output to recovery metadata and outcomes. Keep raw
  history, account data, private payloads and credentials in authorized
  private storage, outside logs, Workflow outputs and review evidence.
  [Runbook evidence boundary](../../docs/deployment/event-ledger-recovery.md?plain=1#L35-L41)

## Acceptance evidence

| Scenario | Observable result |
| --- | --- |
| One synthetic history exceeds 1,000 entries while staying within 4 MiB. Another exceeds 4 MiB with at most 1,000 entries. | Each paged backup restores with the exact retained head and entries. The v1 ceiling tests still require oversized v1 archives to fail. |
| Repeat export at the same head while new entries arrive. Interrupt after a page write and before progress is saved. | The completed exports have identical page bytes and ranges. Resume covers the original prefix exactly once. |
| Interrupt before manifest creation and race two commit attempts. | The unfinished export is unselectable. A matching winner is recognized after readback. A conflicting candidate is refused. |
| Remove, reorder, duplicate or modify a page. Supply a wrong manifest digest or head. | Verification refuses each candidate and never declares the target usable. |
| Remove the source binding. Interrupt import and retry, then lose the final acknowledgement. Try an unrelated occupied target and run read-only verification. | A matching import makes safe progress or returns the verified result. Other occupied targets are refused. Verify neither creates nor repairs. |
| Reopen a synthetic restored object and replay a Correction sequence. Retry Activity Events and Corrections, then append a distinct entry. | Full history and Projection match the checkpoint. Duplicate and Conflict leave the head intact. The new entry continues the chain. |
| Fail a backup attempt and then lose access to the live source. | Backup age continues from the last durable success. Head lag becomes unknown when the head read is unavailable or stale. Restore evidence remains separately visible. |

## Open questions for /grill-with-docs

| Question | Proposed default | Alternative to grill |
| --- | --- | --- |
| How should the format bound pages and manifest reads? | Choose deterministic entry and byte budgets within platform limits and prove a largest valid entry fits. | Use a bounded manifest index if a flat list of page descriptors cannot be handled safely. |
| What can a retry trust after lost acknowledgement? | Reconcile committed page and target progress by exact identity, range and digest before continuing. | Restart an interrupted import in a fresh isolated target when its ownership or progress cannot be established. |
| Where should independent recovery evidence live? | Use a separately authorized private operator record retrievable with the source unavailable. | Use a signed recovery record under a separately controlled trust key. |
| When should backup age and head lag prompt action? | Expose both measurements and their freshness. Review operator-owned thresholds and the failure response. | Start with age and lag in drill receipts, then add alerting once there is an agreed operating policy. |

## Claims

| Claim | Label |
| --- | --- |
| The v1 archive caps canonical JSON at 4 MiB and history at 1,000 entries. | Verified at `fbe8984` in the [archive limits](../../packages/event-ledger/src/archive.ts#L5-L12) and [ceiling tests](../../packages/event-ledger/test/archive.test.ts#L289-L322). |
| The managed v1 workflow needs a live source binding for restore and verification. | Verified in the [runner](../../packages/event-ledger/src/recovery-runner.ts#L43-L81) and [workflow gate](../../packages/event-ledger/src/recovery-workflow.ts#L18-L25). |
| The v1 contract preserves an empty target on transaction failure and checks that source history is unchanged. | Verified in the [v1 restore contract](../../specs/event-ledger/spec.md?plain=1#L95-L112). |
| Paged backup, isolated source-disabled restore and verification, and backup age and head lag reporting extend the current workflow. | Draft intent. |

## Risk lines

[CONTRIBUTING.md](../../CONTRIBUTING.md?plain=1#L28-L46) asks for a line on each risk in the PR Summary.

- **Blast radius** — Event Ledger recovery RPC, private backup objects and isolated restore state within the Event Ledger package.
- **Rollback cost** — Disable the maintenance path or revert its deployment while preserving source history, recovered history and committed backups. Committed backups require a compatible reader. The isolated append-only import is a durable write that a revert cannot undo.
- **Error detection** — Stable refusal reasons, verified backup and restore receipts, age and lag signals, and failure-injection tests at page write, manifest commit and restore acknowledgement.
- **Proof for a screen** — The change concerns recovery operations. Attach recovery drill evidence from the reviewed head.

## Next

After human acceptance, use /grill-with-docs to resolve the open questions.
Extend the Event Ledger spec's Workflows section with the paged backup and
source-disabled restore contracts and update its recovery runbook. Hand
planning and tasks to FORGE after spec review.
[Order of work](../../CONTRIBUTING.md?plain=1#L3-L19)
