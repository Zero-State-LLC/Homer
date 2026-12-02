# Intent — Client-server Homer on AWS

Author: Claude Code for Badri Narayanan
Date: 2026-11-30
Status: draft. Proposed by Badri to Danny; not accepted. Nothing in this file
changes an accepted spec, ADR or intent until Danny accepts it.
On #129 (2026-12-01), Fry relayed that Danny keeps Homer on Cloudflare; Danny
has not recorded that here. Status and review:
[`architecture-review-2026-12-02.md`](../receipts/architecture-review-2026-12-02.md).
Product: Homer (`Zero-State-LLC/Homer`)

This file is a proto-spec. It comes **before** specify.
Next stage is `specs/platform-migration/spec.md` and one phase spec per
[phase](#phases). Do not skip to code.

The decisions below were made by Badri in a planning session on 2026-11-30.
Each is recorded with the question that produced it in
[`docs/receipts/architecture-decisions-2026-11-30.md`](../receipts/architecture-decisions-2026-11-30.md).

## Problem / why now

Homer is three Cloudflare Workers (`homer-catalog`, `homer-intake`,
`homer-event-ledger`), with `homer-buzz` specified but not built. Its pages are
HTML strings built inside Worker TypeScript, with hand-written inline scripts.
Its data lives in five SQLite-backed Durable Objects, and Cloudflare Access
signs everyone in.

Badri wants three things from a change of architecture:

1. **UI work that is easier to build and keep up.** Every page today is a
   template string plus a script string in one TypeScript file, with no
   component reuse and no client-side tests below the browser journey.
2. **Leave Cloudflare.** Homer's hosting, data and sign-in move to AWS, and no
   Cloudflare service remains in Homer's own runtime.
3. **An architecture that is strong from the start**, so that growth is an
   upgrade, not a rewrite. Expected growth is 3 to 5 people and many more
   Repositories and Activity Events, from intense coding-agent activity.

Now is the cheapest time. No Worker has been deployed to any environment, so
no live data needs migrating; only code, configuration and documents change.

[verified: `SECURITY.md`, "Homer has no production deployment yet";
`docs/receipts/release-dry-run-v0.1.0-rc.1.md`, "nothing was deployed" and the
staging receipts not done]

## Proposed outcome

Observable done (a stranger can check this without reading the chat):

- A React application, built with Vite and routed with React Router, renders
  every page Homer has today. Each page has its own URL that can be bookmarked
  and shared. No Homer server returns HTML.
- Three Node.js services written with Express serve JSON only: `homer-api` for
  people, `homer-intake` for GitHub and machines, and `homer-jobs` for
  schedules. They are built from one repository.
- The people-facing API is described by an OpenAPI document in the repository,
  and every route in it has tests.
- PostgreSQL holds every record the Durable Objects hold today. The Event Ledger
  stays append-only and hash-verifiable; history tables reject `UPDATE` and
  `DELETE` at the database, not only in code.
- `docker compose up` runs the three services, PostgreSQL and the React
  application locally with synthetic identities and fixtures.
- AWS CDK in TypeScript describes the production environment in us-west-2. No
  account id, hostname or credential is in the repository.
- GitHub Actions builds, tests and deploys. Production needs Danny's yes, as
  today.
- A Member signs in to the UI with email and password, or with Google mapped to
  the same email. Everything else (agents, CLIs, backend scripts, MCP clients)
  uses a personal access token whose Permissions are checked on every request.
  Admins manage Members on a user management page.
- Agents can manage Homer through an MCP server, with the same Permissions as
  the API.
- No `wrangler*.jsonc`, `@cloudflare/*` dependency or Durable Object class is
  left in the repository at the end of the last phase.

## Affected users / systems

- Users: Danny, Badri, Prabu and the other people who will use Homer (3 to 5 in
  total), and authorized agents (Hermes, Grok Bot, Claude Code, Codex, OpenClaw).
- Systems:
  - Homer's packages, specs, ADRs, CI and deployment guides.
  - AWS: EC2, RDS for PostgreSQL, S3, CloudFront, an Application Load Balancer,
    ECR, Secrets Manager, CloudWatch and Amazon Cognito for UI sign-in
    ([ADR 019](../../specs/adr/019-identity-and-access-on-aws.md)).
  - The machines that call Homer: runner controllers, the Fleet Collector and
    the Work Request emitter.
  - GitHub, for the webhook and for Actions.
  - Unchanged: Linear, software-factory, the Control Room, Buzz, agent-context.

## Decisions

| # | Decision |
| --- | --- |
| D1 | Why: easier UI work, leaving Cloudflare, and an architecture that scales and upgrades easily. |
| D2 | Front end: React, built with Vite, served from S3 through CloudFront. One application with a real URL per page through React Router. |
| D3 | Server: Node.js with Express, replacing every Cloudflare Worker. |
| D4 | Database: PostgreSQL on Amazon RDS, replacing every SQLite Durable Object. Single-AZ for v1. |
| D5 | Cloud: AWS, region us-west-2. Homer's hosting, data and sign-in leave Cloudflare completely. Cloudflare may stay as a model vendor (D31 to D33) and as a machine-side front door option (D34). |
| D6 | Compute: one EC2 instance, large enough for all three services. |
| D7 | Three services from one codebase, split by caller: `homer-api`, `homer-intake` and `homer-jobs`. Each has its own PostgreSQL role. |
| D8 | Infrastructure as code: AWS CDK in TypeScript. |
| D9 | Environments: production only for v1. Staging comes after v1, in a separate AWS account. |
| D10 | UI: Badri redesigns it with modern UI/UX standards and libraries. Specs state functional, accessibility and security requirements only, and name no visual library. |
| D11 | The people-facing API is redesigned as REST resources with an OpenAPI description. |
| D12 | Backups: none for now. The Event Ledger and catalog archive and recovery-drill sections are marked Deferred, not deleted. |
| D13 | Secrets: AWS Secrets Manager. |
| D14 | Deploys: GitHub Actions. |
| D15 | Monitoring and logs: Amazon CloudWatch. |
| D16 | Delivery in phases, one stream at a time. Each phase is specified and accepted before its implementation starts. Each Worker is deleted once the Node.js service matches it. |
| D17 | The Control Room is out of scope. Badri decides later. |
| D18 | Local development: Docker Compose with PostgreSQL, replacing `wrangler dev`. |
| D19 | Documents: this draft intent, ADRs 015 to 021, and a "Proposed amendment" section in each affected spec, as stacked docs-only pull requests (see D42). |
| D20 | Specs that are not built yet and depend on Cloudflare stay as they are, marked "Decision pending". |
| D21 | Scale: one organization, 3 to 5 people, high volumes of Activity Events and Repositories. No team or organization entity; Homer stays single-tenant. |
| D22 | UI sign-in: email and password, or Sign in with Google mapped to the Member's email. The email is the account's identity for sign-in. Membership is by invitation. |
| D23 | Everything that is not the UI (agents, CLIs, backend APIs, MCP clients) uses personal access tokens. A token's Permissions are chosen when it is created and enforced strictly on every request. |
| D24 | Each personal access token is marked Human or Agent when created. |
| D25 | A token may hold any of its creator's Permissions; all of them make it an admin token. A token never exceeds its creator: its effective Permissions are its own intersected with its creator's current ones. No token can break the product invariants. |
| D26 | A token's lifetime is chosen by its creator: 30 days, 60 days, 90 days, 1 year, or never expires. |
| D27 | Machines (runner controllers, the Fleet Collector) use Homer-issued machine tokens. |
| D28 | Admins manage Members and their Permissions on a user management page. Agents help manage Homer through the API and the MCP server; further agentic features are decided later. |
| D29 | An MCP server is part of this proposal. |
| D30 | Machine protocols: tidy the paths into the REST style only. Request and response bodies and the integration contracts stay unchanged. Their wider architecture is decided later (O19). |
| D31 | Jev stays. The Work Request emitter keeps asking Jev for the risk tier, through either Cloudflare Workers AI or OpenRouter. Using Cloudflare as a model vendor is an exception to the full exit (D5), which covers Homer's hosting, data and sign-in. |
| D32 | Classification (ADR 004) uses Jev instead of Clef, through the same providers as D31. ADR 004 stays proposed. |
| D33 | Curator Runs keep Cloudflare Workers AI as a Model Provider, and add OpenRouter as another. |
| D34 | The sparkDash front door may be Tailscale Serve or Cloudflare Tunnel with Access, for now. Badri chooses one when the feature is built. Tailscale Funnel stays forbidden. |
| D35 | RDS automated backups are off until v1 is live. |
| D36 | DNS is Amazon Route 53, set up in the deployment phases. |
| D37 | Instance and database sizes are chosen in the deployment specs. |
| D38 | Drizzle is the ORM, with Drizzle Kit SQL migrations; triggers, grants and locks are custom SQL. |
| D39 | The API is described in OpenAPI 3.1, which references the existing JSON Schemas; requests are validated with Homer's validators or Ajv, and a test checks they agree. |
| D40 | The people-facing API is under `/api/v1` on its own host name. The React application calls it cross-origin, in production and in local development, through a strict CORS allowlist with credentials. |
| D41 | Development first: the backend, the React application and the MCP server (phases P0 to P7) are built before deployment. Deployment specs (phases P8 and P9) are written when development is done. |
| D42 | This proposal goes to Danny as stacked pull requests of at most five commits each. Each commit groups related spec changes, ADRs and decisions, and each pull request carries an acceptance checklist for its own changes. |
| D43 | The Control Room migration plan gets a short proposed-amendment note about its stale Durable Object assumption. The Control Room itself stays out of scope (D17). |
| D44 | The calendar keeps its 2,000-entry limit in v1; a scalable read is revisited later. |
| D45 | Amazon Cognito checks UI sign-in (confirmed). |
| D46 | `homer-api` holds the browser session on the server; the browser gets only an `HttpOnly` cookie (confirmed). |
| D47 | Membership is by invitation only (confirmed). |
| D48 | A Member's id is a UUID, and Homer's principal is derived from it, never from the email. UI sign-in is email and password, or Google OAuth mapped to the email. |
| D49 | Machine tokens carry only their protocol's Permissions for now. Feature specs may widen what machines read and write later. |
| D50 | The infrastructure detail in ADR 016 is a proposal. The deployment specs are decided after v1 is built. |
| D51 | Production deploys need approval from Danny, Badri or Fry, as required reviewers of the GitHub `production` environment. |

The design that carries these out is in
[ADR 015](../../specs/adr/015-client-server-react-rest.md) (client and API),
[ADR 016](../../specs/adr/016-aws-hosting.md) (hosting),
[ADR 017](../../specs/adr/017-postgresql-storage.md) (storage),
[ADR 018](../../specs/adr/018-three-services-by-caller.md) (services),
[ADR 019](../../specs/adr/019-identity-and-access-on-aws.md) (Members,
sign-in and access tokens), [ADR 020](../../specs/adr/020-versions-and-deploys-on-aws.md)
(versions and deploys) and [ADR 021](../../specs/adr/021-mcp-server.md) (MCP
server). The phases are in
[`specs/platform-migration/spec.md`](../../specs/platform-migration/spec.md).

### What this would supersede

If Danny accepts this intent:

- The hosting resolution in [`home-foundation.md`](home-foundation.md), "Resolved
  by Daniel on 2026-11-20: Cloudflare supplies all Homer hosting needs", is
  replaced by D5.
- The hosting line in [`docs/map.md`](../map.md) (Danny, 2026-11-23: "runners are
  local, and Cloudflare handles everything else") and the "Hosting" row of the
  [knowledge loop spec](../../specs/knowledge-loop/spec.md) become "runners are
  local, and AWS handles everything else".
- [ADR 013](../../specs/adr/013-catalog-worker-boundary.md) and
  [ADR 014](../../specs/adr/014-homer-buzz-worker.md) are superseded by ADR 018,
  which keeps their reasons.
- The accepted intents themselves are not edited. Each one that names Cloudflare
  is read through this intent once it is accepted.

## Constraints

Product-true locks (do not reopen in implement):

- The Event Ledger is append-only. A wrong Activity Event is fixed with a
  Correction, never an edit.
- Never attribute an Activity Event to an Actor without an Identity Binding.
  Unattributed is a valid answer.
- Never invent a Milestone date. Unknown Date is a valid answer.
- Linear owns Tasks, GitHub owns Repository Events, the Control Room owns Work
  Sessions, software-factory owns Work Packets and Verdicts. Homer observes and
  projects.
- Never expose One Mind content through any Homer API or Projection.
- No secrets, tokens, account ids or live credentials in the tree, logs or
  pull request text.
- The integration contracts in `specs/integration-contracts/` keep their
  versions and meaning.
- Nothing merges without Danny's explicit yes. No production deploy without a
  human yes.
- Every accepted behaviour rule carries over unless a phase spec names it and
  Danny accepts the change. Among them: revisions with `If-Match`; refusing
  cross-origin browser requests except from allowlisted application origins
  (D40); strict Content Security Policy; `no-store`;
  bounded request bodies; refusing to retry an uncertain write; and never
  showing a request as confirmed execution.

Non-goals:

- The Control Room and its migration (D17).
- Teams, organizations or multi-tenancy (D21).
- The UI's visual design and component library (D10).
- Backups and recovery drills in v1 (D12).
- A staging environment in v1 (D9).
- Changing software-factory, its judge or the integration contracts.
- Building specs that are not built yet and depend on Cloudflare (D20).

## Phases

Each phase gets its own spec, accepted before its code starts (D16).

| Phase | Scope |
| --- | --- |
| P0 Foundation | Workspace layout, database package and migrations, Express skeletons, Docker Compose, CI on PostgreSQL, the version route, OpenAPI tooling; Members, sessions, personal and machine access tokens, Permissions, and the user management API, with a synthetic sign-in issuer locally |
| P1 Event Ledger and calendar | The ledger on PostgreSQL and the Activity Calendar API |
| P2 Repository catalog and GitHub intake | Repository mappings, the webhook, job evidence |
| P3 Runner fleet and fleet monitoring | Enrollment, controller protocol, lifecycle, machines, fleet intake and status |
| P4 Buzz and jobs | The channel allowlist, `homer-jobs` schedules, Homer's Buzz key |
| P5 Credential directory | The directory client and its views |
| P6 React application | Every page, to functional requirements; waits on O8 |
| P7 MCP server | `/mcp` on `homer-api`, one tool per API operation, same Permissions |
| P8 AWS infrastructure | CDK for network, database, compute, load balancer, CDN, secrets, logs and deploy role; specified after development (D41), settling sizes, DNS and backups (D35 to D37) |
| P9 Cloudflare removal and first production deploy | Delete the Workers and their tooling; first deploy only with Danny's yes |

## Open questions

Badri answers these before the pull request goes to Danny for review. Every
amendment that depends on one cites its id.

### O1 — Sign-in to replace Cloudflare Access (mostly decided)

Decided by Badri on 2026-11-30 (D22 to D28); the design is
[ADR 019](../../specs/adr/019-identity-and-access-on-aws.md). In short:

- **Members.** One account per person, identified for sign-in by one email,
  by invitation only (D47). Homer's principal is derived from a permanent Member
  UUID (D48), so correcting an email never changes an Activity Event or Identity
  Binding.
- **UI.** Email and password, or Sign in with Google accepted only when Google's
  verified email matches a Member. Amazon Cognito checks passwords and Google;
  `homer-api` keeps the session on the server and gives the browser an
  `HttpOnly`, `SameSite=Strict` cookie. No token reaches JavaScript.
- **Everything else.** Personal access tokens, marked Human or Agent, with
  Permissions chosen at creation (all of them is admin), a lifetime of 30, 60 or
  90 days, 1 year or never, and effective Permissions that never exceed the
  creator's current ones.
- **Machines.** Homer-issued machine tokens, created at enrollment.
- **GitHub webhook.** Unchanged (HMAC); its secret moves to Secrets Manager.
- **User management page** for admins: invite, set Permissions, disable, revoke
  tokens.

Still open:

- **O1b — MFA.** Required for everyone, for admins only, or not at all? Badri
  decides later. The design leaves room for it.
- Roles are O17.

### O2 — Does the API redesign include the machine protocols? (decided)

Decided by Badri on 2026-11-30 (D30): **tidy the paths only.** The machine
protocols move to REST-style paths on `homer-intake`. Their bodies, status codes
and the integration contracts (`fleet-report.v1` and the others) do not change.
`homer-intake` publishes its own OpenAPI document,
`specs/api/intake-openapi.yaml`.

| Today | Proposed path on `homer-intake` | Credential |
| --- | --- | --- |
| `POST /v1/hooks/github` | `POST /v1/webhooks/github` | GitHub's HMAC signature |
| `GET /v1/runner-controller/poll?machineId={id}` | `GET /v1/machines/{id}/desired-state` | machine token, `runner-controller:report` |
| `POST /v1/runner-controller/report?machineId={id}` | `POST /v1/machines/{id}/reports` | machine token, `runner-controller:report` |
| `POST /v1/fleet/report` | `POST /v1/fleet-reports` | machine token, `fleet:report` |

Why this is cheap now: nothing is deployed; the runner controller's HTTP client
is not written yet (`packages/runner-controller` is the portable core, with no
HTTP code); the Fleet Collector reads its URL from configuration
(`intakeUrl`); and GitHub's webhook URL is a setting.

Callers today are GitHub, runner controllers and the Fleet Collector.
software-factory does not call Homer: Work Requests leave through the emitter
CLI (ADR 006), and Homer has no route that receives Factory Events yet. When
one is built, it will be a new machine protocol on `homer-intake`.

### O3 — Jev (decided)

Decided by Badri on 2026-11-30 (D31): **Jev stays**, called through either
Cloudflare Workers AI or OpenRouter. Danny's 2026-11-24 decision that Jev picks
the risk tier is unchanged.

The Jev client (ZER-72) is built: `packages/shared-contracts/src/jev.ts`,
`decideRiskTier` in `work-request-builder.ts`, and the emitter in
`packages/work-request-emitter/src/`. It runs on the judge's machine, not in
Homer's services, so hosting Homer on AWS does not touch it.

What the work-requests spec gains when this is built:

- the policy's `riskDecider` names a provider, `cloudflare` or `openrouter`,
  and that provider's model id. OpenRouter lists Jev as `typesafe/jev-1.14` and
  `typesafe/jev-1.13` [verified: openrouter.ai, TypeSafe provider page,
  2026-11-30];
- the credential is either today's Cloudflare token limited to Workers AI, or
  an OpenRouter API key, read from 1Password;
- the spec says Cloudflare lists Jev with zero data retention. OpenRouter's data
  handling for Jev must be checked and recorded before OpenRouter is enabled;
- every rule of the
  [risk-tier decision](../../specs/work-requests/spec.md#the-risk-tier-decision)
  is unchanged: `minConfidence`, the `riskFloor`, refuse rather than guess, the
  `.risk.json` record, and no second call on a retry.

### O4 — Clef classification (decided)

Decided by Badri on 2026-11-30 (D32): **use Jev instead of Clef.**
[ADR 004](../../specs/adr/004-clef-classification.md) is still only proposed and
not built. If it is built, `homer-jobs` asks Jev over HTTPS, through Cloudflare
Workers AI or OpenRouter as in D31, instead of using a Worker's `AI` binding.
Every rule in ADR 004 stays: classification only after an Activity Event is
admitted, evidence collection works during a model outage, typed questions,
abstention on missing evidence, and never using inference for Attribution,
authorization, mappings or runner control. Its typed questions are re-checked
against Jev when it is specified.

### O5 — Workers AI as a Model Provider (decided)

Decided by Badri on 2026-11-30 (D33): **keep `cloudflare` and add `openrouter`**
in the [knowledge loop spec](../../specs/knowledge-loop/spec.md)'s model provider
catalog. A Model Provider is a vendor a Harness calls from a team machine, not
Homer's hosting. The `openrouter` row: OpenRouter's OpenAI-compatible endpoint,
egress to `openrouter.ai`, and an `OPENROUTER_API_KEY` read from 1Password. A
model still qualifies only if it supports tool calling.

### O6 — The sparkDash front door (decided for now)

Decided by Badri on 2026-11-30 (D34): **both Tailscale Serve and Cloudflare
Tunnel with Access stay allowed for now.** Badri chooses one when the fleet
monitoring runbook (ZER-83) is built. Tailscale Funnel stays forbidden. Either
way it runs on the machines, not in Homer.

One consequence to weigh then: with Tailscale Serve, only people on the tailnet
can open the sparkDash link on Homer's Machine fleet page.

### O7 — RDS automated backups (decided)

Decided by Badri on 2026-11-30 (D35): **off until v1 is live.** RDS can keep
point-in-time backups for 1 to 35 days with no Homer code; the deployment specs
turn them on when v1 goes live. The specs' archive format and recovery drills
stay deferred (D12).

### O8 — UI design system and libraries

Badri chooses these later (D10). The React pages are specified by function,
accessibility and security only. Phase P6 waits on this.

### O9 — Domain name and DNS (decided)

Decided by Badri on 2026-11-30 (D36): **Amazon Route 53**, set up in the
deployment phases, after development (D41). Homer needs three host names: the
application (CloudFront), the API (D40) and intake (the load balancer), so the
webhook keeps its own host name as ADR 013 required. Which domain is chosen
then.

### O10 — Instance sizes (deferred to deployment)

Decided by Badri on 2026-11-30 (D37): **chosen in the deployment specs.** The
proposal on record for then: a Graviton general-purpose instance (m7g.large or
similar, with arm64 images) and an RDS `db.t4g.medium`, measured under agent
load before production.

### O11 — Database access and migration tools (decided)

Decided by Badri on 2026-11-30 (D38): **Drizzle.** Drizzle Kit generates the
numbered SQL migrations. The triggers that refuse history edits, the role grants
and any function are custom SQL migrations beside them. The advisory lock,
`SERIALIZABLE` retries and canonical `text` ledger entries use Drizzle's `sql`
template ([ADR 017](../../specs/adr/017-postgresql-storage.md)).

### O12 — Request validation in Express (decided)

Decided by Badri on 2026-11-30 (D39): **OpenAPI 3.1 referencing the existing
JSON Schemas.** OpenAPI 3.1 schemas are JSON Schema 2020-12, the language of
`specs/integration-contracts/`, so the document references those files instead
of copying them. Requests are validated with the strict validators in
`@zs-home/shared-contracts` and `@zs-home/github-sync` (for example
`parseMappingSnapshot`), or with Ajv where none exists. A test checks that the
document and the validators agree.

### O13 — API path prefix and CORS (decided)

Decided by Badri on 2026-11-30 (D40): **`/api/v1` on the API's own host name,
reached from the React application through CORS, in production and in local
development.** For example, the application at `https://homer.<domain>` calls
`https://api.homer.<domain>/api/v1/...`; locally, the Vite server calls
`homer-api` on another port. `homer-api` sends CORS headers only to an
allowlist of application origins, with credentials, and never `*`
([ADR 015](../../specs/adr/015-client-server-react-rest.md)). Both host names
share one site, so the `SameSite=Strict` session cookie still works.

This amends the accepted catalog rule that cross-origin browser requests are
refused with no permissive CORS, so Danny must accept it (O14). Machine paths
stay under `/v1/...` on the intake host name (D30).

### O14 — Danny's acceptance (how to ask decided)

Decided by Badri on 2026-11-30 (D42): the proposal goes to Danny as **stacked
pull requests**, each of at most five commits, each commit grouping related
spec changes, ADRs and decisions, and each pull request with an acceptance
checklist for its own changes. Danny can accept, question or decline item by
item. Danny must accept, explicitly:

- this intent;
- leaving Cloudflare, which reverses his hosting decisions of 2026-11-20 and
  2026-11-23;
- production only for v1, which skips the versioning spec's staging release
  candidate;
- ADR 018 superseding ADRs 013 and 014;
- D31: Cloudflare Workers AI stays allowed as a model vendor for Jev.
- D40: strict, allowlisted CORS in place of "no permissive CORS".
- D33: OpenRouter as a new Model Provider for Curator Runs.
- D34: the sparkDash front door: his 2026-11-24 choice of Cloudflare Tunnel with
  Access as the default becomes one of two equal options, with Tailscale Serve.
- D51: Badri and Fry join him as approvers of production deploys.

### O15 — The Control Room migration plan (decided)

Decided by Badri on 2026-11-30 (D43):
[`docs/migration/control-room.md`](../migration/control-room.md) assumes a Homer
Durable Object reached through a cross-Worker binding or an authenticated
gateway. It gets a short "Proposed amendment" note: if this intent is accepted,
the Event Ledger is in PostgreSQL, reached through Homer's services or MCP
server. The note decides nothing about the Control Room, which stays out of
scope (D17).

### O16 — The calendar's 2,000-entry limit at the new scale (decided for v1)

Decided by Badri on 2026-11-30 (D44): **keep the limit in v1.** The calendar
reads the whole Event Ledger on every request, applies Corrections and refuses
above 2,000 entries with `413 calendar_history_too_large`
(`packages/catalog-worker/src/calendar.ts`), and phase P1 ports that behaviour
as it is.

Risk on record: D21 expects many Activity Events from coding agents, so the
calendar may start refusing early in real use. The options for later, on
record: an effective-event table updated in the append transaction and read by
time range (the earlier recommendation), or a projection rebuilt on a schedule
by `homer-jobs`.

### O17 — Roles

Badri decides roles later. A role will be a named bundle of Permissions
([API spec](../../specs/api/README.md#permissions)). Until then an admin sets each
Member's Permissions directly.

### O18 — Further agentic features

Agents help manage Homer through the API and the MCP server (D28). Which further
agentic features Homer gets is decided later; each comes with its own spec. For
example: agent-run Curator workflows, Corrections suggested by an agent for a
person to review, or Work Session claims (the glossary's `claim` Scope).

### O19 — Machine protocol architecture

D30 tidies only the paths. Badri decides the wider architecture of the machine
protocols later: for example new versions of the request bodies, how a
controller learns its desired state (polling or a push channel), and the route
that will receive Factory Events from software-factory.

## Claims

| Claim | Label |
| --- | --- |
| No Homer Worker is deployed to any environment, staging included | `[verified: SECURITY.md; docs/receipts/release-dry-run-v0.1.0-rc.1.md, "Not done: Staging deploy receipts"]` |
| Homer's data lives in five SQLite Durable Object classes: `EventLedgerObject`, `MappingCatalogObject`, `RunnerFleetObject`, `BuzzChannelCatalogObject`, `WorkflowJobEvidenceObject` | `[verified: grep for "extends DurableObject" in packages/*/src, 2026-11-30]` |
| Pages are HTML strings with inline scripts built in Worker TypeScript | `[verified: packages/catalog-worker/src/admin.ts, calendar-ui.ts, editor.ts, repositories.ts, runner-ui.ts, machine-ui.ts]` |
| Most pages already have a JSON counterpart (`/v1/calendar`, `/v1/fleet`, `/v1/admin/runners/config`, `/v1/admin/catalog/snapshot`) | `[verified: packages/catalog-worker/src/routes.ts and route literals in src/*.ts]` |
| Two recovery Workflows use Cloudflare Workflows and R2 | `[verified: packages/catalog-worker/src/recovery-workflow.ts, packages/event-ledger/src/recovery-workflow.ts]` |
| The Jev client is built and calls Workers AI from the emitter | `[verified: packages/shared-contracts/src/jev.ts; CHANGELOG.md, ZER-72]` |
| The calendar refuses above 2,000 ledger entries | `[verified: packages/catalog-worker/src/calendar.ts]` |
| The runner controller has no HTTP client yet; the Fleet Collector's intake URL is configuration | `[verified: no fetch or HTTP code in packages/runner-controller/src/index.ts; intakeUrl in packages/fleet-collector/src/runtime/intake-client.ts and test/fixture.ts]` |
| software-factory does not call Homer today | `[verified: ADR 006, delivery by the emitter CLI; no Factory Event route in packages/intake-worker/src or packages/catalog-worker/src]` |
| Clef (ADR 004) is not built | `[verified: no "clef" or "env.AI" in packages/*/src or wrangler files, 2026-11-30]` |
| One EC2 instance is not highly available | `[assumed: a single instance has no failover; accepted for v1 by D6]` |

## Next

Badri answers the open questions. Then Danny reads this file and accepts it
(`Status: accepted`), changes it, or declines it. Only after that: the phase P0
spec, under [`specs/platform-migration/spec.md`](../../specs/platform-migration/spec.md).
Do not implement from this file alone.
