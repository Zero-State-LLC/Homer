# Intent — Agent Slice claims

Author: Zer0StateFry
Date: 2026-11-30
Status: draft for human review.
Product: Homer (`Zero-State-LLC/Homer`)

This file is a proto-spec. It comes **before** specify.
Next stage is `spec.md` (spec-kit specify). Do not skip to code.

One committed intent per change stream. Live under `docs/intent/`.

## Problem / why now

The [Curator Run workflow](../../specs/knowledge-loop/spec.md#a-curator-run)
creates one run request for the active Curator Profile and says the host claims
it through the enrollment protocol in #38. That protocol supplies a Runner's
desired mode and accepts reports from its controller. Fleet intake adds a
separately authorized Fleet Report. Neither operation grants a Curator host
the right to run a request.

The Curator core and Docker Host Adapter are in the repository. The core takes
a run id, date and Curator Profile from its caller. The missing contract leaves
Homer without a durable answer to which host may start the run, whether it may
still publish, and whether a retry is safe after a lost acknowledgement. The
workflow requires one run in flight and allows the trusted runner to open one
pull request. Both limits need to hold across competing claims and restarts.

Scope `claim` already means Work Session and Handoff writes for oneself in
[`CONTEXT.md`](../../CONTEXT.md#access). This intent proposes two distinct
terms for Homer's own operation.

## Proposed terms

For `CONTEXT.md` after acceptance:

- **Agent Slice** — One named unit of agent work Homer asks a host to execute.
  In v1, it is one Curator Run request issued by Homer for a specific Curator
  Profile revision.
- **Slice Grant** — Homer's time-limited record that one enrolled Curator host
  may execute one Agent Slice. It has a grant revision and expiry. A terminal
  result, expiry or revocation ends the host's authority under that revision.

## Proposed outcome

An explicitly enrolled Curator host pulls and claims a named Agent Slice from
Homer, executes it locally and submits a terminal result. Homer records grant
and result state. The host reports the outcome, and the existing Curator Run
workflow records `curator.run_completed`.

Observable done (a stranger can check this without reading the chat):

- Two eligible hosts racing for the same Agent Slice produce one Slice Grant.
  The other receives a refusal with a stable reason code. Run now is refused
  while a run is in flight, and a scheduled request cannot create a second
  run in flight. Two local invocations on the same host — even with distinct
  caller inputs or after a service restart — remain mutually excluded by the
  trusted runner while a prior Harness can still act.
- A host that loses its claim acknowledgement can recover the original grant
  while it is current. A grant retry cannot extend expiry or create another
  revision. An identical terminal-result retry from the holder of the grant
  revision under which the submission was accepted, with a current workload
  binding, returns the identical original receipt within a bounded exact-replay
  window, including after an intake restart (a later binding revocation
  terminates replay eligibility too); after that window, Homer retains terminal
  refusal evidence preventing re-execution. Changed content under the same
  submission id conflicts.
- Expiry, revocation or reassignment fences off the former grant revision.
  The former holder cannot start publication or submit a new terminal result.
  If publication may already have started and the result is uncertain, Homer
  shows the outcome as unknown and blocks another grant until an operator
  reconciles it.
- Before any external GitHub publication call, the trusted publisher must
  durably reserve the exclusive, one-time publication right for the Agent
  Slice. Two racing publishers, a lost acknowledgement after pull request
  creation, a publisher or intake restart, or a delayed first publisher after
  an empty lookup cannot yield a second pull request for the same Agent Slice.
  If reconciliation finds the run's pull request, the operator can close the
  Agent Slice as published. An empty lookup alone cannot release a reservation
  while a prior publisher can still act; reclaim requires evidence that the
  prior attempt can produce no further publication and that no pull request
  was opened.
- The receipt names the Agent Slice, the opaque host identifier, Curator
  Profile revision, Assignment when present, grant revision, expiry and
  outcome. The operator can distinguish a held grant, a terminal result and
  an unknown outcome using that evidence.
- Tests demonstrate the permitted operations for each of the three machine
  audiences and all six cross-audience refusals. They also cover a human
  subject, read and admin audiences, invalid or overlapping audience
  configuration, and missing, revoked, replaced or out-of-scope bindings.
  A refusal records no grant or terminal result and changes no Runner
  desired mode or Fleet Observation.

## Affected users / systems

- The human operator reviews Curator host enrollment, inspects receipts and
  reconciles unknown outcomes.
- The enrolled Curator host claims work and reports a terminal result. The
  trusted runner uses its Host Adapter for local execution. The Curator
  Harness receives only the capabilities its existing policy permits.
- `homer-intake` serves the machine operations. `homer-catalog` is the
  proposed surface for human enrollment and recovery, following
  [ADR 013](../../specs/adr/013-catalog-worker-boundary.md#decision).
- The Fleet Collector and Runner controllers retain their existing purposes
  and enrollment scopes. The knowledge-loop workflow gains a concrete claim
  contract to reference.

## Constraints

Product-true locks (do not reopen in implement):

### Machine audiences

| Cloudflare Access audience | Workload principal and reviewed binding | Permitted operations |
| --- | --- | --- |
| `FLEET_COLLECTOR_AUD` | Fleet Collector bound to an explicit set of configured Machines | Read-only monitoring at the Machines and outbound Fleet Reports for those Machines. Intake supplies no desired state. |
| `RUNNER_CONTROLLER_AUD` | Runner controller bound to one runner Machine | Poll that Machine's Runner desired mode (`enabled` or `maintenance`) and report what the host observes for the current operation. |
| `AGENT_SLICE_AUD` (proposed) | Curator workload bound to one explicitly enrolled host | Pull and claim an eligible named Agent Slice for that host, durably reserve the exclusive publication right under its current Slice Grant before any external GitHub call, and submit the terminal result under its current Slice Grant. |

- **Separate authority.** Each audience has its own Access application,
  workload principal, credential and admin-reviewed binding. No service token,
  principal or binding is shared across audiences. A host that performs more
  than one function enrolls each workload separately (separate principals limit
  blast radius and attribution; a full host compromise still reaches every
  workload credential present on that host). A host name, Machine entry,
  Curator Profile or Assignment alone confers no machine authority.
- **Exact audience and current binding.** Each machine route accepts a
  verified workload identity with exactly its own audience and a current
  binding for the requested resource, refusing human subjects and missing or
  mismatched configuration. Machine audiences must be mutually distinct, and
  deployment checks must verify that they differ from read and admin audiences.
  Human read and admin access confers no machine capability. GitHub webhook
  authentication remains governed by ADR 013.
- **Reviewed enrollment.** An admin binds the Curator workload principal to
  its host with a revision precondition, a nonsecret evidence reference and
  an audit trail. Disable and replace operations have the same review and
  revision checks. A workload may neither enroll itself nor choose another
  host by supplying a different identifier. A workload binding grants access
  to the specified operations. Actor Attribution still requires a reviewed
  Identity Binding.
- **Pull-only, named work.** A claim names an Agent Slice issued by Homer.
  Requests and responses use bounded fields for that slice and its grant.
  They carry no arbitrary command, script, path or argument. The workload
  credential stays with the trusted runner, outside the Harness.
- **One run in flight.** Claim requires the current active, qualified Curator
  Profile and current host enrollment: a queued slice for a superseded profile
  cannot acquire a grant, an ordinary profile switch takes effect on the next
  run, and security or enrollment revocation fences an active grant before
  publication. Grant issuance, pre-publication reservation and result
  acceptance check current binding and grant state atomically. Publication
  requires a durable, exclusive reservation under the current grant revision at
  the trusted publisher before any external GitHub call. Expiry by itself
  cannot make a slice available again. Missing, stale or contradictory
  evidence leaves the outcome unknown and blocks another grant.
- **Continuity and verification.** Authority comes only from Homer's durable
  grant state; conversational memory or local state confers none. The run
  receipt records what is known about context continuity separately from
  session timeout. Before reserving publication — including after restart,
  resumption, context compaction, timeout or uncertain continuity — the trusted
  runner verifies current grant and input revisions from durable Homer evidence
  and records the references checked; if authority or a prior publication
  attempt cannot be resolved, publication and reclaim remain blocked.
- **Authority.** Homer is the Authority for the Agent Slice, Slice Grant and
  receipt. The router records an Assignment under
  [ADR 007](../../specs/adr/007-work-assignment-router-trust.md#decision).
  Granting a slice neither selects a host nor changes the active Curator
  Profile. The Control Room retains Authority for Work Sessions and Handoffs.
  GitHub retains Authority for Runner registration, job assignment and
  Repository Events. software-factory retains Authority for Work Packet
  stages and Verdicts.
- **Evidence.** Grant and receipt history is durable and inspectable.
  Credentials, tokens, account identifiers, network addresses, local paths,
  free-form host output and One Mind content stay out of receipts, logs and
  refusals. Any Activity Event follows the versioned contract and requires
  Provenance. The Event Ledger stays append-only. A wrong Activity Event is
  addressed by a Correction.

Non-goals:

- Adding Runner lifecycle verbs, remote shell, SSH execution, Runner
  registration or reboot operations.
- Writing a Work Session or Handoff, dispatching a GitHub job or choosing
  `runs-on`.
- Emitting a Work Request, delivering it to software-factory or advancing a
  Work Packet.
- Adding or changing routing policy, Curator Profile selection, run scheduling,
  input gathering or the Curator page. The publication work in scope is the
  durable publication reservation and recovery evidence required to preserve
  one pull request per Agent Slice.
- Supporting concurrent Curator Runs, other kinds of Agent Slice or live
  enrollment and deployment as part of this intent.

## Open questions

For `/grill-with-docs`. Defaults are proposed for review.

| Question | Proposed default | Alternative to grill |
| --- | --- | --- |
| Which terms should enter `CONTEXT.md`? | Agent Slice and Slice Grant. | A Curator Run Lease with a deliberately Curator-only vocabulary. |
| Where do claim, result, enrollment and recovery live? | Machine claim and result on `homer-intake`, human enrollment and recovery on `homer-catalog`, with ADR 013's one-way Worker bindings. | A dedicated Worker with its own ADR. |
| How long does a grant last, and can it be renewed? | One fixed expiry from reviewed configuration and no renewal in v1. A run past expiry cannot start publication or submit a new result. | A Curator Profile-specific expiry or a bounded renewal protocol. |
| Who can reclaim after expiry or revocation? | An operator reconciles the prior attempt before reclaim. Expiry alone never grants again (deliberate safety-over-liveness trade-off; every expiry requires human action even if the host never started). | Allow automatic release only when durable evidence proves no publication-intent record and no branch exist. |
| How should branch and pull request evidence reconcile an unacknowledged durable publication reservation? | Pair the mandatory durable pre-publication reservation with one fixed branch per Agent Slice across grants, reconcile against both the reservation record and GitHub branch/PR state, and keep the outcome unknown while any remote effect is uncertain. | Allow per-grant branch names and reconcile solely from the durable reservation record plus GitHub PR search. |
| How does `curator.run_completed` behave when the outcome is unknown? | Defer emitting `curator.run_completed` until operator reconciliation resolves the outcome to a terminal state. | Emit `curator.run_completed` immediately with `outcome=unknown` and emit a Correction or follow-up Activity Event after reconciliation. |
| What authorizes host selection, revocation fencing and dead-slice disposition in v1? | The reviewed active Curator Profile names the host, its Qualification is current, and the host has its own Curator enrollment (recording an Assignment when one exists). Ordinary profile switches take effect next run; enrollment disable/replace and security/Qualification revocation fence an active grant before publication, and superseded queued slices terminate cleanly as superseded. | Require an Assignment for every grant from v1, or fence active grants on any profile revision change. |
| Where is grant history recorded, and what is the exact-replay horizon? | Keep a durable grant and terminal receipt with a bounded exact-replay window (defaulting to the grant's retention window before collapsing to a permanent terminal refusal that prevents re-execution), and continue emitting the existing `curator.run_completed` Activity Event for the run. | Add a separate Activity Event for grant lifecycle changes (with a versioned contract and updated fixtures) or retain full exact-replay payloads indefinitely. |

## Claims

| Claim | Label |
| --- | --- |
| The Curator Run workflow requires one run in flight and delegates the host claim to #38. | Verified in [A curator run](../../specs/knowledge-loop/spec.md#a-curator-run). |
| The controller supplies desired mode and records host reports. Its machine routes are poll and report. | Verified in the [runner controller server contract](../../specs/runner-controller/spec.md#server-contract) and [`controllerPaths`](../../packages/intake-worker/src/controller.ts). |
| The intake route map covers the GitHub webhook, Runner controller and Fleet Report. The Curator core receives `RunRequest` from its caller. | Verified in [`intakeRoutes`](../../packages/intake-worker/src/index.ts) and [`RunRequest` and `runCurator`](../../packages/curator-runner/src/index.ts). |
| Fleet Reports use a distinct audience and record Observations. | Verified in [fleet intake](../../specs/fleet-monitoring/spec.md#intake-homer-intake) and [ADR 011](../../specs/adr/011-fleet-monitoring-read-only-outbound.md#decision). |
| ADR 013 assigns machine ingress to `homer-intake` and human administration to `homer-catalog`. | Verified in [ADR 013](../../specs/adr/013-catalog-worker-boundary.md#decision) and the [intake route matrix](../deployment/intake.md). |
| Scope `claim` covers Work Session and Handoff writes. An Assignment does not move the active Curator Profile. A Work Request starts a Work Packet at intake. | Verified in [Access](../../CONTEXT.md#access), [ADR 007](../../specs/adr/007-work-assignment-router-trust.md#decision), and [Work Request scope and boundaries](../../specs/work-requests/spec.md#scope-and-boundaries). |
| Activity Events use versioned contracts and require Provenance. Corrections preserve earlier Event Ledger entries. | Verified in [Integration contracts](../../specs/integration-contracts/README.md#contracts) and [Event Ledger Corrections](../../specs/event-ledger/spec.md#corrections). |
| `AGENT_SLICE_AUD`, Agent Slice and Slice Grant form the Curator host claim contract. | Proposed in this intent. |

## Next

Obtain human acceptance of this Stage 0 intent under
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#order-of-work). Use `/grill-with-docs`
to resolve the open questions, then draft `specs/agent-slice-claims/spec.md`
with a `## Workflows` section covering enrollment, claim, terminal result,
replay, publication fencing and operator recovery.

In that spec change, add the accepted terms to `CONTEXT.md`, replace the #38
claim reference in the Curator Run workflow with the accepted contract, and
cross-link the runner controller spec. Planning and implementation follow
spec review.
