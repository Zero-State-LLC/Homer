# Homer people-facing API

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md),
[ADR 015](../adr/015-client-server-react-rest.md) and
[ADR 019](../adr/019-identity-and-access-on-aws.md). Not accepted.
Depends on: O17 (roles), O19 (machine protocol architecture). Decided: D39
(validation), D40 (prefix and CORS).

The React application calls this API, and so do agents, CLIs, backend scripts
and the [MCP server](../adr/021-mcp-server.md). It is served by `homer-api`
([ADR 018](../adr/018-three-services-by-caller.md)). Machine protocols are not
part of it; they are listed [at the end](#machine-protocols-not-in-this-api).

## Where the contract lives

`specs/api/openapi.yaml`, OpenAPI 3.1, added in phase P0 and extended by each
phase. Each phase spec lists the paths, Permissions and MCP tools it adds.

Validation (D39): OpenAPI 3.1 schemas are JSON Schema 2020-12, the language of
`specs/integration-contracts/`. The document references those schema files
instead of copying them. Requests are validated with Homer's existing strict
validators, or with Ajv against the same schemas where no validator exists. A
test checks that the document and the validators agree.

## Conventions

These carry over from the accepted specs unless a phase spec changes them.

- **Prefix and host.** `/api/v1` on the API host name, for example
  `https://api.homer.<domain>` (D40); the React application is on its own host
  name ([ADR 016](../adr/016-aws-hosting.md)).
- **Resources.** Plural nouns in kebab case: `/api/v1/repository-mappings`,
  `/api/v1/machines/{id}`. Query parameters filter a read; they never change
  state.
- **Credentials** ([ADR 019](../adr/019-identity-and-access-on-aws.md)):
  - the browser sends the session cookie that `homer-api` set after sign-in;
  - everything else sends a personal access token as
    `Authorization: Bearer homer_pat_...`.

  A request with both is refused (`400 ambiguous_credentials`).
- **Permissions.** Each operation declares the one Permission it needs (see
  [Permissions](#permissions)). Results:
  - no credential, or a bad one: `401 unauthorized`;
  - a valid credential without the Permission: `403 permission_denied`.
- **Revisions.** Every revisioned resource returns `ETag: "<revision>"`. A
  write needs `If-Match: "<revision>"`:
  - missing: `428 precondition_required`;
  - malformed: `400 invalid_precondition`;
  - stale: `409 revision_conflict`;
  - a body whose revision is not `expected + 1`: `400 invalid_next_revision`.
- **Bodies.** `application/json` only (`415 unsupported_media_type`
  otherwise). Request bodies are capped by streamed bytes, 256 KiB unless a
  phase spec says otherwise (`413 body_too_large`).
- **Errors.** `{"error": "<code>"}` with the codes the accepted specs already
  use. No stack traces, no echo of the request.
- **Headers.** Every response sends `Cache-Control: no-store` and
  `X-Content-Type-Options: nosniff`.
- **CORS (D40).** The browser calls the API cross-origin, in production and in
  local development. Only allowlisted application origins get CORS headers:
  the origin echoed with `Vary: Origin`, credentials allowed, methods `GET`,
  `POST`, `PUT`, `PATCH`, `DELETE`, request headers `Content-Type`, `If-Match`,
  `Authorization`, exposed header `ETag`, and a cached preflight. Never `*`.
  The allowlist is configuration per environment
  ([ADR 015](../adr/015-client-server-react-rest.md)).
- **Origin.** A cookie-authenticated write whose `Origin` is not on the
  allowlist gets `403 cross_origin_denied`.
- **Configuration.** Missing sign-in configuration answers `503`.

## Permissions

A Permission is one action on one resource, `<resource>:<action>`
([ADR 019](../adr/019-identity-and-access-on-aws.md)). A Member holds a set; a
personal access token holds a subset of its creator's. Holding every Permission
is admin. Roles, named bundles of Permissions, are decided later (O17).

The first list, from today's routes. Each phase spec confirms its part.

| Permission | Allows | Today's Scope |
| --- | --- | --- |
| `calendar:read` | Read the Activity Calendar | read |
| `fleet:read` | Read the Machine fleet status | read |
| `credentials:read` | Read the Credential Directory views the caller is granted | read |
| `repository-mappings:read` | Read Repository mappings | read |
| `repository-mappings:write` | Replace Repository mappings | admin |
| `runner-fleet:read` | Read runner fleet configuration | admin |
| `runner-fleet:write` | Change runner fleet configuration | admin |
| `machines:read` | Read a machine's binding, observation and lifecycle history | admin |
| `machines:operate` | Request Resume, Drain, Disconnect or Revoke | admin |
| `machines:enroll` | Change a machine's binding; create or revoke its machine token | admin |
| `fleet-collector:manage` | Read and change the Fleet Collector binding; create or revoke its machine token | admin |
| `buzz-channels:read` | Read the Buzz channel allowlist | admin |
| `buzz-channels:write` | Change the Buzz channel allowlist | admin |
| `members:read` | List Members, their Permissions and history | — (new) |
| `members:manage` | Invite, change Permissions, disable; list and revoke anyone's tokens | — (new) |

Rules:

- Any signed-in caller may read `GET /api/v1/version`, `GET /api/v1/me` and
  `GET /api/v1/me/setup`, and manage their own tokens and Agent registrations.
- Machine Permissions (`runner-controller:report`, `fleet:report`) exist only on
  machine tokens and are not in this list.

## Proposed route map

Today's routes are in `packages/catalog-worker/src/routes.ts` and the path
literals in `packages/catalog-worker/src/*.ts` [verified, 2026-11-30]. The final
shape of each route is fixed in its phase spec.

| Today (`homer-catalog`) | Proposed | Permission | Phase |
| --- | --- | --- | --- |
| `GET /v1/version` | `GET /api/v1/version` ([ADR 020](../adr/020-versions-and-deploys-on-aws.md)) | signed in | P0 |
| `GET /v1/calendar` | `GET /api/v1/activity-calendar` with `timeZone`, `bucket`, `actorId`, `actorKind`, `projectId`, `day` | `calendar:read` | P1 |
| `GET /v1/catalog`, `GET /v1/admin/catalog/snapshot` | `GET /api/v1/repository-mappings` | `repository-mappings:read` | P2 |
| `PUT /v1/admin/catalog` | `PUT /api/v1/repository-mappings` | `repository-mappings:write` | P2 |
| `GET /v1/admin/catalog/archive` | Deferred (D12) | — | — |
| `GET /v1/fleet` | `GET /api/v1/fleet/status` | `fleet:read` | P3 |
| `GET`, `PUT /v1/admin/runners/config` | `GET`, `PUT /api/v1/runner-fleet/config` | `runner-fleet:read`, `runner-fleet:write` | P3 |
| `GET`, `PUT /v1/admin/runners/binding?machineId=` | `GET`, `PUT /api/v1/machines/{id}/binding` | `machines:read`, `machines:enroll` | P3 |
| — | `POST`, `DELETE /api/v1/machines/{id}/token` | `machines:enroll` | P3 |
| `GET`, `POST /v1/admin/runners/lifecycle?machineId=` | `GET`, `POST /api/v1/machines/{id}/lifecycle-operations` | `machines:read`, `machines:operate` | P3 |
| `GET /v1/admin/runners/observation?machineId=` | `GET /api/v1/machines/{id}/observation` | `machines:read` | P3 |
| `GET`, `PUT /v1/admin/fleet/collector` | `GET`, `PUT /api/v1/fleet-collector/binding`; `POST`, `DELETE /api/v1/fleet-collector/token` | `fleet-collector:manage` | P3 |
| `GET`, `PUT /v1/admin/buzz/channels` | `GET`, `PUT /api/v1/buzz-channels` | `buzz-channels:read`, `buzz-channels:write` | P4 |
| `GET /v1/credentials`, `/v1/credentials/{id}` | `GET /api/v1/credentials`, `/api/v1/credentials/{id}` | `credentials:read` | P5 |
| `GET /v1/my-setup` | `GET /api/v1/me/setup` | signed in | P5 |

### New routes for Members, sign-in and tokens (phase P0)

| Route | What it does | Permission |
| --- | --- | --- |
| `GET /api/v1/auth/login` | Starts sign-in at Cognito (email and password, or Google) | none |
| `GET /api/v1/auth/callback` | Finishes sign-in, matches the verified email to a Member, sets the session cookie | none |
| `POST /api/v1/auth/logout` | Ends the session | session |
| `GET /api/v1/me` | The caller: Member, email, Permissions; for a token, also its kind and Agent | signed in |
| `GET`, `POST /api/v1/me/access-tokens` | List or create the caller's personal access tokens (Human or Agent; Permissions; lifetime 30, 60 or 90 days, 1 year, or never) | session only |
| `DELETE /api/v1/me/access-tokens/{id}` | Revoke one of the caller's tokens | signed in |
| `GET`, `POST /api/v1/me/agents` | List or register the caller's Agents, for Agent tokens | session only |
| `GET /api/v1/members` | List Members | `members:read` |
| `POST /api/v1/members` | Invite a Member by email, with Permissions | `members:manage` |
| `GET /api/v1/members/{id}` | A Member, their sign-in methods, tokens (never secrets) and history | `members:read` |
| `PATCH /api/v1/members/{id}` | Change Permissions, email or status (`If-Match`) | `members:manage` |
| `DELETE /api/v1/members/{id}/access-tokens/{tokenId}` | Revoke anyone's token | `members:manage` |

"Session only" means a browser session is required: a token cannot create
another token or register an Agent.

### MCP

`/mcp` on the same host serves the [MCP server](../adr/021-mcp-server.md)
(phase P7). Each tool wraps one operation above and needs the same Permission.

## Pages

Pages are React routes, not API paths. Each keeps the rules its spec gives it
today. Its look is open (O8).

| Today | Proposed page | Permission |
| --- | --- | --- |
| `/v1/workspace/calendar` | `/calendar` | `calendar:read` |
| `/v1/workspace/fleet` (Machine fleet) | `/fleet` | `fleet:read` |
| `/v1/workspace/credentials` | `/credentials` | `credentials:read` |
| `/v1/workspace/my-setup` | `/my-setup` | signed in |
| `/v1/admin/overview` | `/admin` | any admin Permission |
| `/v1/admin/repositories`, `/v1/admin/catalog/editor` | `/admin/repositories` | `repository-mappings:read` |
| `/v1/admin/machines` (Machine fleet setup) | `/admin/machines` | `runner-fleet:read` |
| `/v1/admin/runners` (Runner fleet) | `/admin/runners` | `runner-fleet:read` |
| `/v1/admin/buzz/channels/view` | `/admin/buzz-channels` | `buzz-channels:read` |
| — (new) | `/sign-in` | none |
| — (new) | `/account`: the caller's tokens and Agents | signed in |
| — (new) | `/admin/members`: user management | `members:read` |

Every `.css` and `.js` route under `/v1/workspace/` and `/v1/admin/` goes away;
CloudFront serves the application's files.

## Machine protocols (not in this API)

Served by `homer-intake` on its own host name. Badri decided to tidy the paths
only (D30): bodies, status codes and the integration contracts are unchanged,
and machines send a Homer machine token instead of an Access service token
([ADR 019](../adr/019-identity-and-access-on-aws.md)). Their wider
architecture is O19.

| Today | Proposed path on `homer-intake` | Credential |
| --- | --- | --- |
| `POST /v1/hooks/github` | `POST /v1/webhooks/github` | GitHub's HMAC signature |
| `GET /v1/runner-controller/poll?machineId={id}` | `GET /v1/machines/{id}/desired-state` | machine token, `runner-controller:report` |
| `POST /v1/runner-controller/report?machineId={id}` | `POST /v1/machines/{id}/reports` | machine token, `runner-controller:report` |
| `POST /v1/fleet/report` | `POST /v1/fleet-reports` | machine token, `fleet:report` |

They are described in their own OpenAPI document,
`specs/api/intake-openapi.yaml`, added in phase P2 and extended in phase P3.
