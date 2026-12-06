# Architecture review and task pool

Baseline: `fbe8984`. Start at the [authority map](../map.md) and [glossary](../../CONTEXT.md). This inventory covers all production workspaces. Arrows in the table run from consumer to direct workspace dependency. External dependencies, tools and runtime calls are separate from those arrows.

| Package | Interface and state owner | Direct workspace dependencies after the machine grammar migration |
| --- | --- | --- |
| shared-contracts | Versioned schemas, runtime validation, event and request types. Public Node, Workers and pure fleet and runner-report entry points. No durable state. | None |
| event-ledger | Trusted ledger client and Durable Object. Owns append, duplicate/conflict, history, digest verification and archive recovery. | shared-contracts |
| github-sync | Translates repository mappings and source events. GitHub owns source records. | shared-contracts |
| projections | Derives calendar, timeline, fleet state and alert plans from supplied evidence and time. | shared-contracts |
| buzz-collector | Message mapping, channel and alert rules. The caller supplies transport and persistence. | shared-contracts |
| catalog-worker | Human read/admin HTTP, UI and recovery workflow. MappingCatalogObject, RunnerFleetObject and BuzzChannelCatalogObject own their revisions and records. Access caches issuer key resolvers. | buzz-collector, event-ledger, github-sync, projections, shared-contracts |
| intake-worker | Machine-only HTTP and signature verification. Owns WorkflowJobEvidenceObject. Uses catalog and ledger bindings for admission, recording and receipts. | catalog-worker, event-ledger, github-sync, shared-contracts |
| runner-controller | Portable poll/reconcile/report protocol. Host adapter owns service effects and journal implementation. | shared-contracts |
| fleet-collector | Host CLI, sparkDash and SSH observations, retry schedule and durable local queue/cursor. Sends outbound reports to intake. | shared-contracts |
| curator-runner | Permission and change policies, host contract, curator run and receipts. External capabilities injected. | None |
| curator-host-docker | Linux/WSL2 Docker implementation, process, ACP, filesystem and egress handling. | curator-runner |
| work-request-emitter | CLI, policy, Jev and durable request records. software-factory owns Verdicts. | shared-contracts |

## Refactoring record

1. Machine identity and display grammar. Catalog URL parsing, runner configuration, Collector enrollment, portable command validation and fleet alert display had repeated syntax. Use the existing fleet contract constants through a pure package export. Preserve wire schemas, DTO shapes, URL cardinality, reserved IDs and operation-specific checks. Added a schema parity test. Independent source review found no blocking issue. Baseline: 792 tests. After migration: 793 tests, the full check and local Wrangler smoke passed.
2. Package dependency hygiene. The catalog imported shared-contracts through an undeclared dependency provided by npm workspace hoisting. The first change declares that dependency. The lint step now checks production TypeScript imports and rejects undeclared workspace dependencies, relative cross-package imports and manifest cycles. Tested with rejected synthetic graphs and a passing control. CI already runs this lint step. Independent review identified unscoped package subpaths and triple-slash references; both are covered by the final scanner.

3. HTML rendering. Compared production TypeScript function bodies across workspaces. The calendar, fleet status and admin renderers maintained byte-identical HTML encoders. All three now call the catalog's HTML encoder. Its direct test covers text, quoted attributes, already encoded input and Unicode. Buzz channel HTML intentionally retains numeric entity spelling, which its existing response test requires. Browser DOM textContent and URL scheme validation have different responsibilities. Independent review passed.

4. Catalog optimistic concurrency. Five admin handlers now call one HTTP revision precondition parser. The existing JSON responder retains failure headers and bodies. Binding writes still require If-Match; lifecycle commands still use body revisions. Independent review checked validation precedence at every call site and ran all nine protocol tests.

5. Runner report receipts. The host and catalog encoded the same seven fields for two independent SHA-256 calculations. Shared-contracts now owns the wire types and a pure report entry point supplies the stored JSON and digest. The host and server retain separate input validation, authorization and retry handling. A fixed historical-format vector uses reversed input order. Independent review confirmed identical stored bytes, public type exports, journal ordering and zero runtime imports.

6. Bounded JSON handling. Catalog and intake share the existing HTTP module for media type recognition, strict UTF-8 JSON decoding, byte limits and route-specific body error responses. The webhook authenticates original bytes before decoding. Directory responses retain their separate media check. Independent review passed. The full local check passed with 806 tests.

