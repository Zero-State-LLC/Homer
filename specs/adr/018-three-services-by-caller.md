# ADR 018: three Node.js services, split by who calls them

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decisions: D3, D7 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Would supersede: [ADR 013](013-catalog-worker-boundary.md) and
[ADR 014](014-homer-buzz-worker.md), keeping their reasons.
Depends on: O14, O19.

## Context

ADR 013 split Homer by caller: `homer-catalog` for people and `homer-intake` for
machines. Its reasons:

- **blast radius:** the public webhook does not run with the admin audiences;
- **deploys:** a page change does not redeploy intake;
- **host names:** the webhook has its own.

ADR 014 added `homer-buzz` as the only holder of Homer's Buzz key, so that the
key never shares a Worker with the webhook or the admin pages.

ADR 013 noted a gap it could not close: a Durable Object binding cannot be
limited to reads, so `homer-catalog`'s calendar could append to the Event Ledger.

Badri wants Node.js with Express in place of every Worker (D3), split in three
by caller (D7).

## Decision

1. **Three services, one codebase.** Each is a separate container image built
   from the same repository and the same packages:

   | Service | Caller | Proves who it is with | Holds | Package |
   | --- | --- | --- | --- | --- |
   | `homer-api` | People and agents, through the React application or directly | Session cookie or personal access token, with Permissions ([ADR 019](019-identity-and-access-on-aws.md)) | No webhook secret, no machine credential, no Buzz key | `packages/api` |
   | `homer-intake` | GitHub; runner controllers; the Fleet Collector | HMAC for GitHub; Homer-issued machine token | `GITHUB_WEBHOOK_SECRET` | `packages/intake` |
   | `homer-jobs` | Nobody: it has no inbound port | — | Homer's Buzz key | `packages/jobs` |

   `homer-jobs` runs the schedules: the every-minute fleet Alert projection and
   Buzz collection, which ADR 014 gave `homer-buzz`.
2. **A route declares its caller.** ADR 013's rule 4 stays. Each service's
   router names, for every path, the caller kind and Scope, and refuses a path
   it does not list before any handler runs (as `catalogRoutes` and
   `intakeRoutes` do today).
3. **Bindings become database grants.** Each service connects as its own
   PostgreSQL role ([ADR 017](017-postgresql-storage.md)):

   | Role | `ledger` | `catalog` | `fleet` | `buzz` | `evidence` | `alerts` | `identity` |
   | --- | --- | --- | --- | --- | --- | --- | --- |
   | `homer_api` | read | read, append revisions | read, append revisions and operations | read, append revisions | read | read | read, write |
   | `homer_intake` | read, append | read | read, append reports | — | read, append | — | read machine tokens; record last use |
   | `homer_jobs` | read, append | read | read | read | — | read, write | — |

   `homer_api` cannot append to the Event Ledger. That closes the gap ADR 013
   left open. No role may `UPDATE` or `DELETE` history.
4. **One host name per caller.** `homer-api` is reached through the API host
   name under `/api/v1` (and `/mcp`); `homer-intake` through the intake host name
   ([ADR 016](016-aws-hosting.md)). A request for an intake path on the API host
   name is refused, and the reverse. The React application is on its own host
   name and reaches `homer-api` through strict CORS (D40).
5. **Versions.** `homer-api` serves `GET /api/v1/version`. `homer-intake` and
   `homer-jobs` serve no version route; their Deploy Receipt takes the version
   from the image ([ADR 020](020-versions-and-deploys-on-aws.md)).
6. **A fourth service needs its own ADR**, as ADR 013 required. The MCP server
   is not one: it is part of `homer-api`, because its callers are people's
   agents ([ADR 021](021-mcp-server.md)).

## Options considered

| Option | Blast radius | Deploys | Cost |
| --- | --- | --- | --- |
| **Three services by caller (chosen)** | A page bug cannot reach the webhook secret or Buzz key; intake holds no person's session or token; the API cannot append | Each image deploys alone, except a migration, which all share | Three images and three roles; one Express app pattern |
| One service | Everything shares secrets and grants | One deploy | Reverses ADRs 013 and 014 |
| A service per concern | Smallest | Many deploys | Too much for a team this size, as ADR 013 found |

## Consequences

- `packages/catalog-worker` and `packages/intake-worker` are replaced, phase by
  phase, by `packages/api` and `packages/intake`. Their pure parts move into
  shared packages, not into a service.
- A database migration is shared by every service, so the migration runs first
  and must be backward-compatible with the services still running the previous
  image (expand, then contract).
- ADR 013's deploy order (ledger, then catalog, then intake) is replaced by ADR
  020's: migrations, then services.
- If Danny accepts, ADRs 013 and 014 get `Status: superseded by ADR 018`.

## References

- [ADR 013](013-catalog-worker-boundary.md), [ADR 014](014-homer-buzz-worker.md)
- Today's routers: `packages/catalog-worker/src/routes.ts`,
  `packages/intake-worker/src/index.ts`
- [Buzz spec](../buzz/spec.md), for the schedules and the key
