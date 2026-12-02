# Intent — Pre-deploy boundary narrowing

Author: Codex for Fry (Zer0StateFry)
Date: 2026-11-30
Status: Draft (Stage-0 intent for human acceptance and /grill-with-docs).
Product: Homer (`Zero-State-LLC/Homer`)

This file is a proto-spec. Human acceptance and `/grill-with-docs` precede
specification. This draft does not authorize code changes or deployment.
One committed intent per change stream under `docs/intent/`.

## Problem / why now

Homer has two decisions to make on a pull request. CI decides whether to run
the TypeScript workspace steps. Review policy decides what evidence a change
needs before merge. A Markdown change can alter what an Agent may do while
leaving workspace behavior untouched. The workspace shortcut should stay
available while policy changes receive review proportionate to their effect.
[Merge and deploy](../../AGENTS.md#merge-and-deploy) · [CI classifier](../../scripts/ci-changes.sh#L60-L89) · [ADR 009](../../specs/adr/009-docs-only-skips-workspace.md#decision) · [CI feedback locks](ci-feedback.md#constraints)

The Worker split already separates human and machine ingress. The next step
is to make internal access follow the same boundary. A caller that only needs
to admit an event, look up a mapping or read fleet state should receive the
operation it needs. The Worker that owns the state should retain the authority
to administer and recover it. [ADR 013](../../specs/adr/013-catalog-worker-boundary.md#decision) · [ADR 014](../../specs/adr/014-homer-buzz-worker.md#decision)

A Curator Run needs an approved model operation. Keeping the live Model
Provider Credential with the trusted Host Adapter gives Homer a place to
enforce that approval and account for the run's use.
[Curator glossary](../../CONTEXT.md#knowledge-loop) · [Credential glossary](../../CONTEXT.md#access)

## Proposed terms

- **Normative Markdown** means Markdown that defines an obligation, contract,
  accepted outcome, product behavior or Agent authority.
- **Merge evidence** means the verifiable records that the applicable route
  requires for the current pull request head.
- **Worker RPC facade** means the owner Worker entrypoint for one consumer's
  approved operations over state the owner controls.

## Proposed outcome

Contributors get a review route independent of CI's workspace decision.
Worker consumers have only the operations needed for their workflows, with
Provenance constrained by the admitted Collector. A qualified Curator Run can
use a Model Provider while the trusted host retains the live Credential.

Observable done (a reviewer can check this from the proposed evidence):

- **Review routing.** A docs-only change can skip workspace checks. The
  editorial review route applies only when every changed path is editorial
  Markdown outside `.github/`. Normative Markdown reaches the proposed
  policy review route even when the workspace skip applies. The check
  reports both decisions and who supplied the required evidence. A changed
  PR head requires a fresh, verified result.
- **Event Ledger RPC facades.** An Event Ledger append succeeds for each
  approved intake and Buzz workflow. The Activity Calendar can read its
  Projection. The effective bindings give these consumers only their
  scoped operations. Correction and restore require their own authorized paths.
- **Catalog RPC facades and Collector-pinned Provenance.** Repository
  admission, controller poll and report, Fleet Reports, and Buzz
  channel-allowlist and fleet reads still work within their own scope.
  Catalog replacement, restore and enrollment stay on authorized owner
  paths. The receiving boundary derives or verifies `provenance.sourceUrl`
  against the approved source for the admitted Collector.
- **Host Adapter credential brokering.** A qualified Curator Run makes its
  approved inference request through the Host Adapter's broker. Synthetic
  credential checks cover the container's environment, arguments, files,
  output and run evidence.
  Expired, revoked, over-budget and out-of-scope requests are refused before
  forwarding, with a redacted reason an operator can use.

## Affected users / systems

- Contributors and reviewers use one published review policy and one
  current-head evidence status. The repository owner retains the merge
  decision.
- The Event Ledger and `homer-catalog` own the internal operations over their
  respective state. `homer-intake`, `homer-buzz` and the Activity Calendar
  receive the caller-specific operations listed below.
- The Curator operator qualifies the chosen Harness and Model Provider. The
  trusted Host Adapter applies that run's approved model and usage limits.

## Constraints

Product-true locks (do not reopen in implement):

- Keep one meaning for `docs-only` in `AGENTS.md` and the workspace
  classifier. Every changed path must be a `*.md` file outside `.github/`.
  Editorial routing additionally requires every changed path to be
  classified as editorial Markdown.
- Load the review policy and verifier from the protected base ref and
  classify the pull request without executing PR head content.
- The current `AGENTS.md` merge contract governs until Danny explicitly
  approves the proposed review contract.

### Review routing and merge evidence

- **Two independent decisions.** Keep the workspace classifier's fast path
  and default to running on an inconclusive diff. Separately classify review
  from a reviewed rule that covers the agent contract, contributor policy,
  glossary, intents, specs, consumed Agent instructions, `SECURITY.md` and
  Markdown under `docs/deployment/` and `docs/receipts/`. Include deletions
  and both sides of renames. Uncertain review classification requires
  policy review.
- **Evidence from its Authority.** The proposed policy route requires green
  CI, an online passing software-factory Verdict from a judge independent
  of the author model and passing reproduction for code, configuration, CI
  and normative Markdown. The editorial route requires green CI and clean
  Codex review. The trusted check binds evidence to the repository, PR,
  exact head SHA and applicable policy revision. Verify the source and
  independence of the evidence. The repository owner's explicit approval
  is a separate requirement.
- **Observe, then enforce.** Publish route, outcome and redacted reason in
  observation first. Align the agent contract, PR template and repository
  map on the same rule. Compare representative editorial and normative
  changes, policy renames and deletions, and missing, stale or unavailable
  evidence. Classify changes to the policy or verifier using the policy and
  verifier from the protected base ref. Review the effect on editorial
  feedback time. Enable the required check only with Danny's approval.
  Once enforced, invalid or unavailable required evidence blocks the gate.

### Event Ledger RPC facades, Catalog RPC facades and Collector-pinned Provenance

| State owner | Consumer | Proposed scope |
| --- | --- | --- |
| Event Ledger | `homer-intake` | Append approved webhook and Fleet Collector Activity Events within the relevant admission scope. |
| Event Ledger | `homer-buzz` | Append approved Activity Events from Buzz collection. |
| Event Ledger | `homer-catalog` | Read the bounded Event Ledger data needed by the Activity Calendar Projection. |
| `homer-catalog` | `homer-intake` | Read mappings for Repository admission, serve scoped controller poll and report, and admit and record scoped Fleet Reports. |
| `homer-catalog` | `homer-buzz` | Read the Buzz channel allowlist for collection and the fleet state required to evaluate Alerts. |

- **Owner-controlled operations.** Give each consumer only its named
  entrypoint and a bounded request and response. Replace the foreign
  cross-Worker Durable Object namespace bindings with scoped RPC facades.
  Keep local `JOB_EVIDENCE` in `homer-intake` and Alert state in `homer-buzz`.
  Preserve distinct Catalog read and admin audiences, the separate
  `RUNNER_CONTROLLER_AUD` and `FLEET_COLLECTOR_AUD` workload audiences,
  webhook HMAC, and `homer-buzz`'s `404` behavior and absence of an
  ingress audience. Check resource scope where the owner admits an operation.
  Where an owner exposes a Correction, restore, catalog replacement or
  enrollment path, authorize it separately. Keep the dependencies one-way.
  This supersedes the cross-Worker `script_name` bindings in ADR 013 Decision 3
  and ADR 014 Decision 4 and requires an amending ADR.
- **Collector-pinned Provenance.** Resolve the admissible Source System,
  resource scope and canonical source URL from the verified Collector and
  reviewed configuration. Derive the URL from an admitted source identifier
  or require the supplied value to match that canonical form. Refuse
  unresolved identity or mismatched Provenance before append. Both URL-pinning
  choices require replay compatibility across configuration changes. Preserve
  the Event Key and the original comparison behavior so prior identical
  deliveries stay `Duplicate` and a changed source URL for the same Event Key
  stays `Conflict`. Keep historical Activity Events and append-only
  Corrections intact.
- **Verify the effective grants.** For each consumer, prove its intended
  workflow and assert the absence of foreign cross-Worker Durable Object
  namespace bindings in production-shaped configuration. Prove scope and
  Provenance refusals on valid fixtures with one input changed at a time. A
  refused event leaves no Event Ledger entry. Verify retries retain their
  defined outcomes across configuration changes.
- **Land one owner–consumer pair per PR.** Review routing can run alongside
  separate offline Event Ledger recovery. Land recovery before narrowing the
  Event Ledger Worker's consumer entrypoints. Complete Event Ledger RPC
  facades, Catalog RPC facades and Collector-pinned Provenance, and enforce
  review routing before live Curator Run host execution. Record the dependency
  order and applicable contract versions.

### Host Adapter credential brokering

- **Keep live Credentials on the trusted host.** The broker permits only the
  inference operations for the chosen Curator Run, Model Provider and model,
  within an approved expiry and usage ceiling. The Harness receives a
  mediated inference interface scoped to the run. The host attaches the
  upstream Credential and keeps its value out of the container, workspace
  and evidence. Provider requests from the Harness go through the broker.
  This amends the accepted knowledge-loop spec ([Docker host adapter](../../specs/knowledge-loop/spec.md#docker-host-adapter)).
- **Bound use across the run lifecycle.** Check run authority before launch
  and before forwarding. Bound retries within the same ceiling and close access
  on expiry, revocation or run termination. Missing authority, ambiguous
  accounting or an unavailable broker fails closed. Record the run, outcome
  and bounded usage without prompts, responses or Credential material.
- **Qualify one concrete profile first.** Use a fixture Model Provider to
  prove successful inference, refusal and bounded cleanup. Requalify the
  selected Harness through the broker before proposing deployment with live
  Model Provider Credentials. Keep this change separate from review routing,
  the Worker RPC facades and Collector-pinned Provenance.

### Pull request risk summary

- **Blast radius.** Review routing touches shared merge policy and CI
  evidence. Event Ledger RPC facades, Catalog RPC facades and Collector-pinned
  Provenance touch caller bindings, admission and Catalog operations. Host
  Adapter credential brokering touches Curator execution and Model Provider
  Credentials.
- **Rollback cost.** A versioned entrypoint contract is a one-way door once
  consumers depend on it. Rehearse each owner–consumer transition and review
  incompatible changes separately. Hold an affected workflow if its narrow
  interface cannot be restored. Disable the affected Curator profile if the
  broker must be withdrawn. Preserve current human review requirements
  during any review routing recovery.
- **Error detection.** A missing or stale merge result, failing binding or
  workflow check, Provenance refusal or redacted Curator reason and usage
  record shows which boundary needs attention.
- **Proof for a screen.** The proposed slices change policy and service
  boundaries. Apply the head-SHA screenshot requirement if a later PR changes
  an operator screen. [Risk summary guidance](../../CONTRIBUTING.md#say-how-risky-the-change-is)

Non-goals:

- Workspace test redesign, ruleset exceptions or delegated merge authority.
- New public endpoints, deployment topology, changes to Source System
  Authority, shared storage transfers or redesign of offline recovery.
- Stored-format changes, historical rewrites or new Correction, restore
  or enrollment privileges for consumers.
- A general inference gateway, provider selection, Credential rotation or
  Curator scheduling and publication changes.

## Open questions

For `/grill-with-docs`. Defaults are proposed for review.

| Question | Proposed default | Alternative to grill |
| --- | --- | --- |
| What selects the normative route? | Reviewed path rules with conservative handling of unknown changes. | A reviewed policy-file manifest with explicit coverage checks. |
| How does review routing obtain trusted evidence? | Verify authoritative results against the current head and policy revision in one check. | Verify signed receipts with the same identity and freshness guarantees. |
| When does observation graduate to enforcement? | Agree on representative cases, editorial latency and outage behavior before owner approval. | Extend observation if coverage or availability falls short. |
| How granular are the Event Ledger and Catalog RPC facades? | One facade per owner–consumer pair with explicit operation and resource scopes. | Separate facades for distinct authorities within a consumer. |
| How is a Collector's source URL pinned? | Derive one canonical URL per admitted source identifier using reviewed rules and preserve replay compatibility across configuration changes. | Validate an exact canonical URL supplied by the Collector and preserve replay compatibility across configuration changes. |
| Which profile qualifies for Host Adapter credential brokering first? | Requalify one existing remote Model Provider profile with a broker-compatible Harness. | Start with a dedicated broker-compatible profile and qualify it before use. |
| What proves the broker bounded use? | A per-run usage ceiling and deadline, with redacted admission and terminal evidence. | Provider-backed quotas where they give equivalent run-level evidence. |

## Claims

| Claim | Label |
| --- | --- |
| The current Markdown-only rule excludes changes under `.github/`. The classifier uses the rule for its workspace decision. | Verified at `fbe8984` in [Merge and deploy](../../AGENTS.md#merge-and-deploy) and the [CI classifier](../../scripts/ci-changes.sh#L77-L89). |
| Intake binds Catalog-owned mapping and Runner fleet namespaces. Catalog defines both and owns `BUZZ_CHANNELS`, the Buzz channel allowlist. | Verified in [intake configuration](../../packages/intake-worker/wrangler.jsonc#L18-L32) and [Catalog configuration](../../packages/catalog-worker/wrangler.jsonc#L16-L27). |
| ADR 013 records the Ledger binding and calls out Calendar read-only access as a separate choice. ADR 014 gives Buzz fleet reads and collected-event appends. | Verified in [ADR 013 consequences](../../specs/adr/013-catalog-worker-boundary.md#consequences) and [ADR 014 decision](../../specs/adr/014-homer-buzz-worker.md#decision). |
| Provenance includes a source URL. The Event Ledger is append-only and has distinct handling for Duplicates, Conflicts and Corrections. | Verified in [The ledger](../../CONTEXT.md#the-ledger). |
| The Docker Host Adapter configures provider access when launching a session. The existing proxy provides a destination allowlist. | Verified in [`DockerHostAdapter.runSession`](../../packages/curator-host-docker/src/adapter.ts#L412-L514) and [`PROXY_SCRIPT`](../../packages/curator-host-docker/src/proxy.ts#L9-L39). |
| Review routing, Event Ledger RPC facades, Catalog RPC facades and Collector-pinned Provenance, and Host Adapter credential brokering are proposed outcomes. | Draft intent. The cited revision establishes the source baseline. |

## Next

Obtain human acceptance and resolve the open decisions with `/grill-with-docs`.
Record the ADR and spec amendments before the new spec.
Draft the spec with a Workflows section for review routing, evidence
verification, RPC admission, Provenance refusal and broker lifecycle.
Review its contracts and fixtures before planning the independent slices.
Follow the repository's private reporting policy for vulnerability details.
[Order of work](../../CONTRIBUTING.md#order-of-work) · [Tests](../../CONTRIBUTING.md#tests) · [Security reporting](../../SECURITY.md#reporting-a-vulnerability)
