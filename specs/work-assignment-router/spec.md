# Work Assignment Router (v1)

Danny approved the v1 advisory Assignment rule on 2026-12-10. [Decision on PR #167](https://github.com/Zero-State-LLC/Homer/pull/167#issuecomment-7611652037)

- Intent: [`docs/intent/work-assignment-router.md`](../../docs/intent/work-assignment-router.md), accepted by Danny on 2026-11-23 (#60).
- Decision: [ADR 007](../adr/007-work-assignment-router-trust.md), accepted with the intent and confirmed on 2026-11-25.
- Depends on: [Work Request emission](../work-requests/spec.md), the [Curator Profile](../knowledge-loop/spec.md#curator-profile), [Host Adapter](../knowledge-loop/spec.md#host-adapter), and [Qualification](../knowledge-loop/spec.md#qualification) contracts, and [`CONTEXT.md`](../../CONTEXT.md#knowledge-loop).

## Scope

This spec defines version 1 of the Work Assignment Router. Version 1 is advisory. For one Work Request, it decides either one Assignment or one Abstention and records the decision as a receipt. It does not act on the decision.

The router is a synchronous, pure function in a new `packages/work-router` package. It does no I/O. It returns canonical UTF-8 JSON receipt bytes with the contract `home.work-assignment-receipt/v1`. These live in `shared-contracts`:

- the shared types;
- the Reason code registry;
- the static compatibility catalog;
- the identifier grammars;
- the canonical encoder.

`packages/work-router` depends on `shared-contracts` and on nothing else.

Version 1 does not:

- append an Activity Event, add a Kind, or need a new Activity Event contract version;
- read or move the active Curator Profile pointer, or write to the Curator Profile store;
- dispatch, enqueue, retarget, cancel, install, reserve capacity, or start a Curator Run;
- read a clock, use randomness, open a store, reach a network, or call a model;
- write a fact owned by another Source System. Linear stays the Authority for Task state, GitHub for job assignment, the Control Room for Work Sessions and Handoffs, and software-factory for Work Packet stage and Verdicts.

An Assignment is Homer's own record. It is not a Work Session, a Handoff, a Work Packet stage, or a switch of the active Curator Profile. Applying an Assignment is a separate action that needs its own acceptance.

## Vocabulary and boundaries

This spec uses the terms in `CONTEXT.md` exactly: Activity Event, Task, Source System, Authority, Work Request, Emitter, Work Packet, Verdict, Work Session, Handoff, Curator Profile, Host Adapter, Qualification, Curator Run, Candidate, Assignment, Abstention, Reason code, Actor, Accountable Human and Identity Binding.

- A **Candidate** is one reviewed Curator Profile considered for one Work Request. Each Candidate pins exactly one host, Harness, Model Provider and model. Being a Candidate does not mean the host is free, qualified or safe.
- The router chooses among whole Curator Profiles. It never combines two profiles into a hybrid.
- Actor, Accountable Human and Identity Binding exist for attribution and for the audit trail. None of them is a routing input.
- The router reads no field of a Work Request or a Host Adapter report that carries content barred by the AGENTS.md data boundary. It never echoes such content into a receipt or a stored replay snapshot. Neither one ever holds a credential value, token, account id, address, path or free text.

## Contract

```ts
// packages/work-router — pure, synchronous, no I/O.
export interface RouterLimits {
  readonly maxPolicyAgeMs: number;
  readonly maxDescriptionAgeMs: number;
  readonly maxQualificationAgeMs: number;
  readonly maxCapacityAgeMs: number;
}

export interface WorkRouter {
  /** Total: never throws for any JSON value. Returns canonical UTF-8 receipt bytes. */
  route(snapshot: unknown): Uint8Array;
}

/** Throws RangeError at configuration time if any limit is not a positive safe integer. */
export function createWorkRouter(limits: RouterLimits): WorkRouter;

/** Allowlist projection of a raw Work Request to the four routed members. */
export function projectWorkRequest(raw: unknown): RoutingRequest;

/** Allowlist projection of a raw Host Adapter describe() result. */
export function projectHostDescription(
  raw: unknown,
  evidence: DescriptionEvidence,
): RoutingDescription | null;

/** Allowlist projection of a snapshot to the form stored for replay. */
export function projectReplaySnapshot(snapshot: unknown): unknown;
```

- `RouterLimits` is reviewed configuration owned by the caller and pinned outside every policy payload. The router echoes it into each receipt.
- The input boundary is plain JSON data, meaning the output of `JSON.parse` or of the projection functions above. Prepare builds the snapshot only from projection outputs and from reviewed configuration parsed with `JSON.parse`. It never passes a raw Work Request or a raw `describe()` result to `route`. Prepare's allowlist projections drop ignored identity fields, such as `who` and `requestedBy`, before the snapshot exists. The router therefore never traverses or validates them.
- `route` checks plain-data structure over the whole value it receives. A non-plain prototype, an accessor property, a cycle, or a non-JSON type anywhere yields `snapshot_unknown`. The router reads own data properties only and never calls an accessor.
- `route` reads each input once and keeps no state between calls. The same limits and the same snapshot always produce the same bytes.
- The three projection functions are pure and synchronous, read own data properties only, and never throw.

## Snapshot

The snapshot is a closed object with exactly these seven top-level members. Every member is required. Prepare never omits one.

| Member | JSON type | Meaning |
|---|---|---|
| `request` | object | The projected Work Request being routed |
| `evaluatedAtMs` | integer | The caller's single evaluation instant, in Unix milliseconds |
| `policy` | object | The reviewed routing policy revision |
| `profiles` | array | Reviewed Curator Profiles, which are the Candidates |
| `descriptions` | array | Projected host descriptions |
| `qualifications` | array | The latest Qualification record per profile |
| `capacity` | array | Per-host concurrency observations |

The result is `snapshot_unknown` when any of the following is true. The receipt then has zero Candidate rows, with `evaluatedAtMs: null`, `request: null` and `policy: null`:

- the snapshot is not a plain object;
- a top-level member is missing, or an extra top-level member is present;
- any member has the wrong JSON type from the table above;
- `evaluatedAtMs` is not an integer, is negative, or is above `Number.MAX_SAFE_INTEGER`.

`snapshot_unknown` describes the envelope only. Checks run in this order: envelope, then `request`, then `policy`. Suppose the envelope and `request` both pass, and `policy` is a present object with invalid contents. The result is `policy_unknown`, never `snapshot_unknown`. The two codes never overlap.

Inputs fall into two groups with different strictness rules:

- **Observed** inputs are `request`, `descriptions`, `qualifications` and `capacity`. Prepare builds each of them by allowlist projection, so they carry only the members named below. As a second line of defense, the router ignores any other member. It never uses such a member for a decision and never echoes it.
- **Reviewed** inputs are `policy` and `profiles`. They are closed. An unknown member makes the input malformed, which yields `policy_unknown` or `inventory_unknown`. A typo in reviewed configuration therefore fails closed.

Array caps keep failures bounded:

- `profiles`, `descriptions`, `qualifications` and `capacity`: at most 256 entries each.
- `policy.rules`: at most 1024 entries.
- Each `grants` list and each `permissionPolicyIds` list: at most 256 entries.

Exceeding a cap makes the whole input unknown under its own code:

- `profiles`: `inventory_unknown`.
- `policy`: `policy_unknown`.
- An observed list: the matching `*_unknown` code on every Candidate that reaches the gate depending on that list.

### Request

`request` is the output of `projectWorkRequest` applied to a `home.work-request/v1` document. The projection copies exactly four members. It copies a member only when its value satisfies the rule below, and omits the member otherwise. A raw value that is not a plain object projects to `{}`.

| Member | Rule |
|---|---|
| `contract` | Equals `home.work-request/v1` |
| `requestId` | Matches `^WR-\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,48}$` |
| `repository` | Matches `^Zero-State-LLC/[A-Za-z0-9._-]+$` |
| `riskTier` | One of `low`, `medium`, `high` |

If any of these four members is missing or fails its rule, the result is `request_unknown`. The receipt then has `request: null` and does not echo the invalid value.

Neither the projection nor the router reads `who`, `requestedBy` (including `sourceAccount` and `actorId`), `pain`, `doneWhen`, `paths`, `outOfScope`, `budgetUsd`, `requestedAt`, `testCommand`, `links` or `source`. Validating the full schema is the Emitter's job, as described in the Work Request emission spec. `budgetUsd` is not a routing input in v1.

### Evaluation instant

Prepare reads `evaluatedAtMs` once, from the caller's clock. Every age is computed as `evaluatedAtMs - observedInstant`. An input is stale when its age is greater than the effective budget for that input. An age of zero is fresh. An observed instant later than `evaluatedAtMs` is contradictory, so it is unknown and never fresh.

### Policy

`policy` is reviewed configuration with revisions. It has this closed shape:

| Member | Rule |
|---|---|
| `contract` | Equals `home.work-routing-policy/v1` |
| `policyId` | Technical ID grammar |
| `revision` | Positive safe integer |
| `reviewedAtMs` | Non-negative safe integer, not after `evaluatedAtMs` |
| `maxAgeMs` | Closed object with `policy`, `description`, `qualification` and `capacity`, each a positive safe integer |
| `rules` | Array of 1 to 1024 rules |

Each rule is closed:

| Member | Rule |
|---|---|
| `repository` | Same pattern as `request.repository` |
| `riskTier` | One of `low`, `medium`, `high` |
| `grants` | Non-empty array of closed `{ profileId, priority }` objects. `profileId` uses the technical ID grammar and is unique within the rule. `priority` is a positive safe integer, lower first. Several grants may share a `priority` |
| `permissionPolicyIds` | Non-empty array of unique `permissionPolicyId` values |

`grants` and `permissionPolicyIds` are sets. Their array order carries no meaning. Reviewed preference is expressed only by `priority`. Within `rules`, each rule is keyed by `(repository, riskTier)`, so the order of `rules` carries no meaning either.

The result is `policy_unknown` when any of the following is true. This code is evaluated only after the envelope and `request` pass:

- any member is missing, malformed or unknown;
- any rule has an empty `grants` or an empty `permissionPolicyIds`;
- any rule repeats a `profileId` in `grants` or a value in `permissionPolicyIds`;
- two rules share the same `(repository, riskTier)` key;
- `reviewedAtMs` is later than `evaluatedAtMs`.

An empty list is malformed and is never read as "deny all".

The caller's ceiling is absolute. A policy whose age exceeds the caller's ceiling `limits.maxPolicyAgeMs` is always `policy_stale`, whatever `maxAgeMs.policy` declares. Inside the ceiling, the declared value applies. For each input class, the effective budget is the smaller of the policy's declared value and the caller's reviewed ceiling:

- `effective.policy = min(policy.maxAgeMs.policy, limits.maxPolicyAgeMs)`
- `effective.description = min(policy.maxAgeMs.description, limits.maxDescriptionAgeMs)`
- `effective.qualification = min(policy.maxAgeMs.qualification, limits.maxQualificationAgeMs)`
- `effective.capacity = min(policy.maxAgeMs.capacity, limits.maxCapacityAgeMs)`

A policy can shorten its own budgets but cannot lengthen any budget past the caller's ceiling.

For example, take a 30-day ceiling and a two-day-old policy. With a declared one-day budget the policy is stale, and with a declared three-day budget it is fresh. A 31-day-old policy is stale under any declaration.

The result is `policy_stale` when `evaluatedAtMs - reviewedAtMs > effective.policy`. The receipt records the declared budgets, the effective budgets and the limits.

At decision scope, `policy_denied` means exactly one thing: no entry in `policy.rules` matches `(request.repository, request.riskTier)` by byte equality.

### Profiles

Each entry in `profiles` is a reviewed Curator Profile with this closed shape:

| Member | Rule | Curator runner field |
|---|---|---|
| `profileId` | Technical ID grammar, unique within `profiles` | new reviewed identifier |
| `revision` | Positive safe integer | `revision` |
| `hostId` | Technical ID grammar | `host` |
| `harnessId` | Technical ID grammar | `harness` |
| `harnessVersion` | Version grammar | `harnessVersion` |
| `modelProviderId` | Technical ID grammar | `provider` |
| `modelId` | Model grammar | `model` |
| `permissionPolicyId` | Technical ID grammar | `permissionPolicy` |

The result is `inventory_unknown` when any entry is malformed or has an unknown member, when two entries share a `profileId`, or when the cap is exceeded. An empty array yields `no_candidates`.

The grammars check form only. The compatibility catalog decides whether the curator runner supports a valid `permissionPolicyId` ([Evaluation](#evaluation), catalog check).

### Descriptions

Each entry in `descriptions` is a `RoutingDescription` built by `projectHostDescription`. The router reads these members:

| Member | Type | Meaning |
|---|---|---|
| `hostId` | Technical ID grammar | The machine identifier |
| `observedAtMs` | Non-negative safe integer | When `describe()` completed |
| `containerRuntime` | `true`, `false` or `null` | Whether a container runtime is present; `null` when unknown |
| `restrictsEgress` | `true`, `false` or `null` | The Host Adapter's egress capability claim; see below |
| `harnesses` | array | One entry per catalog Harness: `harnessId`, `installed` (`true`, `false` or `null`), and `version` (a version-grammar string when `installed` is `true`, otherwise `null`) |
| `credentials` | array | One entry per catalog credential name: `name` and `available` (`true`, `false` or `null`); see [Host evidence projection](#host-evidence-projection) |
| `localModels` | object | `complete` (`true` or `false`) and `modelIds` (unique array of model-grammar strings) |

`restrictsEgress` is a Host Adapter capability claim. It is not proof of runtime enforcement. It accepts only the values `true`, `false` and `null`:

- `true`: the Host Adapter's `describe()` reports that it can enforce an allowlist of named egress hosts for the Curator Run container. The Docker Host Adapter derives this claim from a successful proxy image inspection.
- `false`: the host is known not to restrict egress.
- `null`: the claim is not established.

Runtime enforcement is outside the router. The Docker Host Adapter probes egress during session setup, which is after any Assignment is applied. It fails the session when egress is open or the probe fails. A `true` claim therefore never authorizes a Curator Run whose enforcement probe fails.

The router treats any value outside these three as malformed.

Operating system, architecture and GPU are not routing inputs in v1, because profiles declare no need for them. Host owner, login, account and session attributes are never part of `RoutingDescription`. `projectHostDescription` drops them.

### Qualifications

Each entry in `qualifications` is Homer's latest Qualification record for one profile:

| Member | Rule |
|---|---|
| `profileId` | Technical ID grammar |
| `profileRevision` | Positive safe integer |
| `hostId` | Technical ID grammar |
| `qualifiedAtMs` | Non-negative safe integer |
| `outcome` | `passed` or `failed` |

### Capacity

Each entry in `capacity` is one host's concurrency observation:

| Member | Rule |
|---|---|
| `hostId` | Technical ID grammar |
| `observedAtMs` | Non-negative safe integer |
| `maxConcurrent` | Positive safe integer, from reviewed host configuration |
| `inFlight` | Non-negative safe integer, from Homer's own in-progress Curator Run records |

The router reads capacity and never reserves it. When capacity evidence is unavailable, Prepare passes `capacity: []`. Only Candidates that reach the capacity check then receive `capacity_unknown`. A Candidate that fails an earlier check keeps that check's code. Omitting the `capacity` member yields `snapshot_unknown` with zero rows, so Prepare never omits it.

### Observed list rules

`descriptions` and `capacity` are keyed by `hostId`. `qualifications` is keyed by `profileId`. For each of these lists:

- An entry that is not an object, or that has no grammar-valid key, affects no Candidate. It still counts toward the cap.
- For each key, the record is the single entry that carries that key, provided that entry is valid.
- The record is unknown in three cases: two or more entries carry the key, the one entry that carries it is malformed, or no entry carries it.
- An entry is malformed when a named member is missing or fails its rule. For a description, duplicate keys inside `harnesses`, `credentials` or `localModels.modelIds` also make the entry malformed.

## Identifier grammar

Reviewed technical identifiers use one closed pattern of 1 to 128 ASCII characters. These identifiers are `profileId`, `hostId`, `harnessId`, `modelProviderId`, `permissionPolicyId` and `policyId`.

```text
^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$
```

`harnessVersion` and Harness `version` values use the version grammar:

```text
^[A-Za-z0-9][A-Za-z0-9._:+/@-]{0,127}$
```

`modelId` and `localModels.modelIds` entries use the model grammar. It differs from the version grammar only in also allowing a leading `@`:

```text
^[A-Za-z0-9@][A-Za-z0-9._:+/@-]{0,127}$
```

The model grammar accepts Cloudflare Workers AI identifiers. Examples are `@cf/nvidia/nemotron-3-120b-a12b`, the curator runner test fixture's model, and `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. A profile carrying such a model is therefore a valid Candidate and never makes the inventory unknown.

Catalog credential names use `^[A-Z][A-Z0-9_]{0,127}$`. They are names only, never values.

Identifiers are compared as raw bytes and are case-sensitive. They are never case-folded, trimmed or Unicode-normalized, so `Galadriel` and `galadriel` are different identifiers. A display alias is never an identifier, and no input has an alias member. `shared-contracts` exports all four patterns.

## Compatibility catalog

`packages/work-router` must not do I/O. It reads Harness, Model Provider and permission policy compatibility only from a static, versioned catalog in `shared-contracts`. It never probes a Harness, a provider or a host to decide compatibility.

The Harness and provider tables mirror `HARNESS_PROVIDERS` and `PROVIDERS` in `packages/curator-runner/src/index.ts`, lines 11-52:

| `harnessId` | Supported `modelProviderId` values |
|---|---|
| `claude-code` | `anthropic` |
| `codex` | `openai`, `local`, `cloudflare` |
| `hermes` | `local`, `cloudflare`, `openai`, `anthropic` |
| `grok-build` | `xai` |

| `modelProviderId` | Kind | Credential name |
|---|---|---|
| `anthropic` | `remote` | `ANTHROPIC_API_KEY` |
| `openai` | `remote` | `OPENAI_API_KEY` |
| `local` | `local` | none |
| `cloudflare` | `remote` | `CLOUDFLARE_AI_TOKEN` |
| `xai` | `remote` | `XAI_API_KEY` |

The kind is `local` exactly when `PROVIDERS[id].local` is `true`.

The supported permission policies mirror the curator runner's request check in `packages/curator-runner/src/index.ts`, line 723. That check fails every Curator Run whose `permissionPolicy` is not `curator-default` with `invalid_request`.

| `permissionPolicyId` | Supported |
|---|---|
| `curator-default` | yes |

The router returns `capability_mismatch` for any of these:

- a `harnessId` that is missing from the catalog;
- an unsupported `(harnessId, modelProviderId)` pair;
- a `permissionPolicyId` that is missing from the supported permission policy table.

The reviewed catalog is the closed world for compatibility. The router cannot assign a profile that the runner would reject on these grounds.

The receipt records `catalogVersion`. Any change to the catalog requires a new catalog version and the parity test in the acceptance matrix.

## Host evidence projection

`projectHostDescription` turns a raw `describe()` result into a `RoutingDescription`. It returns `null` when the raw value is not a plain object, has no grammar-valid `hostId`, or when `evidence` is malformed.

`DescriptionEvidence` has the closed shape `{ observedAtMs, credentialInventoryComplete, harnessInventoryComplete, localModelInventoryComplete }`.

### Credentials

The Docker Host Adapter has two credential sources:

- **Credential directory:** a directory that cannot be read becomes an empty list through `readdir(dir).catch(() => [])` (`packages/curator-host-docker/src/adapter.ts`, line 242).
- **1Password:** when `op --version` succeeds, the adapter reports the configured 1Password credential names (line 249). This proves that the CLI runs. It does not prove that any secret value is readable. When the check fails, no names are added.

Credential availability therefore means configured credential-name presence. `available: true` never asserts that the secret value is readable at runtime. An unreadable value surfaces when the Curator Run starts, outside the router.

For each catalog credential name, `projectHostDescription` sets `available` as follows:

- `true` when the name appears in raw `credentials`;
- `false` only when `evidence.credentialInventoryComplete` is `true`. That flag means the Host Adapter or the caller proves that every configured credential source was enumerated cleanly: every directory listing and entry check succeeded, and the 1Password CLI check succeeded when 1Password is configured;
- `null` (unknown) in every other case. In a raw list, an absent name does not prove that the credential is missing.

### Other host facts

- **Harnesses:** a catalog Harness that is missing from the raw list gets `installed: false` only when `evidence.harnessInventoryComplete` is `true`, and `installed: null` otherwise. The Docker adapter skips image-inspect failures without reporting them, so a skipped Harness is not proven absent.
- **Local models:** `localModels.complete` equals `evidence.localModelInventoryComplete`. Only loopback endpoints count, using the curator runner's loopback rule. Endpoint URLs are never projected.
- **Container runtime:** raw `container: null` projects to `containerRuntime: null`. The Docker adapter reports `container: null` when its Docker version check fails, and that cannot tell "no Docker" apart from "Docker unreachable". A raw `container` object projects to `containerRuntime: true`. Only a Host Adapter that proves absence can produce `false`.
- **Egress claim:** raw `container.egressAllowlist: true` projects to `restrictsEgress: true`. Raw `container: null` projects to `restrictsEgress: null`, so both runtime and egress are unknown. A raw `container` object with `egressAllowlist: false` projects to `containerRuntime: true` and `restrictsEgress: null`. In that case the Docker version check succeeded and the proxy image inspection failed. That establishes that the runtime is present. It leaves the egress capability claim unestablished, because a failed proxy image inspection does not prove that egress is unrestricted.

Until a Host Adapter reports completeness evidence, Prepare must pass `false` for every completeness flag. On the current Docker adapter, any Candidate that needs a missing credential is then `description_unknown`, never `capability_mismatch`. A later change, reviewed under the Host Adapter contract, may add completeness evidence to `describe()`. That change is outside this spec's PR.

## Evaluation

The router checks decision-scope gates first, in this order. The first gate that fails becomes the Abstention.

1. `snapshot_unknown`: the envelope fails ([Snapshot](#snapshot)).
2. `request_unknown`: one of the four request members is missing or fails its rule.
3. `policy_unknown`: the policy is malformed or contradictory, or has an empty list. This is evaluated only after the envelope and `request` pass.
4. `policy_stale`: the policy is older than `effective.policy`.
5. `policy_denied`: no rule matches `(request.repository, request.riskTier)`.
6. `inventory_unknown`: `profiles` is malformed, has a duplicate, or exceeds its cap.
7. `no_candidates`: `profiles` is empty.

When any of these gates fires, the receipt has zero Candidate rows.

Otherwise the router evaluates every profile as a Candidate and gives each one exactly one state and one Reason code. For each Candidate, the first check that fails decides the result:

1. **Policy:** the Candidate is `policy_denied` when its `profileId` is not a `profileId` in the matched rule's `grants`, or when its `permissionPolicyId` is not in the matched rule's `permissionPolicyIds`.
2. **Catalog:** the Candidate is `capability_mismatch` in any of these cases:
   - its `harnessId` is not in the catalog;
   - its `(harnessId, modelProviderId)` pair is unsupported;
   - its `permissionPolicyId` is not a supported permission policy.
3. **Description presence:** the Candidate is `description_unknown` when its `hostId` has no known description record ([Observed list rules](#observed-list-rules)), or when that record's `observedAtMs` is after `evaluatedAtMs`. It is `description_stale` when the record is older than `effective.description`.
4. **Description facts:** these are checked in this order:
   1. `containerRuntime`
   2. `restrictsEgress`
   3. Harness `installed`
   4. Harness `version`, which must be byte-equal to `harnessVersion`
   5. the provider requirement

   For a `remote` provider, the requirement is the catalog credential's `available`. For a `local` provider, the requirement is that `modelId` appears in `localModels.modelIds`. If the model is not listed, the requirement counts as `false` when `localModels.complete` is `true` and as `null` otherwise.

   The first fact that is `null` yields `description_unknown`. The first fact that is `false`, or is a version mismatch, yields `capability_mismatch`.
5. **Qualification:** the Candidate is `qualification_unknown` when its `profileId` has no known Qualification record, or when `qualifiedAtMs` is after `evaluatedAtMs`. It is `not_qualified` when `outcome` is `failed`, when `profileRevision` differs from the profile's `revision`, or when `hostId` differs. It is `qualification_stale` when the record is older than `effective.qualification`.
6. **Capacity:** the Candidate is `capacity_unknown` when its `hostId` has no known capacity record, or when `observedAtMs` is after `evaluatedAtMs`. It is `capacity_stale` when the record is older than `effective.capacity`. It is `at_capacity` when `inFlight >= maxConcurrent`.
7. Otherwise the Candidate is `eligible`.

If no Candidate is eligible, the router abstains with `no_eligible_candidates` and still records every Candidate row. An unknown Candidate never wins. The router never falls back to a default host or an earlier Assignment.

## Ordering and tie-breakers

The router ranks eligible Candidates by these keys, in order:

1. `priority` from the Candidate's entry in the matched rule's `grants`, lowest first. This is the reviewed preference.
2. Headroom, `maxConcurrent - inFlight` for the Candidate's host, highest first.
3. `hostId`, ascending by byte order.
4. `profileId`, ascending by byte order.

Each key is reachable:

- Equal priorities are allowed, which makes headroom reachable.
- Two hosts can report equal headroom, which makes `hostId` reachable.
- Two profiles on the same host share that host's headroom and `hostId`, which makes `profileId` reachable.

`profileId` is unique, so the ranking is a total order. Ranking uses no randomness, wall-clock time, input array position or display alias. The top-ranked Candidate is `selected` and becomes the Assignment. Every other eligible Candidate is `outranked`. Eligible rows get `rank` values 1, 2 and so on, in ranking order.

The decision is invariant under any permutation of these collections:

- `profiles`, `descriptions`, `qualifications` and `capacity`;
- `policy.rules`, and each rule's `grants` and `permissionPolicyIds`;
- each description's `harnesses`, `credentials` and `localModels.modelIds`.

The receipt orders collections canonically:

- Candidate rows by `profileId` byte order.
- `matchedRule.grants` by `profileId` byte order.
- `matchedRule.permissionPolicyIds` by byte order.

## Reason codes

`shared-contracts` holds the versioned Reason code registry as `WORK_ROUTER_REASON_CODES`. Each entry has a code, a scope and, for Candidate scope, a state. Reason codes are fixed values and never free text. Adding a code increases `registryVersion`. An existing code's meaning never changes.

Decision-only codes appear only as an Abstention and never on a Candidate row:

| Code | Meaning |
|---|---|
| `snapshot_unknown` | The top-level envelope or `evaluatedAtMs` is missing or invalid |
| `request_unknown` | A routed request member is missing or invalid, after the envelope passes |
| `policy_unknown` | The policy is malformed or contradictory, including an empty or duplicated `grants` or `permissionPolicyIds`; evaluated only after the envelope and `request` pass |
| `policy_stale` | The policy is older than `min(policy.maxAgeMs.policy, limits.maxPolicyAgeMs)`, which includes every policy older than `limits.maxPolicyAgeMs` |
| `inventory_unknown` | `profiles` is malformed, has a duplicate, or exceeds its cap |
| `no_candidates` | `profiles` is empty |
| `no_eligible_candidates` | Candidates were evaluated and none is eligible |

Candidate-only codes appear only on Candidate rows:

| Code | State | Meaning |
|---|---|---|
| `selected` | `eligible` | The top-ranked eligible Candidate; it becomes the Assignment |
| `outranked` | `eligible` | Eligible, but ranked below `selected` |
| `capability_mismatch` | `excluded` | The catalog (Harness, provider pair or permission policy) or a proven host fact rules the Candidate out |
| `not_qualified` | `excluded` | The Qualification failed, or belongs to another revision or host |
| `at_capacity` | `excluded` | `inFlight >= maxConcurrent` |
| `description_unknown` | `unknown` | The host description is missing, malformed, duplicated, dated in the future, or reports a required fact as unknown |
| `description_stale` | `unknown` | The host description is older than its effective budget |
| `qualification_unknown` | `unknown` | The Qualification record is missing, duplicated, malformed, or dated in the future |
| `qualification_stale` | `unknown` | The Qualification is older than its effective budget |
| `capacity_unknown` | `unknown` | The capacity record is missing, duplicated, malformed, or dated in the future, including when `capacity` is `[]` |
| `capacity_stale` | `unknown` | The capacity record is older than its effective budget |

One code is shared by both scopes and has one definition:

| Code | Scope | State on a Candidate | Meaning |
|---|---|---|---|
| `policy_denied` | decision and Candidate | `excluded` | Reviewed policy does not grant this work. At decision scope, no rule matches `(request.repository, request.riskTier)`. At Candidate scope, the Candidate's `profileId` is not granted by the matched rule, or its `permissionPolicyId` is not in the matched rule's `permissionPolicyIds` |

## Receipt

The receipt is a single JSON object with the contract `home.work-assignment-receipt/v1`. The receipt is not an Activity Event.

### Canonical encoding

The receipt is encoded with the canonical encoder exported from `shared-contracts`. If that encoder does not exist yet, this slice adds it. The encoding follows RFC 8785 (JSON Canonicalization Scheme):

- Object keys are sorted by comparing their UTF-16 code units, as RFC 8785 requires. This is not Unicode code point order, which differs for keys outside the Basic Multilingual Plane. Every receipt key is ASCII, and for ASCII keys UTF-16 code unit order equals byte order. For example, uppercase sorts before `_`, which sorts before lowercase.
- There is no insignificant whitespace.
- Every number is an integer. No receipt field holds a floating-point value.
- The output is UTF-8 without a byte-order mark and without a trailing newline.

### Members

| Member | Content |
|---|---|
| `contract` | `home.work-assignment-receipt/v1` |
| `advisory` | Always `true` in v1; the receipt grants no execution authority |
| `trustRoot` | Always `profile-qualification-v1` in v1 |
| `outcome` | `assigned` or `abstained` |
| `assignment` | When assigned: the selected profile's `profileId`, `profileRevision`, `hostId`, `harnessId`, `harnessVersion`, `modelProviderId`, `modelId` and `permissionPolicyId`. Otherwise `null` |
| `abstention` | `{ "reasonCode": <decision code> }` when abstained, otherwise `null` |
| `evaluatedAtMs` | The evaluation instant, or `null` under `snapshot_unknown` |
| `request` | `{ repository, requestId, riskTier }`, or `null` when unknown |
| `policy` | `{ policyId, revision, reviewedAtMs, declaredMaxAgeMs, effectiveMaxAgeMs, matchedRule }` once the policy is valid, otherwise `null`. `matchedRule` is `null` until it is resolved. It otherwise holds `{ grants, permissionPolicyIds, repository, riskTier }` with both sets in canonical order |
| `limits` | The `RouterLimits` the router was configured with |
| `catalogVersion` | The compatibility catalog version |
| `registryVersion` | The Reason code registry version |
| `candidates` | One row per Candidate, sorted by `profileId` byte order. Each row has the profile fields, `state`, `reasonCode`, `rank` (an integer for eligible rows, otherwise `null`) and `evidence` |

### Candidate evidence

`evidence` is a closed object with exactly three members: `description`, `qualification` and `capacity`. Each member belongs to the gate that reads that observed input:

- The description gate covers steps 3 and 4 of the Candidate checks.
- The Qualification gate is step 5.
- The capacity gate is step 6.

A gate is visited when the Candidate's evaluation reaches it. An unvisited gate's member is exactly `null`. It never carries data from an input the router did not use for that Candidate. A visited gate's member is an object whose facts are each `null` when unknown:

| Member | Shape when visited |
|---|---|
| `description` | `{ observedAtMs }` |
| `qualification` | `{ outcome, profileRevision, qualifiedAtMs }` |
| `capacity` | `{ inFlight, maxConcurrent, observedAtMs }` |

If a gate is visited and finds no known record, every fact in its object is `null`. Some examples:

- A `policy_denied` or catalog `capability_mismatch` Candidate has all three members `null`.
- A `description_unknown` Candidate has a `description` object, with `qualification: null` and `capacity: null`.
- An eligible Candidate has all three objects.

`evidence` never holds a credential name or value, an endpoint URL, a host owner or login, or any Work Request text.

### Example

Here is an assigned receipt under the v1 trust root, pretty-printed for reading. The canonical bytes have no whitespace.

The example shows four things:

- A Cloudflare Candidate whose `modelId` starts with `@`.
- Two grants that share a `priority`.
- The `matchedRule` sets in canonical order.
- A `description_unknown` Candidate whose unvisited Qualification and capacity gates are `null`.

```json
{
  "abstention": null,
  "advisory": true,
  "assignment": {
    "harnessId": "codex",
    "harnessVersion": "0.42.0",
    "hostId": "galadriel",
    "modelId": "gpt-5-codex",
    "modelProviderId": "openai",
    "permissionPolicyId": "curator-default",
    "profileId": "curator-galadriel-codex",
    "profileRevision": 7
  },
  "candidates": [
    {
      "evidence": {
        "capacity": {
          "inFlight": 0,
          "maxConcurrent": 2,
          "observedAtMs": 1796893180000
        },
        "description": {
          "observedAtMs": 1796893140000
        },
        "qualification": {
          "outcome": "passed",
          "profileRevision": 7,
          "qualifiedAtMs": 1796806800000
        }
      },
      "harnessId": "codex",
      "harnessVersion": "0.42.0",
      "hostId": "galadriel",
      "modelId": "gpt-5-codex",
      "modelProviderId": "openai",
      "permissionPolicyId": "curator-default",
      "profileId": "curator-galadriel-codex",
      "profileRevision": 7,
      "rank": 1,
      "reasonCode": "selected",
      "state": "eligible"
    },
    {
      "evidence": {
        "capacity": {
          "inFlight": 0,
          "maxConcurrent": 2,
          "observedAtMs": 1796893180000
        },
        "description": {
          "observedAtMs": 1796893140000
        },
        "qualification": {
          "outcome": "passed",
          "profileRevision": 2,
          "qualifiedAtMs": 1796810400000
        }
      },
      "harnessId": "hermes",
      "harnessVersion": "0.15.2",
      "hostId": "galadriel",
      "modelId": "@cf/nvidia/nemotron-3-120b-a12b",
      "modelProviderId": "cloudflare",
      "permissionPolicyId": "curator-default",
      "profileId": "curator-galadriel-hermes-cf",
      "profileRevision": 2,
      "rank": 2,
      "reasonCode": "outranked",
      "state": "eligible"
    },
    {
      "evidence": {
        "capacity": null,
        "description": {
          "observedAtMs": 1796893100000
        },
        "qualification": null
      },
      "harnessId": "claude-code",
      "harnessVersion": "2.1.0",
      "hostId": "wsl-main",
      "modelId": "claude-opus-5-5",
      "modelProviderId": "anthropic",
      "permissionPolicyId": "curator-default",
      "profileId": "curator-wsl-claude",
      "profileRevision": 3,
      "rank": null,
      "reasonCode": "description_unknown",
      "state": "unknown"
    }
  ],
  "catalogVersion": 1,
  "contract": "home.work-assignment-receipt/v1",
  "evaluatedAtMs": 1796893200000,
  "limits": {
    "maxCapacityAgeMs": 300000,
    "maxDescriptionAgeMs": 3600000,
    "maxPolicyAgeMs": 2592000000,
    "maxQualificationAgeMs": 604800000
  },
  "outcome": "assigned",
  "policy": {
    "declaredMaxAgeMs": {
      "capacity": 300000,
      "description": 3600000,
      "policy": 2592000000,
      "qualification": 604800000
    },
    "effectiveMaxAgeMs": {
      "capacity": 300000,
      "description": 3600000,
      "policy": 2592000000,
      "qualification": 604800000
    },
    "matchedRule": {
      "grants": [
        { "priority": 1, "profileId": "curator-galadriel-codex" },
        { "priority": 2, "profileId": "curator-galadriel-hermes-cf" },
        { "priority": 1, "profileId": "curator-wsl-claude" }
      ],
      "permissionPolicyIds": ["curator-default"],
      "repository": "Zero-State-LLC/Homer",
      "riskTier": "low"
    },
    "policyId": "homer-routing",
    "reviewedAtMs": 1796774400000,
    "revision": 4
  },
  "registryVersion": 1,
  "request": {
    "repository": "Zero-State-LLC/Homer",
    "requestId": "WR-2026-12-10-knowledge-flags",
    "riskTier": "low"
  },
  "trustRoot": "profile-qualification-v1"
}
```

## Human-identity invariance

Routing must not depend on any human identity. The decision does not change with which developer or which person is involved.

- `projectWorkRequest` removes `who` and `requestedBy` before the snapshot is built. `projectHostDescription` removes host owner, login, account, session and display-name attributes. If such a member still reaches `route`, the router ignores it.
- Raw Work Requests that differ only in `who`, `requestedBy.sourceAccount` or `requestedBy.actorId` project to byte-identical requests and yield byte-identical receipts. Two raw host descriptions that differ only in a host owner or login attribute behave the same way.
- A `hostId` is a reviewed machine identifier, not an Actor. An Identity Binding never maps to a `hostId`.
- Actor, Accountable Human and Identity Binding remain the basis for attributing the action that later applies an Assignment. They are never inputs to that Assignment.

## Trust root

[ADR 007](../adr/007-work-assignment-router-trust.md) names a weaker trust root for v1. A Candidate is trusted when two things hold: a reviewed Curator Profile names its host, and that profile's current revision has a fresh, passing Qualification on that host.

The target trust root is a host bound through the runner controller's enrollment. The scoped runner controller and runner lifecycle code (#38, #39) has progressed, but per-Candidate enrollment evidence is outside v1. No snapshot member carries it, and this spec does not rely on it. A later reviewed slice must add enrollment evidence as a new trust root value.

When every v1 gate passes for a Candidate, rank it with the other eligible Candidates. Select the first-ranked Candidate and record `advisory: true` and `trustRoot: "profile-qualification-v1"` on the receipt. A human decides whether to apply the Assignment.

## Workflows

1. **Prepare** (caller-side, with I/O, outside `packages/work-router`):
   1. Read the Work Request produced by the Emitter, and build `request` with `projectWorkRequest`. An unreadable Work Request projects to `{}`, which yields `request_unknown`.
   2. Read the current reviewed routing policy revision and the reviewed Curator Profiles with `JSON.parse`. An unreadable policy is passed as `{}`, which yields `policy_unknown`. An unreadable profile store is passed as `[{}]`, which yields `inventory_unknown`. It is never passed as `[]`, because `[]` would assert that there are no Candidates.
   3. Call `describe()` once for each distinct `hostId` named by a profile, and project each result with `projectHostDescription`, passing only the evidence the adapter can actually prove. Prepare verifies that the `hostId` reported by `describe()` equals the exact reviewed `hostId` it queried (`packages/curator-runner/src/index.ts:125`); a mismatched response is discarded and never attributed to another host. A rejected `describe()` promise, a mismatched `hostId` or a `null` projection is recorded as absent evidence for the queried `hostId`: Prepare adds no entry for it and continues. That host's Candidates become `description_unknown`. One unreachable host cannot suppress a healthy Candidate on another host.
   4. Read the latest Qualification per profile. A profile whose record cannot be read gets no entry.
   5. Read per-host capacity from Homer's own Curator Run records and reviewed host concurrency limits. When that evidence is unavailable, pass `capacity: []`.
   6. Read the clock once to set `evaluatedAtMs`.

   Prepare never omits a top-level member and never fills a missing fact with a default.
2. **Evaluate:** call `createWorkRouter(limits).route(snapshot)` with `limits` from reviewed configuration. The result is receipt bytes and nothing else.
3. **Review:** the operator reads the receipt: the outcome, each Candidate's state and Reason code, the trust root, and the effective budgets. A difference such as "the router chose host B while profile A is active" is shown as a visible state. Applying an Assignment is not part of v1. It would be a separate action, accepted on its own, that an operator takes through the compare-and-swap switch of the active Curator Profile that the accepted Curator Profile contract specifies. The reviewed tree does not yet implement that switch handler.
4. **Replay** ([Replay](#replay)): store the replay snapshot next to the receipt bytes and the limits, then run Evaluate again on the stored snapshot and compare the bytes.
5. **Batch:** a run window evaluates each Work Request with its own `route` call. The calls share every snapshot member except `request`, including `evaluatedAtMs`. Receipts are ordered strictly as follows: (1) receipts with a non-null `request.requestId` come before receipts with `request: null` (for example, an unreadable Work Request that projects to `{}`); (2) among receipts with a `requestId`, ascending UTF-8 byte order of `request.requestId`; (3) ties between repeated `requestId`s, and ordering among multiple `request: null` receipts, are broken by ascending UTF-8 byte order of the full canonical receipt bytes, and receipts with identical bytes are interchangeable. Batch order therefore does not depend on input order. There is no batch-specific routing mode and no capacity accounting across requests. A batch can therefore recommend more work for one host than it has free slots. The operator resolves that during Review.

## Replay

The stored replay snapshot is the canonical encoding of `projectReplaySnapshot(snapshot)`. The projection allowlists fields in every input: `request`, `policy`, `profiles`, `descriptions`, `qualifications` and `capacity`. It never copies a member just because it is present. It follows these rules:

1. If the snapshot fails the envelope check, the replay snapshot is `{}`.
2. Otherwise, the seven top-level members are kept. Inside each input, at every nesting level, only the members this spec names for that position are copied.
3. Validate the complete `profiles` inventory against [Profiles](#profiles) before forming any reviewed set. If the inventory is malformed, duplicated or over its cap, store `[{}]` for `profiles` and use empty profile-derived sets in rule 5. This preserves `inventory_unknown` if evaluation reaches that gate. A valid empty inventory stays `[]`. All other arrays keep their length and order. An entry of an object array is projected by its object schema, and an entry that is not an object becomes `{}`. An entry of a string array (`permissionPolicyIds` and `localModels.modelIds`) is copied when it is a string matching its member grammar, subject to rule 5, and otherwise becomes `{}`.
4. A leaf value, meaning a string, number, boolean or `null`, is copied only when it satisfies its own member rule for type, grammar or range. Otherwise it is replaced with `{}`. A container of the wrong JSON type is also replaced with `{}`. Cross-member contradictions, such as an instant after `evaluatedAtMs`, are not member rules, so those values are copied.
5. Every observed identifier, version, model or credential-name string in `descriptions`, `qualifications` and `capacity` that passes rule 4 is sanitized by category. Each category has a reviewed set and an unreviewed sentinel prefix:

   - `hostId` (`descriptions[].hostId`, `qualifications[].hostId`, `capacity[].hostId`): reviewed set = valid `hostId` values in `profiles`; prefix `"unreviewed-host"`, suffixes `.1`, `.2`, and so on.
   - `profileId` (`qualifications[].profileId`): reviewed set = valid `profileId` values in `profiles`; prefix `"unreviewed-profile"`, suffixes `.1`, `.2`, and so on.
   - `harnessId` (`descriptions[].harnesses[].harnessId`): reviewed set = valid `harnessId` values in `profiles` together with those in the static compatibility catalog; prefix `"unreviewed-harness"`, suffixes `.1`, `.2`, and so on.
   - `harnessVersion` (`descriptions[].harnesses[].version`): reviewed set = valid `harnessVersion` values in `profiles`; prefix `"0.unreviewed"`, suffixes `.1`, `.2`, and so on.
   - `modelId` (`descriptions[].localModels.modelIds[]`): reviewed set = valid `modelId` values in `profiles`; prefix `"unreviewed-model"`, suffixes `.1`, `.2`, and so on.
   - credential `name` (`descriptions[].credentials[].name`): reviewed set = credential names in the static compatibility catalog; prefix `"UNREVIEWED_CRED"`, suffixes `_1`, `_2`, and so on.

   Within each category the mapping is a deterministic bijection, assigned in canonical section order (`descriptions`, then `qualifications`, then `capacity`) by order of first appearance. An observed string in the category's reviewed set is copied verbatim. Before any sentinel is allocated, every reviewed value and every raw observed value in that category is reserved, and each distinct unreviewed string is mapped to the first unused sentinel in that category that collides with neither any reviewed value nor any raw observed value in that category. Every later occurrence of the same raw unreviewed string in that category maps to the same sentinel. Exact array lengths and record counts, cross-entry key collisions, and duplicate-key detection are therefore preserved. A sentinel matches no reviewed value, so match, mismatch and qualification outcomes are unchanged, and unreviewed observed labels are never persisted.
6. A closed reviewed object that has an unknown member is replaced with `{}`. Closed reviewed objects are `policy`, `policy.maxAgeMs`, a rule, a grant and a profile.

`{}` never satisfies a member rule, and every closed shape in this spec has required members. Each replacement therefore keeps the same Reason code, so `route(projectReplaySnapshot(s))` equals `route(s)` byte for byte. The stored snapshot holds only grammar-checked identifiers, integers, booleans, enumerated strings and contract names. It never holds an ignored member, an invalid value, or a human-identity or secret attribute.

Any byte difference on replay is a defect, unless `catalogVersion` or `registryVersion` differs, in which case the difference is reported as version drift. A follow-up persistence slice decides where receipts and replay snapshots are stored long-term. They are never stored in the Event Ledger.

## Test and acceptance matrix

The tests are table-driven, pure-function tests, written test-first, in the same style as the Buzz mapper tests.

| ID | Package | Fixture | Expected |
|---|---|---|---|
| T01 | `packages/work-router` | Snapshot is `null` or an array, or has an extra or missing top-level member, including a missing `capacity` | `snapshot_unknown`, zero Candidate rows, `evaluatedAtMs: null`, `request: null`, `policy: null` |
| T02 | `packages/work-router` | `evaluatedAtMs` missing, `-1`, `1.5`, or above `Number.MAX_SAFE_INTEGER`, with a valid policy | `snapshot_unknown`, never `policy_unknown` |
| T03 | `packages/work-router` | Valid envelope and request; `policy` is an object with a missing `revision` | `policy_unknown`, never `snapshot_unknown` |
| T04 | `packages/work-router` | `request.repository` outside `Zero-State-LLC/`, or an unknown `riskTier`, together with an invalid policy | `request_unknown` (never `policy_unknown`), `request: null`, invalid value not echoed |
| T05 | `packages/work-router` | A rule with empty `grants`; separately, empty `permissionPolicyIds`; separately, a repeated grant `profileId` | `policy_unknown` in every case |
| T06 | `packages/work-router` | Two rules with the same `(repository, riskTier)`, or `reviewedAtMs` after `evaluatedAtMs` | `policy_unknown` |
| T07 | `packages/work-router` | Ceiling `limits.maxPolicyAgeMs` is 30 days. (a) Policy age 2 days, declared 1 day. (b) Policy age 2 days, declared 3 days. (c) Policy age 31 days, declared 60 days | (a) `policy_stale`, effective 1 day. (b) Not stale, effective 3 days. (c) `policy_stale`, declared 60 days, effective 30 days |
| T08 | `packages/work-router` | Policy age exactly equal to the effective budget | Not stale |
| T09 | `packages/work-router` | No rule matches the request | Decision `policy_denied`, zero Candidate rows |
| T10 | `packages/work-router` | `profileId` not granted; separately, `permissionPolicyId` not in `permissionPolicyIds` | Candidate `policy_denied`, state `excluded`, all `evidence` members `null` |
| T11 | `packages/work-router` | `profiles` empty; separately, a duplicate `profileId` or an unknown profile member | `no_candidates`; `inventory_unknown` |
| T12 | `packages/work-router` | `(claude-code, openai)` pair, or a `harnessId` not in the catalog | `capability_mismatch` |
| T13 | `packages/work-router` | Unreadable credential directory: raw `credentials: []` with `credentialInventoryComplete: false`, `anthropic` profile | Projected `available: null`; Candidate `description_unknown` |
| T14 | `packages/work-router` | Verified empty sources: raw `credentials: []` with `credentialInventoryComplete: true`, `anthropic` profile | Projected `available: false`; Candidate `capability_mismatch` |
| T15 | `packages/work-router` | `restrictsEgress` set to `null`, `false`, `true`, and the string `"yes"` | `description_unknown`, `capability_mismatch`, passes, `description_unknown` |
| T16a | `packages/work-router` | Docker version check fails: raw `container: null` | `containerRuntime: null`, `restrictsEgress: null`; Candidate `description_unknown` on the runtime fact |
| T16b | `packages/work-router` | Docker version succeeds and proxy image inspection fails: raw `container: { runtime: "docker", egressAllowlist: false }` | `containerRuntime: true`, `restrictsEgress: null`; Candidate `description_unknown` on the egress fact |
| T17 | `packages/work-router` | Installed Harness version differs by one byte or by case | `capability_mismatch` |
| T18 | `packages/work-router` | `local` provider, model not listed, `localModels.complete` set to `false` and then `true` | `description_unknown`, then `capability_mismatch` |
| T19 | `packages/work-router` | Qualification failed, wrong revision, or wrong host; separately, a stale Qualification | `not_qualified`; `qualification_stale` |
| T20 | `packages/work-router` | `inFlight` equal to `maxConcurrent`; capacity record missing; capacity dated in the future | `at_capacity`; `capacity_unknown`; `capacity_unknown` |
| T21 | `packages/work-router` | Every Candidate unknown or excluded | `no_eligible_candidates`, with every Candidate row present |
| T22 | `packages/work-router` | Four ranking fixtures. (a) Priorities 1 and 2, where the priority-2 host has more headroom. (b) Equal priority, headroom 3 and 1. (c) Equal priority and headroom on hosts `host-a` and `host-b`, where the `host-a` profile has the larger `profileId`. (d) Equal priority, same host, two profiles. Each fixture is repeated with every input array and each rule's `grants` reversed | (a) Priority 1 is `selected`. (b) Headroom 3 is `selected`. (c) `host-a` is `selected`. (d) The smaller `profileId` is `selected`. Every other eligible row is `outranked` with ranks in order, and the reversed fixtures give identical bytes |
| T23 | `packages/work-router` | Human-identity invariance, request: raw Work Requests that differ in `who`, `requestedBy.sourceAccount` and `requestedBy.actorId`, passed through `projectWorkRequest`. Separately, a snapshot whose `request` still carries those members | Byte-identical projections and receipts; the extra members do not change the receipt bytes |
| T24 | `packages/work-router` | Human-identity invariance, hosts: two raw descriptions identical except for host owner and login attributes | Identical projections and byte-identical receipts |
| T25 | `packages/work-router` | Replay determinism over every fixture in this matrix: evaluate twice; evaluate `projectReplaySnapshot` of the snapshot; permute every order-insensitive collection listed in [Ordering and tie-breakers](#ordering-and-tie-breakers) | Byte-identical receipts in all cases for every fixture, with `matchedRule.grants` and `permissionPolicyIds` in canonical order in the receipt; in the stored replay snapshot, including fixtures whose snapshots carry non-empty `permissionPolicyIds` and mixed reviewed/unreviewed `localModels.modelIds`, valid `permissionPolicyIds` and reviewed `localModels.modelIds` survive verbatim while each unreviewed `localModels.modelIds` entry is replaced by its Replay rule 5 mismatch sentinel |
| T26 | `packages/work-router` | Batch ordering: (a) N valid requests with distinct IDs compared with N single `route` calls; (b) a batch that includes an unreadable Work Request (`request: null`); (c) repeated `requestId`s and multiple `request: null` receipts, each submitted in several input permutations | (a) Byte-identical receipts in ascending `requestId` byte order. (b) The `request: null` receipt comes after every receipt that carries a `requestId`. (c) Ties and `request: null` receipts are ordered by canonical receipt bytes, and the batch output is byte-identical whatever the input order |
| T27 | `packages/work-router` | Sentinel strings placed in `pain`, `doneWhen`, credential values, endpoint URLs and owner attributes | No sentinel appears in any receipt |
| T28 | `packages/work-router` | Static guard on the package source | No `node:` import; no `fetch`, `Date`, `Math.random` or `performance`; no store, network or model client; no access to the Curator Profile store; no dependency other than `shared-contracts` |
| T29 | `packages/work-router` | `createWorkRouter` with a limit of zero, a negative value, a non-integer, or a value above `Number.MAX_SAFE_INTEGER` | Throws `RangeError`; `route` and the projection functions never throw for any JSON input |
| T30 | `shared-contracts` | Decision-scope versus Candidate-scope registry | Decision-only codes never appear on a row; Candidate-only codes never appear as an Abstention; `policy_denied` has one entry with both scopes; every emitted code is registered |
| T31 | `shared-contracts` | Identifier grammars | 128 characters accepted and 129 rejected; leading `.`, `-` or `:` rejected; non-ASCII rejected; `A` and `a` distinct; `+`, `/` and `@` accepted only in version and model strings; leading `@` accepted only by the model grammar, so `@cf/nvidia/nemotron-3-120b-a12b` and `@cf/meta/llama-3.3-70b-instruct-fp8-fast` pass the model grammar and fail the version and technical grammars |
| T32 | `shared-contracts` | Canonical encoder: (a) key-order golden fixture with keys `B`, `_`, `a`, U+1F600 and U+FB01; (b) the T34 assigned receipt | (a) Output equals an expected-byte golden file containing the UTF-8 of `{"B":1,"_":2,"a":3,"<U+1F600>":4,"<U+FB01>":5}`, with the non-ASCII keys as bytes `F0 9F 98 80` and `EF AC 81`. This is UTF-16 code unit order: code point order would put U+FB01 first. (b) Output equals a checked-in expected-byte golden file. Neither output has whitespace, a byte-order mark or a trailing newline |
| T33 | `packages/curator-runner` (parity test file only) | Catalog parity with `PROVIDERS`, `HARNESS_PROVIDERS` and the runner's permission policy check | Identical Harness-to-provider pairs, provider kinds and credential names. `runCurator` does not return `invalid_request` for any catalog permission policy, and returns `invalid_request` for one that is not in the catalog |
| T34 | `packages/work-router` | Two Candidates pass every v1 gate under `profile-qualification-v1` | Both Candidates are `eligible` and ranked. The receipt selects the first-ranked Candidate and records `outcome: "assigned"`, `trustRoot: "profile-qualification-v1"` and `advisory: true`. |
| T35 | `packages/work-router` | Cloudflare profile (`hermes`, `cloudflare`, `modelId` `@cf/nvidia/nemotron-3-120b-a12b`) alongside a `codex`/`openai` Candidate, both fully supported | Never `inventory_unknown`; both rows present with `modelId` echoed byte-exact; both eligible and ranked by `priority` |
| T36 | `packages/work-router` | A Candidate with `permissionPolicyId` `curator-strict`, granted by the matched rule and grammar-valid, alongside an eligible `curator-default` Candidate | `curator-strict` Candidate `capability_mismatch`, state `excluded`; the `curator-default` Candidate is `selected` |
| T37 | `packages/work-router` | Description older than `effective.description` by 1 ms | Candidate `description_stale`, state `unknown` |
| T38 | `packages/work-router` | Capacity record older than `effective.capacity` by 1 ms | Candidate `capacity_stale`, state `unknown` |
| T39 | `packages/work-router` | `qualifications` holds a record only for another profile | Candidate `qualification_unknown`, state `unknown`, with `capacity: null` in its evidence |
| T40 | `packages/work-router` | (a) Prepare output after host A's `describe()` rejected: `descriptions` holds only host B. (b) Spoofing: host A's `describe()` returns a description naming host B while host B's `describe()` rejects | (a) Host A's Candidates `description_unknown`; host B's eligible Candidate `selected`. (b) The mismatched response is discarded; host A's and host B's Candidates are `description_unknown`; host B never wins on host A's report |
| T41 | `packages/work-router` | `capacity: []` with one Candidate excluded by policy, one `not_qualified`, and two that pass Qualification | `policy_denied` and `not_qualified` unchanged; the two others `capacity_unknown`; decision `no_eligible_candidates` |
| T42 | `packages/work-router` | Privacy-safe replay. Distinct canary strings are placed in: `who`; `requestedBy.sourceAccount`; `requestedBy.actorId`; `pain`; raw host owner and login; an unknown member in a projected description, a Qualification and a capacity entry; an unknown member of `policy` and of a profile (in separate fixtures); invalid values of `restrictsEgress` and `outcome`; the grammar-valid URL canary `https://example.invalid/private` as an observed Docker Harness `version` for an unused or mismatched Harness; a grammar-valid wrong-host canary `hostId` on a `qualifications[]` row for a reviewed `profileId` (which yields `not_qualified`); and grammar-valid unreviewed `hostId` canaries on unmatched `descriptions[]` and `capacity[]` rows, including a pair of rows with the same unmatched `hostId` and an unreviewed wrong-host canary whose raw value is literally `"unreviewed-host.1"`, asserting that `"unreviewed-host.1"` never appears in the receipt or stored replay snapshot bytes | Also exercise an invalid inventory with a grammar-valid private host label on a profile with an unknown member, then on a profile missing a required member. Put the same label on an unmatched capacity row. Each stored inventory is `[{}]` and supplies no reviewed host labels. Positive control: each canary is found in the raw fixture bytes. No canary appears in the receipt bytes or the stored replay snapshot bytes. Record counts and duplicate-key detection for the duplicate unmatched `hostId` pair are unchanged after projection. `route(projectReplaySnapshot(s))` equals `route(s)` byte for byte |
| T43 | `packages/work-router` | Unvisited-gate evidence: Candidates stopped at policy, catalog, description, Qualification and capacity, and an eligible Candidate | Each unvisited gate's member is exactly `null`; each visited gate's member has the documented shape; no row carries data from a gate it did not reach |

Acceptance requires all of the following:

- Every row passes with the expected result in the matrix.
- The repository's existing typecheck, lint and test gates pass.
- The implementation PR changes no package other than `packages/work-router` and `shared-contracts`. The one exception is the T33 parity test file under `packages/curator-runner/test`.

Three further items are follow-ups with their own reviews:

- A Docker Host Adapter fixture that distinguishes a `chmod 000` credential directory from a verified empty one. This is the gate that lets Prepare pass `credentialInventoryComplete: true`.
- The `describe()` completeness evidence itself.
- The Prepare implementation. Its contract tests are T23, T24, T40 and T41.

## Non-goals

- Dispatching, enqueueing, reserving capacity, or starting or cancelling a Curator Run.
- Writing the active Curator Profile pointer, or implementing or replacing the Curator Profile store or the compare-and-swap that the Curator Profile contract specifies.
- Choosing GitHub `runs-on` values, or scheduling inside GitHub Actions.
- Verifying runtime egress enforcement. The Host Adapter does this during session setup.
- Judging whether an Agent's output is correct. That belongs to software-factory and its Verdicts.
- Load balancing across a cloud pool.
- Scoring Candidates with a model.

## Open decisions and dependencies

- **Profile identity:** Curator Profiles need a stable, reviewed `profileId`, and the store must be able to list several reviewed profiles. If the store holds only the active profile, the Candidate set has one entry. Widening the store is a separate reviewed change under the Curator Profile contract.
- **Capacity source:** until Homer records in-progress Curator Runs per host and reviewed host concurrency limits, Prepare passes `capacity: []`. Every Candidate that reaches the capacity check is then `capacity_unknown`, so v1 abstains by design and does not guess.
- **Completeness evidence:** a Host Adapter extension to `describe()` is needed before any absence can be projected as `false`.
- **Permission policies:** adding a permission policy requires a curator runner change and a matching catalog version, checked by T33.
- **Receipt persistence:** a follow-up slice chooses an append-only store for receipts and replay snapshots, outside the Event Ledger.

## Claims

| Claim | Label |
|---|---|
| The curator runner's catalog has the Harness-to-provider pairs and provider kinds listed above | `[verified: packages/curator-runner/src/index.ts lines 11-52]` |
| The curator runner fails a Curator Run whose `permissionPolicy` is not `curator-default` with `invalid_request` | `[verified: packages/curator-runner/src/index.ts line 723]` |
| The curator runner's test profile uses the Cloudflare model `@cf/nvidia/nemotron-3-120b-a12b` | `[verified: packages/curator-runner/test/runner.test.ts line 35]` |
| The Docker Host Adapter reports `container: null` on a Docker version failure, and `egressAllowlist` from the proxy image inspect exit code | `[verified: packages/curator-host-docker/src/adapter.ts lines 217-224]` |
| The Docker Host Adapter turns a failed credential directory read into an empty list | `[verified: packages/curator-host-docker/src/adapter.ts line 242]` |
| The Docker Host Adapter reports configured 1Password credential names when `op --version` succeeds | `[reported by independent review: packages/curator-host-docker/src/adapter.ts line 249]` |
| The Docker Host Adapter probes egress during session setup and fails when egress is open or the probe fails | `[verified: packages/curator-host-docker/src/adapter.ts lines 408-409]` |
| The Docker Host Adapter reports no local endpoints | `[verified: packages/curator-host-docker/src/adapter.ts line 258]` |
| A Work Request carries `who` and `requestedBy`, and `repository` and `riskTier` follow the patterns above | `[verified: specs/integration-contracts/work-request.v1.schema.json]` |
| The v1 trust root is a downgrade from enrollment, and the receipt is not an Activity Event | `[verified: specs/adr/007-work-assignment-router-trust.md]` |
| The operator's compare-and-swap switch of the active Curator Profile is the accepted Curator Profile contract, and the reviewed tree does not yet implement the switch handler | `[verified: docs/intent/work-assignment-router.md line 124; handler absence reported by independent review]` |
