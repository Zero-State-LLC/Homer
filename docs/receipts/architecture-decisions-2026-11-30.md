# Receipt: client-server and AWS architecture decisions, 2026-11-30

Author: Claude Code for Badri Narayanan
Date: 2026-11-30

Badri asked for a plan to move Homer from server-rendered Cloudflare Workers to a
client-server architecture: a React front end, a Node.js server, and the
database. Claude Code read the specs, ADRs, intents and code, searched them with
the repository's graphify knowledge graph, and asked Badri a series of questions
in chat, each with a recommendation. This receipt records his answers.

These are Badri's decisions for a **proposal to Danny**. None of them changes an
accepted spec, ADR or intent until Danny accepts
[`docs/intent/client-server-aws.md`](../intent/client-server-aws.md).

## Evidence gathered first

| Fact | Evidence |
| --- | --- |
| No Homer Worker is deployed to any environment | `SECURITY.md`; [`release-dry-run-v0.1.0-rc.1.md`](release-dry-run-v0.1.0-rc.1.md), "Not done" |
| Five SQLite Durable Object classes hold all data | `extends DurableObject` in `packages/catalog-worker/src/store.ts`, `buzz-store.ts`, `runner-store.ts`, `packages/intake-worker/src/job-evidence-store.ts`, `packages/event-ledger/src/ledger-object.ts` |
| A Node.js process cannot open a Durable Object; they run only inside Workers | Durable Objects are reached through Worker bindings (`env.<NAMESPACE>.get(...)`), for example `packages/catalog-worker/src/index.ts` |
| Pages are HTML strings with inline scripts | `packages/catalog-worker/src/*-ui.ts`, `admin.ts`, `editor.ts`, `repositories.ts`, `buzz-channels.ts` |
| Sign-in is Cloudflare Access, read and admin audiences plus two workload audiences | `packages/catalog-worker/src/access.ts`, `packages/intake-worker/src/index.ts` |
| Other Cloudflare dependencies: Workflows and R2 (recovery), `version_metadata`, Workers AI (Jev, built; Clef, not built), Tunnel (sparkDash front door, not built), Secrets Store (credential-admin draft) | the recovery Workflows, `wrangler*.jsonc`, `packages/shared-contracts/src/jev.ts`, the specs cited in the intent |

## Decisions

