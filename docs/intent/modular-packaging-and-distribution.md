# Intent — Modular packaging and distribution

Author: Zer0StateFry
Date: 2026-11-30
Status: Stage 0 draft for human review
Product: Homer (`Zero-State-LLC/Homer`)
Related: [#125](https://github.com/Zero-State-LLC/Homer/pull/125) (boundary narrowing), [#126](https://github.com/Zero-State-LLC/Homer/pull/126) (Event Ledger offline recovery)

This file is a proto-spec. It comes **before** specify. It authorizes no code,
no publish, no license change and no deployment.

## Problem / why now

Danny stated the intent to eventually package and open-source Homer in a
modular form that is easy to iterate on, update and upgrade. The base is sound:
twelve workspace packages form an acyclic graph. Three depend on no other
workspace package (`@zs-home/shared-contracts`, `@zs-home/curator-runner` and
`@zs-home/runner-controller`). Each declares typed `"exports"`, and all carry
one lockstep version ([ADR 012](../../specs/adr/012-one-product-version.md)).
Five things block the goal:

- **Packed output is uncurated.** `npm pack` produces a tarball today, but no
  package declares a `"files"` allowlist, so test fixtures ride along. The
  root and all twelve packages set [`"private": true`](../../package.json#L4),
  which blocks registry publication. None declares `"bin"`; the CLIs run only
  as root scripts that point into `dist/`.
- **The Workers are coupled.** `@zs-home/intake-worker` imports HTTP and Access
  helpers and Durable Object types from `@zs-home/catalog-worker`, so taking
  one takes the other.
- **Configuration is Zero State's.** The `@zs-home` scope, the Worker names and
  bindings in each `wrangler.jsonc`, the private Context Pin and the One Mind
  exclusion live in the tree, not in what an installer supplies.
- **Extending Homer means editing its core.** A new Collector is wired by
  imports in Worker source and by the hand-ordered
  [build list](../../package.json#L14). One capability interface is exported,
  [`HostAdapter`](../../packages/curator-runner/src/index.ts#L491). What is
  missing is a versioned, manifest-backed way to register Collectors,
  Harnesses and Host Adapters.
- **There is no upgrade path.** Nothing tells a self-hoster whether the next
  Release's Durable Object migrations and contract versions fit what they run.

## Proposed outcome

Three tiers, with dependencies pointing one way: Tier 3 to Tier 2 to Tier 1.

- **Tier 1 — Core contracts and libraries.** Packable SemVer packages
  (contracts, Event Ledger logic, Projections, shared HTTP and Access helpers),
  each with a `"files"` allowlist and typed `"exports"`. None needs the Worker
  runtime; Worker entry points stay behind their own export paths.
- **Tier 2 — Collectors, Harnesses and Host Adapters.** Each implements one
  versioned capability interface from Tier 1 and registers through a manifest
  entry. A new Source System, Harness or Host Adapter is added, iterated on and
  upgraded without editing Worker routes or the build list.
- **Tier 3 — Deployable runtime and CLI.** CLI packages with `"bin"` entries,
  and, on the current platform, Cloudflare Worker template bundles whose
  names, bindings and Access values are parameters. One CLI offers three
  idempotent commands:
  - `init` writes a deployable configuration from the installer's values.
  - `doctor` compares the deployed Build Version, migration tags and contract
    versions with a candidate Release, and changes nothing.
  - `upgrade` prepares a compatible Release into a stated local folder,
    deploys nothing, and refuses any other Release.

Tier 3 and `doctor` are scoped to the current platform. If the proposed
client-server AWS direction ([#129](https://github.com/Zero-State-LLC/Homer/pull/129), [#130](https://github.com/Zero-State-LLC/Homer/pull/130), [#131](https://github.com/Zero-State-LLC/Homer/pull/131); draft ADR 020)
is accepted, they map to service image digests and database migration numbers
in place of Worker bundles and Durable Object migrations. Tier 1 is unchanged.

This composes with the proposed sibling work on Projection checkpoints,
Durable Object recovery and deploy artifact binding: `doctor` and `upgrade`
read what those record and redefine none of it.

## Open-source boundary and export hygiene

- **The license is a Human decision.** Homer is under the Zero State
  Proprietary License today, which grants no open-source rights
  ([`LICENSE`](../../LICENSE#L119)). Only Danny changes it.
- **Public core, private overlay.** The public tree holds code, contracts,
  templates and example configuration. Real `wrangler` bindings, Access
  policies, Identity Bindings, the Context Pin and anything behind the One Mind
  exclusion live in a private overlay applied at deploy.
- **An export-hygiene gate guards every export.** It classifies each file as
  public or private, scans for the data
  [`SECURITY.md`](../../SECURITY.md#data-that-must-never-be-committed) bars,
  and blocks on any finding, any unclassified file, or its own failure to run.
- **Artifacts are reproducible.** Each tarball builds byte-identically from its
  tag, and ships with an SBOM and SHA-256 digests, before any public publish.

## Constraints

Product-true locks (do not reopen in implement):

- **C1 — License stays put.** No artifact is published outside Zero State
  until Danny records a license decision. This intent proposes none.
- **C2 — One lock is reopened, by name.** "No package is published to a
  registry" ([versioning intent](versioning-and-releases.md#constraints))
  holds until this stream's spec is accepted. Lockstep versioning stays.
- **C3 — Contracts do not move.** Packaging renames no contract in use and
  changes no Event Ledger entry.
- **C4 — Tiers point one way.** Tier 1 imports no Tier 2 or Tier 3 code;
  Tier 2 imports only Tier 1. CI checks every dependency edge.
- **C5 — Fail closed.** A hygiene gate that did not run, or ran on nothing,
  is a block, never a pass.
- **C6 — Private stays private.** No One Mind content, Credential value,
  account identifier or private overlay file enters a public artifact.
- **C7 — Upgrades append, never rewrite.** `upgrade` refuses an unknown or
  skipped migration tag and never edits or deletes an Event Ledger entry.
- **C8 — Tags and publishes are Human acts.** Agents prepare pull requests;
  Danny tags and publishes
  ([versioning spec](../../specs/versioning/spec.md#cut-a-release-danny)).

Non-goals:

- Independent versions per package.
- Choosing a license, or a public scope name, in this stream.
- Loading third-party code at run time; registration is a build-time fact.
- Choosing the platform; this stream follows the one Danny accepts (Tier 3).
- A hosted Homer service.

## Open choices with defaults

- **Registration mechanism?** Default: a static manifest read at build time.
- **How does a capability interface version?** Default: its own integer
  version, like a contract; packages stay in lockstep.
- **First distribution channel?** Default: `npm pack` tarballs checked in CI;
  no registry until C1 and C2 are met.
- **Where does the private overlay live?** Default: a separate private
  Repository, applied at deploy.
- **Public scope name?** Default: keep `@zs-home` until the license decision.
- **Where does `upgrade` write?** Default: a local folder the caller names.
  A Human deploys, and the Deploy Receipt records it.

## Done when

Observable, once a later accepted spec is built:

- `npm pack --dry-run` on each Tier 1 package lists only allowlisted files,
  and a test fails when an extra file appears. A clean consumer project
  installs each built tarball and imports its JS and types without error.
- CI fails on a dependency edge that breaks C4, and `@zs-home/intake-worker`
  no longer depends on `@zs-home/catalog-worker`.
- A fixture Collector added by one manifest entry, with no edit to Worker
  routes or the build list, appends Activity Events with Provenance.
- A clean checkout of the public tree with example configuration passes
  `npm run check`. Running `init` twice leaves the second run with no change.
- `doctor` names the deployed and candidate Build Version, migration tags and
  contract versions. For a compatible pair, `upgrade` writes to the stated
  local folder, a rerun changes nothing, and nothing is deployed. It refuses
  each incompatible pair with a stated reason, and a test covers each refusal.
- Seeded fixtures (a credential, an account identifier, a One Mind marker, an
  overlay file) each block the export. So do an unclassified file, a scanner
  that cannot run, and a gate run on no input.
- Two builds of one tag give byte-identical tarballs, each with an SBOM and
  SHA-256 digests.
- No public publish exists without Danny's recorded license decision.

## Next

`/grill-with-docs` on the open choices, then specify `specs/packaging/spec.md`
with `## Workflows`. Do not implement from this file alone.