7. Origin handling. Seven catalog and intake checks now use the existing HTTP module. Each caller names its established policy. Human catalog and Buzz routes retain Origin-only handling, while runner and fleet protocol routes also evaluate cross-site fetch metadata. Seven matrix cases cover the distinction. Independent review and the full check passed with 813 tests.

8. Runner protocol boundary. The catalog-local runner-protocol module now owns parsing for v1/v2 configurations, bindings, reports and lifecycle requests. Three HTTP handlers and the store import those rules directly. The complete Durable Object class body is byte-identical to the prior revision. Independent review compared the moved definitions, checked package exports and ran the plain Node compatibility test. See [ADR 016](../../specs/adr/016-runner-protocol-validation.md).

## Dependency and duplicate findings

The package manifest graph has no cycle. Static relative TypeScript imports have two handler-to-renderer pairs with a type-only return edge: calendar filters and the fleet status view. These produce no runtime cycle. Retain the handler-owned response types unless a separate consumer needs a common contract. Moving both types into a new directory would add navigation without removing a runtime dependency.

An exact-body scan also found four record readers across intake, GitHub and Buzz and a conditional archive write in both recovery workflows. The record readers have no package-level ownership today; making small packages depend on a new utility library for a three-line narrowing operation adds a dependency. The archive writes share R2 options; extract only if the archive format or object retention policy actually becomes shared. Differences in SHA-256 input encoding for webhook bytes, archive JSON and workload identity are intentional. Preserve those protocol boundaries.

## Optimization task pool

| Area | Evidence and next action | Disposition |
| --- | --- | --- |
| UI and business logic | Catalog renders HTML and browser scripts, projections compute fleet freshness and alert state. A shared display grammar has real callers. Keep status decisions in projections. | Grammar migrated. Audit UI flows individually before extracting components. |
| Permissions, API and contracts | Catalog and intake use public Access, HTTP and machine subpaths. ADR 013 distinguishes workload from human authentication. | Keep authorization policies separate. Require a third concrete deployment caller or measurable coupling before extracting another package. |
| Data access and recovery | Ledger recovery checks a trusted head and canonical JSON. Catalog recovery checks revision and snapshot equality. | Retain separate recovery algorithms. A generic restore framework would expose both policies to its callers. |
| State, cache and configuration | Collector queue survives restart. Catalog revisions and source freshness are independent of the issuer key cache. Worker deployments intentionally have different bindings. | Preserve state and binding names. Consider separate review of future storage changes against rollback contracts. |
| Error handling, retries and observability | Controller reuses a durable receipt, Collector retries a queue with backoff, emitter replays locally recorded request bytes. | Keep these independent. A shared retry policy would change side effects. Verify via protocol-specific acceptance suites. |
| Naming and infrastructure | Machine grammar and Buzz template IDs share a pattern but have separate authorities. UI aliases can include text beyond the alert display grammar. | Retain distinct validation at these boundaries. |
| Toolchain and package ownership | Explicit build order, generated Workers validator and Node validation support different environments. Node and workerd test projects cover different entry points. | Enforce workspace import and cycle rules before proposing build-system replacement. |
| Major design decisions | The Work Assignment Router still needs a spec. Catalog and ledger use different archive identities. Live qualification requires evidence on hosts. | Separate product and migration decisions. This branch does not activate them. |

Pinned team context consulted: HANDOFF.md, STATUS.md and DECISIONS.md at the commit in agent-context.pin.json. Release and merge policy remain in AGENTS.md and ADR 012.

## Verification receipt

All five batches passed the full local check, including build, lint, typecheck, Node and workerd tests and the Wrangler ledger smoke. Test counts by batch were 793, 793, 794, 803 and 804. Independent source reviews covered each batch. The dedicated admin browser job remains outstanding. The pinned browser download failed in this environment, and a retry with system Chromium stopped before browser launch because Wrangler could not enumerate network interfaces. The repository also requires an independent online Verdict and reproduce check before merge.

The next three batches passed the full local check at 806, 813 and 814 tests. A temporary browser-fixture diagnostic using loopback ports reached Worker readiness; the installed Chromium launcher points to an absent binary. The pinned Playwright browser download returned HTTP 403. Browser qualification and the external review gates remain open.

Local browser follow-up: the directory fixture now binds loopback using ephemeral ports. With CHROMIUM_PATH pointing to a user-local Chromium 158.0.8127.0 executable, npm run smoke:admin passed all 14 browser journey groups. CI still installs the Playwright-pinned Chromium 159.
