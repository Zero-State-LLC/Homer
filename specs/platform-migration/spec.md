# Platform migration: React, Node.js, PostgreSQL and AWS

Status: proposed by Badri on 2026-11-30. Not accepted. Applies only if Danny
accepts the [client-server intent](../../docs/intent/client-server-aws.md).
Decisions: [ADR 015](../adr/015-client-server-react-rest.md),
[ADR 016](../adr/016-aws-hosting.md), [ADR 017](../adr/017-postgresql-storage.md),
[ADR 018](../adr/018-three-services-by-caller.md),
[ADR 019](../adr/019-identity-and-access-on-aws.md),
[ADR 021](../adr/021-mcp-server.md),
[ADR 020](../adr/020-versions-and-deploys-on-aws.md).
Record: [decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).

This is the umbrella spec. It fixes the order of work, the target layout and the
rules every phase keeps. **Each phase gets its own spec, accepted by Danny
before its code starts** (D16). A phase spec names the routes, tables, tests and
acceptance for its stream; this file does not.

## Scope

In scope:

- Replace every Cloudflare Worker with three Node.js services written with
  Express: `homer-api`, `homer-intake` and `homer-jobs`.
- Replace every SQLite Durable Object with PostgreSQL tables.
- Replace the server-rendered pages with a React application.
- Replace Cloudflare Access with Members, server-held sessions, personal access
  tokens and machine tokens ([ADR 019](../adr/019-identity-and-access-on-aws.md)),
  with a user management page.
- Replace `version_metadata`, Workers secrets and `wrangler dev` with their AWS
  and Docker Compose counterparts.
- Add an MCP server for agents ([ADR 021](../adr/021-mcp-server.md)).
- Deploy to AWS (us-west-2), production only for v1.

Out of scope:

- the Control Room (D17);
- teams, organizations and multi-tenancy (D21);
- the UI's visual design (D10);
- backups and recovery drills (D12);
- staging (D9);
- specs not built yet that depend on Cloudflare (D20): Clef becomes Jev (D32),
  the knowledge loop adds OpenRouter (D33), and the sparkDash front door is chosen
  when it is built (D34).

## Rules every phase keeps

1. **Behaviour carries over.** Every accepted rule about an Activity Event, a
   revision, a refusal code, a bound or a security header holds unless the phase
   spec names the change and Danny accepts it. Refusal codes and status codes
   stay the same (`428 precondition_required`, `409 revision_conflict`,
   `413 body_too_large` and so on).
2. **The domain does not change.** The terms in `CONTEXT.md`, the integration
   contracts and the Authority split are untouched.
