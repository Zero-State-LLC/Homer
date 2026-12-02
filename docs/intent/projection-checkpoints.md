# Intent — Projection checkpoints

Author: Zer0StateFry
Date: 2026-11-30
Status: Stage 0 draft for human review
Product: Homer (`Zero-State-LLC/Homer`)
Related: [#127](https://github.com/Zero-State-LLC/Homer/issues/127) (boundary tests), [#118](https://github.com/Zero-State-LLC/Homer/pull/118) (read routes), [#125](https://github.com/Zero-State-LLC/Homer/pull/125) (per-consumer scopes), [#126](https://github.com/Zero-State-LLC/Homer/pull/126) (offline recovery)

This file is a proto-spec. It comes **before** specify. It authorizes no code,
no contract change and no deployment.

## Problem / why now

A Projection is a read view rebuilt deterministically from the Event Ledger.
Today every Activity Calendar read rebuilds it from sequence 1. The catalog
Worker captures the head, reads and verifies the complete prefix, applies
every Correction, and only then filters and buckets. To keep that work bounded
it refuses any Event Ledger whose head is above 2,000 entries with
`413 calendar_history_too_large`, before reading history.
[Projection](../../CONTEXT.md?plain=1#L201-L203) · [Calendar read](../../packages/catalog-worker/src/calendar.ts#L72-L103) · [2,001-entry test](../../packages/catalog-worker/test/calendar.test.ts#L141-L159)

The refusal is honest, and it is a wall. At entry 2,001 the Activity Calendar
stops answering for every day, including days it answered a minute earlier.
The implementation receipt already names the way out: "Larger deployments need
an indexed Projection checkpoint." Nothing specifies one.
[Calendar receipt](../../docs/receipts/calendar-runners-2026-11-21.md?plain=1#L9-L12)

Three facts make this the moment:

- The Event Ledger client pages its transport at 1,000 entries, yet still
  gathers the whole requested prefix into one array before verifying it. Paging
  the transport does not bound the read.
  [Ledger client](../../packages/event-ledger/src/client.ts#L28-L55) · [Page limit](../../packages/event-ledger/src/ledger-object.ts#L197-L215)
- #127 asks for tests that pin the ceiling at 2,000 entries and across the
  page boundary. They make the wall exact. They do not move it.
- #118 proposes Project Timeline and Knowledge Flag reads on the same capped
  full-prefix read, each with its own `413`. Those two reads inherit the
  ceiling. #118's Context Pin, identity resolution and routing policy reads
  have other sources; they are not under this ceiling and not in this intent.

## Proposed terms

For `CONTEXT.md`, when the spec is accepted. This intent does not change the
glossary.

**Projection Checkpoint**: Homer-owned, discardable state holding one
Projection's canonical folded state and its indexes through one Event Ledger
sequence. It is published as one verified generation. It owns no facts. Losing
it loses nothing but time.

**Checkpoint generation identity**: the values that name one generation: the
Event Ledger identity, the Projection, the fold version, the sequence, the
entry digest at that sequence, and the digest of the generation's own state
and indexes.

**Verified suffix read**: a bounded, read-only Event Ledger read of the
entries after a sequence, checked against a captured head. Defined in C2
under Constraints.

## Proposed outcome

Observable done, once a later accepted spec is built:

- **Reads past the ceiling.** Activity Calendar, Project Timeline and
  Knowledge Flag reads answer correctly with an Event Ledger head far above
  2,000 entries. Work per read and bytes per response are bounded by stated
  budgets, not by total history.
- **Incremental and verified.** A read starts from a Projection Checkpoint at
  sequence `S`, proves the generation belongs to this Event Ledger and is
  intact, reads only entries `S+1` through the captured head with a verified
  suffix read, and folds them in ledger sequence.
- **Same answer as a full rebuild.** Whenever a checkpoint read succeeds, its
  response equals, byte for byte, the response a fold from sequence 1 gives
  at the same head with identical inputs: the same request, fold version,
  Display Time Zone, `asOf`, Source Freshness checkpoints and verified
  completions. That includes each complete Activity Event the Activity
  Calendar returns today, with its subject, Actor reference and Provenance.
  Refusals are outside this equality: a checkpoint read answers where the
  full-prefix read refuses at 2,001 entries, and it may refuse on a budget.
  [Calendar output](../../packages/projections/src/index.ts#L46-L66)
- **Corrections still win.** A Correction after `S` that targets an Activity
  Event at or before `S` is applied. The generation keeps what is needed to
  check and apply it, keyed by Event Key, without reading the prefix again.
- **Indexed where the question is narrow.** A read for one day, one Project or
  one Actor touches the indexed part of the generation for that question, then
  loads the matching Activity Events within a budget. Bucketing by Display
  Time Zone still happens at read time over UTC instants.
- **Visible lag.** Every answer names the head it was computed at. An operator
  can see, per Projection, the generation's sequence, its distance from the
  head, its age, and the outcome of its last verification.

## Affected users / systems

- Users: people and Agents reading the Activity Calendar and Project Timeline;
  consumers of the Project Timeline and Knowledge Flag reads proposed in #118;
  operators watching checkpoint lag.
- Systems: `packages/projections` (fold functions gain an incremental form),
  `packages/catalog-worker` (read routes and the checkpoint writer),
  `packages/event-ledger` for one read-only client interface and no storage
  change, and [`specs/projections/spec.md`](../../specs/projections/spec.md).

## Constraints

Product-true locks (do not reopen in implement). These are the invariants.
Each carries a stable label, C1 to C15. The rest of this file refers to a
constraint by its label.

### The Event Ledger

- **C1 — Storage and appends do not change.** No change to entry format,
  digests, sequence numbering, append outcomes, Duplicate or Conflict
  semantics, or the v1 archive. No checkpoint, index or other derived state
  is stored in the Event Ledger object. Its package boundary stays closed:
  the only addition is the read interface in C2.
  [Integrity and reading](../../specs/event-ledger/spec.md?plain=1#L47-L54)
- **C2 — One verified suffix read.** The stored-entry read already accepts a
  starting sequence and returns at most 1,000 entries or 16 MiB of encoded
  entries. The public client accepts only `throughSequence`, gathers pages
  from sequence 1 and then verifies. The spec adds one bounded, read-only
  client interface, and nothing else:
  - **Fixed-size inputs.** The caller passes the head it captured at the
    start of the read, the sequence `S` to continue after, and the entry
    digest it holds for `S`.
  - **One page per call.** Each call returns one bounded page and a
    fixed-size continuation: the sequence reached and its entry digest. No
    call gathers the whole suffix.
  - **Equivalent checks.** Verification is equivalent to today's full-prefix
    check: contiguous sequence, supported format, each previous digest (the
    first one against the digest held for `S`, where today's check starts
    from null), each recomputed entry digest and comparison digest, payload
    validity, one Activity Event per Event Key, one use per Correction id,
    and each Correction's target identity. The last page must end at the
    captured head's sequence and digest.
  - **Verification state stays in checkpoint storage.** The last three checks
    need what today's check tracks: per Event Key, the original Activity
    Event's Event Key, Kind, Source System and source object id; and the set
    of Correction ids already used. That state grows with history. It lives
    in verified checkpoint storage as part of the generation (C10). It is
    never sent in a request or returned in a response, whole or in a part
    that grows with history.
  - **Bounded lookups.** The check reaches that state through a lookup the
    caller supplies: the original identity for one Event Key, and whether one
    Correction id is used. A page needs at most a fixed number of lookups for
    each entry in it. Every answer, including "absent", is verified against
    the generation's contents digest before use (C6). What one page adds is
    tracked for that page only, then written to the private next generation
    in the same transaction as the sequence reached (C7).
  - **Fixed byte budget.** The request bytes, response bytes and lookups of
    one call are bounded by its page, never by the number of entries before
    `S`. A one-entry suffix stays within the same fixed budget after 1,000
    entries as after 100,000.
  - **Grant.** The interface gives a consumer no append, no storage access
    and no unbounded history. It is granted per consumer. #125 proposes a
    bounded Event Ledger read for the catalog Worker and names the Activity
    Calendar Projection specifically. The Project Timeline and Knowledge Flag
    reads each still need an accepted grant before they use this interface.

  [Stored-entry read](../../packages/event-ledger/src/ledger-object.ts#L197-L215) · [Public client type](../../packages/event-ledger/src/types.ts#L31-L36) · [Verifier and fold](../../packages/event-ledger/src/history.ts#L7-L73) · [Correction target identity](../../packages/event-ledger/src/validation.ts#L68-L83)

### The generation

- **C3 — Projections own no facts.** A Projection Checkpoint is derived
  state. Deleting every generation and rebuilding yields the same answers.
- **C4 — One trusted writer.** Only the checkpoint writer in the Worker that
  owns the checkpoint storage writes a generation, and only from entries it
  has verified. Nothing from a request is written into one. No other Worker
  holds a binding to that storage.
- **C5 — Bound to the chain and the fold.** A generation is used only when
  its identity names this Event Ledger, this Projection and the current fold
  version, and the entry digest it names is the previous digest of entry
  `S+1`, or equals the captured head when `S` is the head. An empty Event
  Ledger has sequence 0 and a null digest. A generation for another chain or
  an older fold is never used.
- **C6 — Bound to its own contents.** The entry digest covers the entry and
  its predecessors. It covers neither folded state nor indexes, so a damaged
  index can omit an Activity Event while the chain still verifies. The
  generation therefore carries a digest over the canonical encoding of its
  folded state, its verification state and every index. Each part a read
  uses is verified against that digest before use, including that an index
  is complete for the range it answers. A mismatch discards the generation.
  This check has a stated reach:
  - It detects damage after writing: a row or an index that no longer matches
    the digest it was published under.
  - It does not detect a faulty writer or fold. A faulty fold can write a
    wrong row together with a digest that matches it. Equality against an
    independent rebuild from sequence 1 is the check for that case.
  - It does not defend against a party able to write checkpoint storage and
    recompute digests. C4 limits who can write.

  [Digest preimage](../../packages/event-ledger/src/canonical.ts#L61-L68)
- **C7 — Private until verified, then published at once.** A rebuild or an
  advance prepares the next generation where no read can see it. After its
  chain position, fold version and contents digest are verified, one atomic
  step makes it the current generation. A read sees the whole previous
  generation or the whole next one, never a mixture.
- **C8 — Compare the whole identity.** Publication succeeds only if the
  current generation identity is still the one the writer started from.
  Comparing the sequence alone is not enough. A writer that loses discards
  its work or starts again from the winner.

### Reads

- **C9 — Ledger order decides.** Entries fold in ledger sequence.
  `occurredAt` is for display only. Corrections apply before any filter or
  bucket. Storage and indexes use UTC instants; the Display Time Zone is
  applied at read time.
- **C10 — Ledger-derived state only, inside each Projection's boundary.** A
  generation holds three things and nothing else:
  - **Folded state.** Per Event Key, the effective Activity Event the fold
    yields today, cut down to the fields that Projection's route may return,
    or the fact that it is retracted.
  - **Verification state.** A private verification index, keyed by Event
    Key, holding the identity values C2 names and nothing else: the original
    Kind, Source System and `sourceObjectId`, and the Correction ids already
    used. It is not a Projection row. Only C2's lookups read it, and only to
    compare for equality. It is never projected, indexed for query, or
    returned in any HTTP or MCP response, error or continuation.
  - **Indexes.** Locators only: Event Keys, UTC instants, and Project and
    Actor identifiers.

  The checkpoint writer applies the Projection's content boundary **before
  anything is written to checkpoint storage**, private or published. For the
  Activity Calendar the boundary is the complete Activity Event it returns
  today. For the Knowledge Flag read it is the view #118 defines, which
  carries a flag's link and never its text. The spec lists every stored
  field for each Projection. Every folded-state and index field, which is
  every field a query can reach, is shown to be inside that boundary. The
  private verification index is the one stated allowance outside it: #118's
  Flags view does not carry `sourceObjectId`, and a Correction that
  supersedes a flag is checked against the original's. For each of its
  fields the spec shows that C2 needs it, and stores either the ledger's own
  value or a commitment keyed per generation that supports the same equality
  check. Two flags that differ only in `sourceObjectId` have identical
  projected rows and still get the correct, different answers to the same
  superseding Correction.
  `asOf`, Source Freshness checkpoints and verified completions are never
  stored. They are supplied and evaluated at read time, as today.
  [Timeline inputs](../../packages/projections/src/index.ts#L143-L150) · [Projection contract](../../specs/projections/spec.md?plain=1#L19-L51)
- **C11 — No wider content, no wider audience.** A generation holds nothing
  the Event Ledger does not already hold: no One Mind content, no
  credentials. Its links and identifiers stay untrusted input. The content
  boundary is enforced twice: by the writer before persistence (C10), and by
  each route before it responds. The private verification index (C10) is
  outside every route's reach, the Knowledge Flag HTTP and MCP reads
  included. A route returns no field it does not return
  today. That includes the Knowledge Flag read, which carries a flag's link
  and never its text. Reads stay behind the existing read audience.
  [Access gate](../../packages/catalog-worker/src/index.ts#L100-L125)
- **C12 — Three budgets.** Each read has a stated limit on suffix work
  (entries, bytes and lookups per step), on Activity Events loaded from the
  generation (count and bytes), and on response bytes. The 2,000-entry gate
  bounds the response today only by accident; the spec states the limit. One
  crowded day can exceed it and is refused whole.
- **C13 — Never a partial success.** A read that cannot finish within a
  budget, or that finds the generation still building, is a refusal. It is
  never a truncated result shaped like a complete one.
- **C14 — The success contract does not move.** Today's success response and
  #118's keep their shape and meaning, with no new required field. Building,
  incomplete and over-budget answers use a non-success status and the
  existing error shape with a stable code, so a client written for today's
  contract cannot read one as an answer. An integrity failure keeps the
  status existing clients already receive for it; operators get the distinct
  reason code.
- **C15 — Existing refusals stay until replaced.** The `413` at 2,001
  entries and the tests #127 asks for hold for the full-prefix reader. The
  spec that replaces that reader changes its tests in the same pull request,
  with a reason, never by loosening an assertion.

Non-goals:

- Event Ledger entry format, paged backup, restore or backup evidence. Those
  belong to #126 and its issue #124.
- New routes, the Company SDK, MCP or any contract in #118. This intent
  changes how the Project Timeline and Knowledge Flag reads are served, not
  which reads exist.
- #118's Context Pin, identity resolution and routing policy reads.
- Which Worker may call which Event Ledger operation. That is #125's; C2
  follows whatever is accepted there.
- Operator screens, Alerts for checkpoint lag, or thresholds for them.
- Runner timing, fleet status and Alert Projections. They are fed by other
  stores and are out of scope.
- A general query language, cross-ledger joins or caching of rendered output.
- Retention, pruning or compaction of the Event Ledger.

## Failure modes

| Failure | Required behavior |
| --- | --- |
| No generation exists | Rebuild from sequence 1 in bounded, resumable steps, in private. Reads are refused as building, with progress, never answered as empty. |
| Named entry digest does not match the chain | Discard the generation, record a reason code, rebuild. Never serve from it. |
| Fold version changed | Refuse older generations and rebuild; old and new are never mixed in one answer. |
| Folded state or an index is damaged while the ledger anchor still matches | The contents check fails for the part read. Discard, record a distinct reason code, rebuild. |
| Suffix fails verification | Surface an integrity failure, as the full-prefix reader does today. Nothing is published. |
| A budget runs out while catching up | Refuse as incomplete, naming the sequence reached and the head. Verified progress is kept in private. |
| Matching Activity Events exceed the load or response budget | Refuse as over budget. No shortened list is returned. |
| Two writers advance or rebuild one Projection | One publication wins on the whole generation identity. The other discards or starts from the winner. No read sees a mixture. |
| Correction targets an Event Key the verification state cannot resolve | Treat as generation corruption: discard and rebuild. Never drop the Correction. |
| Head moves during a read | The answer is for the head captured at the start and says so. |
| Event Ledger is empty | The generation at sequence 0 answers `empty`, as today. |
| Event Ledger restored from a backup: same chain, shorter chain, or another chain | A generation is used only if C5 holds against the restored chain at its sequence. One ahead of the restored head, or naming another chain, is discarded and rebuilt. |
| Checkpoint storage is unavailable | The read fails closed with a stable reason code. It does not fall through to an unbounded full read. |
| A field outside a Projection's content boundary reaches the checkpoint writer | The writer removes it before anything is written. It is in no private or published generation and in no response. |
| A fold fault writes a wrong row with a matching digest | The contents check passes. Comparison with an independent rebuild fails, and the generation is discarded and rebuilt. |

## Done when

- A synthetic Event Ledger of at least 10,000 entries serves an Activity
  Calendar day read, a Project Timeline read and a Knowledge Flag read, each
  within the stated budgets.
- For synthetic histories at 0, 1,999, 2,000, 2,001 and 10,000 entries, each
  successful response equals, byte for byte, the fold from sequence 1 at the
  same head with identical inputs, including subject, Actor reference and
  Provenance. The reference is the fold run in the test, because the
  full-prefix route refuses the two largest histories.
- A verified suffix read of one entry, a Correction that targets an early
  Activity Event, runs against prefixes of 1,000, 10,000 and 100,000
  entries. Request bytes, response bytes and lookups each stay within one
  fixed budget, the same for all three prefixes. So does the write that
  commits that page's progress.
- A retraction after the checkpoint removes an earlier Activity Event from its
  day. A supersession after the checkpoint moves one into, or out of, the
  requested day.
- A superseding Correction that restores a retracted Activity Event across
  the checkpoint gives the same result as a full rebuild. So does a second
  supersession of an event first superseded before the checkpoint.
- A Correction after the checkpoint with a reused Correction id, or with a
  replacement that changes the source identity of an event before the
  checkpoint, is refused exactly as the full-prefix check refuses it.
- An altered entry digest, a generation from another chain and a stale fold
  version are each refused and rebuilt, with a distinct reason code.
- With the ledger anchor unchanged: a removed index row, an altered stored
  Activity Event and an altered verification-state row are each detected, and
  none reaches a response.
- A test fold that writes one wrong row with a matching digest passes the
  contents check and fails equality against an independent rebuild.
- A negative test puts a synthetic marker in a field outside the Knowledge
  Flag boundary: the flag's text. The marker is in no row of a private or
  published Knowledge Flag generation, and in no response.
- An empty Event Ledger, and a restored one that is shorter than, equal to and
  different from the chain a generation names, each give the full-rebuild
  answer.
- Two concurrent rebuilds, and an advance racing a rebuild, publish exactly
  one generation; an interrupted one resumes without folding an entry twice
  or skipping one, and is never visible before publication.
- The same generation answers a Project Timeline read correctly for two
  different `asOf` instants, Source Freshness checkpoints and sets of verified
  completions, and is unchanged afterwards.
- One request gives the same buckets from a checkpoint as from a full rebuild
  in UTC and in a Display Time Zone that moves events across midnight.
- A suffix over budget, and a single day whose events exceed the response
  budget, are each refused. Neither parses as a complete answer under the
  existing response schema, and a client for today's contract treats both as
  failures.
- A caller outside the existing read audience is refused before any
  checkpoint read.
- Deleting every generation changes no answer.
- Generation sequence, lag in entries, age and last verification outcome are
  readable by an operator behind the existing read audience.
- The Event Ledger's stored format, append behavior and v1 archive tests,
  including the ceiling tests, pass unchanged. The new read interface has its
  own tests.

## Open questions for /grill-with-docs

| Question | Proposed default | Alternative to grill |
| --- | --- | --- |
| Where does a generation live? | SQLite storage owned by the catalog Worker, in a namespace separate from the Event Ledger. | A separate Worker that owns checkpoint storage and serves the reads. Storing it in the Event Ledger object is ruled out by C1. |
| One checkpoint or one per Projection? | One per Projection and fold version, so each advances and fails alone. | One shared effective-history generation that every Projection reads from. C10 allows it only if every stored field is inside every reading Projection's boundary. |
| How are contents verified per read? | Segment digests bound into the generation digest, so a narrow read verifies only the segments it touches. | Verify the whole generation at publication and on each cold start; refuse above a size where that exceeds the budget. |
| Who advances it? | The read path, within its budget, plus an explicit maintenance invocation to catch up. | A scheduled advance, once an operating policy exists. |
| What are the budgets? | Entry and byte limits per step and per response, chosen within platform limits and proven with the largest valid entry. | A time budget measured per request. |
| Which status and codes signal building, incomplete and over budget? | `503` with a stable code for building and incomplete; `413` with a route-specific code for over budget, as the existing refusal does. | New codes agreed with #118's clients before they ship. |
| What happens to the `413` at 2,001? | It stays for the full-prefix reader and is retired route by route as each read moves. | Raise the number first as a stopgap. Not recommended: it moves the wall without removing it. |
| When is a generation compared with an independent rebuild? | In the tests for every fold version, and on an explicit maintenance invocation that rebuilds in private and compares before anything is discarded. | A scheduled, sampled comparison, once an operating policy exists. |
| Is a checkpoint backed up? | No. It is rebuilt. Recovery evidence for it is rebuild time. | Include it in a later recovery intent if rebuild time proves too long. |

## Claims

| Claim | Label |
| --- | --- |
| The Activity Calendar captures the head, refuses above 2,000 entries with `413` before reading history, verifies the complete prefix, applies Corrections, then filters and buckets. Its other failures are one generic `503`. | Verified at `fbe8984` in the [Calendar read](../../packages/catalog-worker/src/calendar.ts#L72-L103) and its [test](../../packages/catalog-worker/test/calendar.test.ts#L141-L159). |
| The stored-entry read accepts a starting sequence; one page is at most 1,000 entries or 16 MiB. The public client accepts only `throughSequence` and gathers from sequence 1 before verifying. | Verified in the [stored-entry read](../../packages/event-ledger/src/ledger-object.ts#L197-L215), the [client](../../packages/event-ledger/src/client.ts#L28-L55) and the [public type](../../packages/event-ledger/src/types.ts#L31-L36). |
| The verifier starts from a null previous digest and tracks original Activity Events by Event Key and used Correction ids. | Verified in the [verifier and fold](../../packages/event-ledger/src/history.ts#L7-L73). |
| The entry digest covers format version, sequence, entry type, previous digest and payload, and nothing outside the entry. | Verified in the [digest preimage](../../packages/event-ledger/src/canonical.ts#L61-L68). |
| The Activity Calendar returns complete Activity Events; the Project Timeline also takes `asOf`, Source Freshness checkpoints and verified completions. | Verified in the [Calendar output](../../packages/projections/src/index.ts#L46-L66) and the [Timeline inputs](../../packages/projections/src/index.ts#L143-L150). |
| The Projection spec applies Corrections first and rebuilds the whole result. | Verified in [Requirements and contracts](../../specs/projections/spec.md#requirements-and-contracts) and [Journeys and workflows](../../specs/projections/spec.md#journeys-and-workflows). |
| An indexed Projection checkpoint is the recorded follow-up to the ceiling. | Verified in the [Calendar receipt](../../docs/receipts/calendar-runners-2026-11-21.md?plain=1#L9-L12). |
| In #118, only the Project Timeline and Knowledge Flag reads call the capped full-prefix read. | Read on the pull request's head `e9a9060` on 2026-11-30; re-verify on its final head before specifying. |
| #125 proposes that the catalog Worker read only the bounded Event Ledger data the Activity Calendar Projection needs. It names no scope for the Project Timeline or Knowledge Flag reads. | Read on the pull request's head `2bb4198` on 2026-11-30; open, not accepted. |
| Projection Checkpoints, the verified suffix read, generation identity, budgets and lag evidence. | Draft intent. |

## Risk lines

[CONTRIBUTING.md](../../CONTRIBUTING.md#say-how-risky-the-change-is) asks for a line on each risk in the PR Summary.

- **Blast radius** — this pull request adds one Markdown file. The later
  implementation touches `packages/projections`, the catalog Worker's read
  routes, new Homer-owned checkpoint storage, and one read-only client
  interface in `packages/event-ledger`. It does not touch Event Ledger storage
  or appends.
- **Rollback cost** — two-way door. Generations are derived and discardable; a
  revert returns reads to the full-prefix reader and its `413`.
- **Error detection** — the byte equality tests against an independent
  rebuild, which catch a faulty fold; the contents check on every read, which
  catches damage after writing; stable reason codes on every refusal; and the
  lag and verification evidence.
- **Proof for a screen** — not applicable to this file. A later change to the
  Activity Calendar screen owes screenshots from its head SHA.

## Next

After human acceptance, use /grill-with-docs to settle the open questions,
then amend `specs/projections/spec.md` and `specs/event-ledger/spec.md` with
the checkpoint contract, the verified suffix read and their `## Workflows`.
Sequence the spec after the tests #127 asks for are on `main`, so the ceiling
tests it must preserve or replace exist, and align the read routes and scopes
with the final shape of #118 and #125. Do not implement from this file alone.
[Order of work](../../CONTRIBUTING.md#order-of-work)