| # | Question | Badri's answer | What follows |
| --- | --- | --- | --- |
| D1 | Why change the architecture? | Easier UI work; leave Cloudflare; "I want the architecture to be strong, from the beginning, so that when the application scales, the upgradation of this application is easier." | The intent's problem statement |
| D2 | React build and routing | Vite, served from S3 and CloudFront, as a "multi-page app". Clarified: one React application with a real URL for each page through React Router. | [ADR 015](../../specs/adr/015-client-server-react-rest.md) |
| D3 | Node.js server shape and framework | Node.js replaces every Worker. Framework: Express. | [ADR 018](../../specs/adr/018-three-services-by-caller.md) |
| D4 | Database | Remove SQLite; PostgreSQL on Amazon RDS. Single-AZ for v1. | [ADR 017](../../specs/adr/017-postgresql-storage.md) |
| D5 | Cloud and how far to leave Cloudflare | Migrate from Cloudflare to AWS, region us-west-2. Full exit. | [ADR 016](../../specs/adr/016-aws-hosting.md); O3 to O6 |
| D6 | Compute | EC2 instances; one large enough instance. | ADR 016; O10 |
| D7 | How to split the server | Three services by caller: `homer-api`, `homer-intake`, `homer-jobs`. | ADR 018 supersedes ADRs 013 and 014 |
| D8 | Infrastructure as code | AWS CDK in TypeScript. | ADR 016, phase P8 |
| D9 | Environments | Separate staging and production, but v1 deploys to production only; staging after v1. | ADR 020; O14 |
| D10 | Look and feel | Badri redesigns the UI with modern UI/UX standards and libraries, and handles the library choice later. | O8; specs state function only |
| D11 | API shape | Redesign as REST resources with an OpenAPI description. | [`specs/api/README.md`](../../specs/api/README.md); O2, O13 |
| D12 | Backups and recovery drills | No backup for now. | Archive and drill sections marked Deferred; O7 |
| D13 | Secrets | AWS Secrets Manager. | ADR 016; credential-admin amendment |
| D14 | Deploys | GitHub Actions. | ADR 020 |
| D15 | Monitoring and logs | Amazon CloudWatch. | ADR 016 |
| D16 | Build order | Replace in phases, one stream at a time; each phase well designed and specified before implementation starts. | [`specs/platform-migration/spec.md`](../../specs/platform-migration/spec.md) |
| D17 | The Control Room | Out of scope; decide later. | O15 |
| D18 | Local development | Docker Compose with PostgreSQL. | Phase P0 |
| D19 | Where the spec changes go | Draft intent, new ADRs, a "Proposed amendment" section in each affected spec, on a branch with a docs-only pull request. | Became stacked pull requests #129 to #131 (D42) |
| D20 | Cloudflare-only pieces | Specs not built yet are decided later. | Marked "Decision pending"; O4 to O6 |
| D21 | What "scale" means | 3 to 5 people; more Repositories and Activity Events, from high-intensity coding-agent interactions; no team or organization entity. | Single tenant; O16 |
| D22 | How do people sign in to the UI? | "Email is the central identity for a user." UI access by email and password, or Sign in with Google mapped to the email. | [ADR 019](../../specs/adr/019-identity-and-access-on-aws.md): Members by invitation; Cognito checks passwords and Google; Homer's principal derives from a permanent Member UUID (D48) |
| D23 | How do agents, CLIs, backend APIs and MCP clients get in? | Personal access tokens. "When an user creates an access token permissions for that token should be defined, permissions are enforced strictly on each access token." | ADR 019, Permissions per token |
| D24 | Human and agent use of one token type? | Yes: a personal access token is marked Human or Agent when created. | Agent tokens are workload principals bound to an Agent, with the creator as Accountable Human |
| D25 | Can a token be admin? | Yes: "if all the permissions are enabled then admin". Badri also agreed that a token never exceeds its creator's current Permissions, that Permissions are named actions on resources, and that no token can break the product invariants. | ADR 019 rules |
| D26 | Token lifetime | Chosen by the creator: 30 days, 60 days, 90 days, 1 year, or never expires. | ADR 019 |
| D27 | How do machines get in? | Homer-issued tokens. | Machine tokens, created at enrollment |
| D28 | Who manages users, and what may agents do? | A user and roles management page for admins. Agents help manage Homer; more agentic features are decided later. | `/admin/members`; O17 (roles), O18 (agentic features) |
| D29 | MCP server? | Part of this proposal. | [ADR 021](../../specs/adr/021-mcp-server.md), phase P7 |
| D30 | Machine protocols (O2): keep, tidy the paths, or redesign the bodies too? | "Tidy the paths only for now, I will decide the architecture later." | REST-style intake paths; bodies and contracts unchanged; O19 |
| D31 | Jev (O3) after the Cloudflare exit? | "Jev is still used either from Cloudflare or OpenRouter." | The emitter keeps Jev; provider `cloudflare` or `openrouter`; the full exit covers hosting, data and sign-in, not model vendors |
| D32 | Clef classification (O4) | Use Jev instead of Clef. | ADR 004 amendment; still proposed and not built |
| D33 | Workers AI as a Model Provider (O5) | Keep `cloudflare` and add `openrouter`. | Knowledge loop amendment |
| D34 | sparkDash front door (O6) | Tailscale Serve and Cloudflare Tunnel with Access both, for now; decided when the feature is built. | Fleet monitoring amendment |
| D35 | RDS automated backups (O7) | Off until v1 is live. | ADR 016, ADR 017 |
| D36 | Domain and DNS (O9) | Route 53, "but this is very far away in the V1 roadmap". | Set up in the deployment phases |
| D37 | Instance sizes (O10) | Decided in the deployment specs, during deployment. | ADR 016 |
| D38 | Database access (O11) | An ORM: Drizzle. | ADR 017; Drizzle Kit SQL migrations plus custom SQL |
| D39 | Request validation (O12) | OpenAPI 3.1 referencing the existing JSON Schemas; existing validators or Ajv; an agreement test. | API spec |
| D40 | API prefix and CORS (O13) | `/api/v1`; "CORS is involved, between React UI and backend", in production and local development. | ADR 015: separate API host name, strict allowlisted CORS with credentials; amends the catalog's no-CORS rule (O14) |
| D41 | Order of work | "First the backend, frontend and MCP services (dev work) should be completed then deployment." | Phases renumbered: P7 is the MCP server; P8 infrastructure and P9 deployment are specified after development |
| D42 | How to ask Danny (O14) | "Commit the changes with each commit having the most relevant spec changes, ADR changes and decisions. I want each PR to have atmost 5 commits, and each PR should have the acceptance checklist relevant to the commit changes on the specs of this project. Have the PRs stacked on top of each other." | Three stacked docs-only pull requests |
| D43 | Control Room migration plan (O15) | Add a short proposed-amendment note. | `docs/migration/control-room.md` |
| D44 | Calendar's 2,000-entry limit (O16) | Keep the limit for v1 and revisit later. | ADR 017, projections and Event Ledger amendments |
| D45 | Is Amazon Cognito Badri's choice? (Claude's recommendation, recorded without an explicit answer) | "Amazon Cognito is fine." | ADR 019 |
| D46 | Server-held session (Claude's recommendation) | "fine." | ADR 019 |
| D47 | Invitation-only membership (Claude's proposal) | "Yes." | ADR 019 |
| D48 | Principal from a permanent Member id, not the email (Claude's proposal) | "Yes UUID for userID, email&Password or Google Oauth for UI authentication." | ADR 019, `CONTEXT.md` |
| D49 | Machine tokens limited to their protocol (narrower than "machines read, write, and access the information") | "Yes for now, as I decide the specs for the feature, I will expand further." | ADR 019 |
| D50 | ADR 016's infrastructure detail (private subnet, load balancer, SSM, Amazon Linux 2023, ECR, CloudFront certificate) | "I will decide the deployment specs later after building the V1 for this application." | ADR 016 marked as proposals for the deployment specs |
| D51 | Who approves production deploys? (ADR 020 named Danny only) | "Add me and Fry as approvers for production deployment." | ADR 020, versioning amendment, platform spec |

Two of Badri's earlier answers were superseded within the session and are kept
here for the record. He first picked "Node.js replaces Workers" with "the same
SQLite tables in SQLite files", then added that SQLite is removed in favour of
PostgreSQL (D4). He first picked "Vite single-page app", then asked for a
multi-page application and confirmed one application with a URL per page (D2).

### How D22 to D29 were reached

In a second discussion the same day, Claude Code explained how Cloudflare Access
works today and what AWS must replace, then asked about sign-in. Two of Badri's
answers clashed with rules in the specs, and Claude Code raised both:

- **"Email is the central identity."** The specs never derive a principal from
  an email. Resolved: the email is the sign-in identity and the account key;
  Homer's principal is derived from a permanent Member UUID (D48).
- **"A personal access token is enough for human and agent workload."** The
  specs say an agent is a workload bound to an Agent, and a person cannot lend
  their identity. Resolved: one token type, marked Human or Agent (D24).

Claude Code also changed its earlier recommendation from tokens held in the
browser to a session held by the server, so that no token reaches JavaScript.

### Review of the decisions, D45 to D51

Badri asked for an analysis of whether every decision reached the stacked pull
requests. Claude Code found that several of its own recommendations had been
recorded as decided without an explicit answer, one reversal of Danny's
(D34) was not on the acceptance list, and some text was stale. Badri confirmed
or settled each recommendation (D45 to D51), and the text was corrected.

## Open questions

Badri will answer these before the pull request goes to Danny for review. The
full context and recommendation for each is in the intent's
[Open questions](../intent/client-server-aws.md#open-questions).

| Id | Question | Recommendation |
| --- | --- | --- |
| O1 | What replaces Cloudflare Access? Mostly decided (D22 to D28). Still open: O1b, MFA | MFA for admins at least |
| O2 | Does the API redesign include the machine protocols? Decided (D30) | — |
| O3 | Replace Jev (built) after the Cloudflare exit? Decided (D31) | — |
| O4 | Clef classification (ADR 004, not built). Decided (D32) | — |
| O5 | Workers AI as a Model Provider. Decided (D33) | — |
| O6 | sparkDash front door. Decided for now (D34); final choice when built | — |
| O7 | Keep RDS automated backups? Decided (D35) | — |
| O8 | UI design system and libraries | Badri decides |
| O9 | Domain name and DNS. Decided (D36); domain chosen at deployment | — |
| O10 | Instance sizes. Deferred to the deployment specs (D37) | m7g.large or similar; `db.t4g.medium` |
| O11 | Database access and migration tools. Decided (D38) | — |
| O12 | Request validation. Decided (D39) | — |
| O13 | API path prefix. Decided, with CORS (D40) | — |
| O14 | Danny's acceptance of the reversals. How to ask decided (D42); his yes is still required | — |
| O15 | Stale assumption in the Control Room migration plan. Decided (D43) | — |
| O16 | The calendar's 2,000-entry limit. Kept for v1 (D44) | Revisit later |
| O17 | Roles: which named bundles of Permissions | Badri decides later |
| O18 | Further agentic features | Badri decides later; each with its own spec |
| O19 | Machine protocol architecture beyond the paths | Badri decides later |

## Not done

- Nothing was merged on 2026-11-30. The proposal went to Danny as three stacked
  docs-only pull requests (D42), each with an acceptance checklist. Later status
  (#129 merged as a draft, #130 replaced by #148, Fry's relay of Danny's
  Cloudflare decision) is in
  [`architecture-review-2026-12-02.md`](architecture-review-2026-12-02.md).
- No code, configuration, CI or deployment guide changed.