3. **Port the pure code; replace only the edges.** Modules that do no I/O move as
   they are (see [Code that is kept](#code-that-is-kept)). Only HTTP handlers,
   stores, sign-in and configuration are rewritten.
4. **Each Worker stays until its Node.js service matches it.** A phase ends
   when its routes pass the same acceptance tests, ported, against Docker
   Compose. Then the Worker code for that stream is deleted in the same pull
   request.
5. **Tests use real dependencies.** Store tests run against PostgreSQL in Docker
   Compose and in CI, not a mock, as they run against workerd today. Browser
   tests drive real routes, not mocked responses.
6. **No secrets in the tree.** Synthetic keys, identities and fixtures only, as
   in `scripts/catalog-browser/`.

## Target layout

| Path | What it holds | Replaces |
| --- | --- | --- |
| `packages/web` | The React application (Vite, React Router) | the `*-ui.ts`, `admin.ts`, `editor.ts` and `repositories.ts` pages |
| `packages/api` | `homer-api` (Express) | `packages/catalog-worker` |
| `packages/intake` | `homer-intake` (Express) | `packages/intake-worker` |
| `packages/jobs` | `homer-jobs` (schedules, the Buzz key) | the planned `homer-buzz` Worker |
| `packages/db` | Drizzle schema and migrations (D38), one PostgreSQL store module per concern, connection setup per role | the Durable Object classes |
| `packages/http` (name open) | Shared Express pieces: session and token checks and Permissions (ADR 019), the caller table, body limits, the `json()` response with `no-store` and `ETag` | `packages/catalog-worker/src/http.ts`, `access.ts` |
| `infra/` | AWS CDK in TypeScript (phase P8) | `wrangler*.jsonc` |
| `docker-compose.yml` | PostgreSQL, the three services, the application, a synthetic directory service | `wrangler dev`, the harness in `scripts/catalog-browser/` |

The `@zs-home` package scope and the `home.*` contract ids stay (versioning
intent).

## Code that is kept

These packages and modules do no I/O. They move as they are:

- `@zs-home/projections`: `projectActivityCalendar`, `projectFleetStatus`, the
  fleet Alert projection and runner performance.
- `@zs-home/event-ledger`, the pure modules: `history.ts` (`assertHistory`,
  `replayEffectiveHistory`, `verifyHistory`), `canonical.ts`, `validation.ts`,
  `types.ts`.
- `@zs-home/shared-contracts`: the validators, the Work Request builder,
  `json.ts`, the Fleet Report and activity semantics.
  - Its `./workers` entry (`workerVersion`, `ipAddressIn`) is renamed, and
    `workerVersion` changes per ADR 020.
  - `isRecord`, duplicated in seven files today, is kept once here.
- `@zs-home/github-sync`: `parseMappingSnapshot` and the Repository mapping.
- `@zs-home/buzz-collector`: the alert engine and the mapping.
- `runner-controller`, `fleet-collector`, `curator-runner`,
  `curator-host-docker` and `work-request-emitter` run on machines. Only their
  Homer address and sign-in change: they send a machine token (phase P3); the emitter keeps
  Jev (D31).
- The checks in `packages/catalog-worker/src/access.ts` become the core of ADR
  019's verifier.
- The request rules in `packages/catalog-worker/src/index.ts`: method checks,
  `If-Match` parsing, the content type check and the streamed body limit in
  `http.ts`.

These are removed, each in the phase that replaces them:

- the HTML and script builders;
- the Durable Object classes;
- the recovery Workflows (deferred, D12);
- every `wrangler*.jsonc` and `test/wrangler.jsonc`;
- `@cloudflare/vitest-plugin`, `@cloudflare/workers-types` and `wrangler`;
- `scripts/ledger-smoke.mjs`.

## Phases

Development comes first: phases P0 to P7 build the backend, the React
application and the MCP server against Docker Compose. Deployment comes after:
phases P8 and P9 are specified when development is done, and their specs settle
the instance sizes, DNS and backups (D35 to D37, D41).

| Phase | Builds | Entry | Exit |
| --- | --- | --- | --- |
| P0 Foundation | The layout above; `packages/db` with Drizzle and Drizzle Kit migrations (D38); Express skeletons; the caller tables; `GET /api/v1/version` (ADR 020); OpenAPI 3.1 tooling and the validator agreement test (D39); the CORS allowlist (D40); Docker Compose; CI jobs on PostgreSQL. Identity ([ADR 019](../adr/019-identity-and-access-on-aws.md)): the `identity` tables; Members and the user management API; sign-in and server-held sessions, against a synthetic issuer locally; personal access tokens (Human or Agent, Permissions, lifetimes); machine tokens; the Permission check on every route | Intent accepted; P0 spec accepted | `docker compose up` serves `/api/v1/version`; a synthetic Member signs in, creates a token, and is refused without a Permission; CI green with a PostgreSQL service; no Worker removed |
| P1 Event Ledger and calendar | `ledger.*` tables and the append transaction (ADR 017); the calendar's whole-history read and 2,000-entry limit ported as they are (D44); `GET /api/v1/activity-calendar` | P1 spec accepted | The Event Ledger acceptance scenarios and the calendar tests pass on PostgreSQL; `homer-event-ledger` and the ledger Durable Object are deleted |
| P2 Repository catalog and GitHub intake | `catalog.history`; `/api/v1/repository-mappings`; `homer-intake` with `POST /v1/webhooks/github` (D30), job evidence and `intake-openapi.yaml` | P1 done; P2 spec accepted | Catalog, webhook and job-evidence tests pass; that Worker code is deleted |
| P3 Runner fleet and fleet monitoring | `fleet.*`; runner configuration, machines, bindings, lifecycle, observation; the controller protocol and fleet intake on `homer-intake`; `/api/v1/fleet/status`; the controller and Fleet Collector switch to machine tokens | P2 done; P3 spec accepted | Runner and fleet tests pass; `packages/intake-worker` is deleted |
| P4 Buzz and jobs | `buzz.channel_history`, `alerts.*`; `/api/v1/buzz-channels`; `homer-jobs` with the every-minute Alert schedule and Buzz collection; the Buzz key in Secrets Manager | P3 done; P4 spec accepted | Buzz tests pass; ADR 014's Worker is never built |
| P5 Credential directory | The directory client and `/api/v1/credentials`, `/api/v1/me/setup` | P4 done; P5 spec accepted | Directory tests pass; `packages/catalog-worker` is deleted |
| P6 React application | Every page in [`specs/api/README.md`](../api/README.md) to its functional, accessibility and security rules; the browser journey rewritten | O8 answered; P6 spec accepted | Browser journeys pass against Docker Compose |
| P7 MCP server | `/mcp` on `homer-api` ([ADR 021](../adr/021-mcp-server.md)): one tool per API operation, the same Permissions, tests that each tool matches its REST operation | P5 done; P7 spec accepted; may run beside P6 | An Agent token lists only the tools its Permissions allow, and each tool gives its REST operation's result |
| P8 AWS infrastructure | CDK: network, RDS, EC2, load balancer, CloudFront and S3, Cognito (user pool, Google provider, the `homer-api` app client), Secrets Manager, CloudWatch, ECR, the GitHub OIDC deploy role; the new deployment guides | Development phases P0 to P7 done; deployment specs written and accepted (D41) | `cdk synth` passes with no account id in the tree; guides reviewed |
| P9 Cloudflare removal and first deploy | Remove every remaining Cloudflare file and dependency; first production deploy and its Deploy Receipts | P1 to P8 done; deploy approved by Danny, Badri or Fry (D51) | No Cloudflare dependency in `package-lock.json`; Deploy Receipts in `docs/receipts/` |

D31 to D34 change specs whose streams are outside these phases (Work
Requests, ADR 004, the knowledge loop, the fleet runbook). Each is applied when
its own stream is next specified.

## Workflows

### Local development

1. `docker compose up` starts PostgreSQL, applies migrations, and starts
   `homer-api`, `homer-intake`, `homer-jobs`, a synthetic credential directory
   and the React development server.
2. A seed command appends synthetic Activity Events (from
   `packages/event-ledger/test/fixture.ts`) and loads the synthetic directory
   (`scripts/catalog-browser/directory-fixture.mjs`).
3. A synthetic issuer signs tokens for a reader, an admin and each machine kind,
   as the browser harness does today. Its keys exist only in the local run.
4. The Vite development server and `homer-api` run on different origins (for
   example `http://localhost:5173` and `http://localhost:8080`), so local runs
   exercise the same CORS allowlist as production (D40). The development
   origin is in the local configuration only, never in production's.

### Continuous integration

- The `check` job keeps the steps of the [CI feedback spec](../ci-feedback/spec.md)
  and its docs-only classifier. "Workers runtime smoke" becomes a smoke test of
  the three services against a PostgreSQL service container.
- The `admin-browser` job runs the browser journey against Docker Compose.
- `npm audit` stays.

### A phase

1. Write the phase spec: routes (OpenAPI), tables (migrations), the ported
   acceptance tests, refusals, bounds, and what is deleted.
2. Danny accepts it.
3. Build it on a branch, with ported tests first.
4. Merge under the merge contract in `AGENTS.md`.
5. Delete the replaced Worker code in the same pull request.

## Acceptance for the whole migration

- Every acceptance scenario in the accepted specs that the migration touches
  passes against Node.js and PostgreSQL, or is marked Deferred with its id.
- No HTML is returned by any Homer service.
- No `cloudflare`, `wrangler`, `workerd` or `durable_objects` reference remains
  in code, configuration or `package-lock.json`.
- History tables refuse `UPDATE` and `DELETE` for every service role.
- `homer_api` cannot append to the Event Ledger.
- The first production deploy has a Deploy Receipt per service (ADR 020) and
  Danny's yes.

## Open questions

All open questions are in the intent:
[Open questions](../../docs/intent/client-server-aws.md#open-questions).
