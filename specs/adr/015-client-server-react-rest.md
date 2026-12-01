# ADR 015: a React application and a REST API replace server-rendered pages

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decisions: D2, D10, D11 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Depends on: O8. Decided: D39, D40.

## Context

`homer-catalog` builds every page as an HTML string inside Worker TypeScript,
and ships its behaviour as a script string served from the same Worker
[verified: `packages/catalog-worker/src/admin.ts`, `calendar-ui.ts`,
`fleet-status-ui.ts`, `directory-ui.ts`, `machine-ui.ts`, `runner-ui.ts`,
`editor.ts`, `repositories.ts`, `buzz-channels.ts`]. Each page:

- escapes values by hand (`escape()` in `admin.ts`);
- repeats its own navigation, status messages and busy and dirty state;
- can be tested only through the Playwright journey
  (`scripts/catalog-browser/journey.mjs`), because the script is a string.

Most pages already have a JSON twin: `/v1/calendar` beside
`/v1/workspace/calendar`, `/v1/fleet` beside `/v1/workspace/fleet`, and
`/v1/admin/runners/config` and `/v1/admin/catalog/snapshot` behind the admin
editors. So the server already does the work an API does; it also renders.

Badri wants UI work to be easier, and a redesigned UI (D10).

## Decision

1. **Pages leave the server.** A React application, built with Vite and routed
   with React Router, renders every page. Each page has its own URL that can be
   bookmarked, and the browser's Back and Forward work (D2). No Homer service
   returns HTML.
2. **The people-facing API is REST, described in OpenAPI** (D11). Resources are
   nouns (`/api/v1/repository-mappings`, `/api/v1/machines/{id}/binding`). The
   proposed map from today's routes is in
   [`specs/api/README.md`](../api/README.md). The OpenAPI document is the
   contract between the application and `homer-api`. Every route in it has
   tests, and a test checks that the document and the server's validators
   agree (D39).
3. **Two origins, joined by strict CORS (D40).** The React application and the
   API have separate origins, in production and in local development:
   - production: the application at `https://homer.<domain>` (CloudFront and
     S3), the API at `https://api.homer.<domain>` under `/api/v1` (the load
     balancer in front of `homer-api`) ([ADR 016](016-aws-hosting.md));
   - local development: the Vite server (for example `http://localhost:5173`)
     and `homer-api` on another port.

   `homer-api` answers cross-origin browser requests only from an explicit
   allowlist of application origins, set per environment, never `*`:
   - `Access-Control-Allow-Origin` echoes the allowlisted origin, with
     `Vary: Origin`; any other origin gets no CORS headers, and its writes get
     `403 cross_origin_denied`;
   - `Access-Control-Allow-Credentials: true`, so the session cookie is sent;
   - allowed methods `GET`, `POST`, `PUT`, `PATCH`, `DELETE`; allowed request
     headers `Content-Type`, `If-Match`, `Authorization`; exposed header
     `ETag`;
   - preflight (`OPTIONS`) answers are cached with `Access-Control-Max-Age`.

   This amends the accepted catalog rule "cross-origin browser requests are
   refused; no permissive CORS is enabled" to "only allowlisted application
   origins, with credentials, and nothing permissive". Danny must accept it
   (O14).

   The other accepted rules still hold:
   - the API checks `Origin` on every cookie-authenticated write, against the
     allowlist;
   - the strict Content Security Policy (`default-src 'none'`, `script-src
     'self'`, `frame-ancestors 'none'`), `no-store`, `no-referrer` and
     `X-Frame-Options: DENY` move from `adminHeaders()` to a CloudFront
     response-headers policy for the application. `connect-src` names `'self'`
     and the API origin only. API responses keep their own headers.
4. **Behaviour rules carry over to the components.** Every behaviour rule an
   accepted spec places on a page holds in its React page. These include:
   - review before save, and `If-Match` with the loaded revision;
   - keeping the draft on a conflict, an expired session or an uncertain
     network result, and never retrying a write automatically;
   - asking before a dirty draft is reloaded;
   - dynamic text as text, never as HTML (no `dangerouslySetInnerHTML`);
   - no secret in `localStorage`, `sessionStorage`, IndexedDB, URLs or drafts.
5. **Look and feel is open.** The specs name no component or styling library.
   Badri chooses them (O8). Accessibility requirements already in the specs
   (keyboard and focus, mobile without horizontal scroll, status messages) are
   requirements of every page.
6. **Sign-in.** The React application holds no token. `homer-api` keeps the
   session and sets an `HttpOnly`, `SameSite=Strict` cookie after email and
   password or Google sign-in ([ADR 019](019-identity-and-access-on-aws.md)).
   Pages show only what the Member's Permissions allow; the API enforces it.
7. **Machine routes are not part of this API.** They stay on `homer-intake`,
   with REST-style paths and unchanged bodies (D30): `POST /v1/webhooks/github`,
   `GET /v1/machines/{id}/desired-state`, `POST /v1/machines/{id}/reports` and
   `POST /v1/fleet-reports` ([API spec](../api/README.md#machine-protocols-not-in-this-api)).

## Options considered

| Option | UI work | Fit with "client-server" | Cost |
| --- | --- | --- | --- |
| Keep server-rendered strings | No change; still hard | Not client-server | None |
| Server-rendered React (Next.js, Remix) | Easier | The server renders again; two runtimes for one page | A Node.js renderer beside the API |
| **React application and REST API (chosen)** | Easier; components and unit tests | Clean: the server answers JSON only | Cross-origin calls need a strict CORS allowlist (D40); one more build (the application). Sign-in stays on the server ([ADR 019](019-identity-and-access-on-aws.md)) |
| Separate HTML entry point per page (Vite multi-page mode) | Easier | Client-server | A full reload between pages; shared state and sign-in repeated per page |

## Consequences

- The modules that build HTML are removed when their phase ends: `admin.ts`,
  `admin-headers.ts`, the `*-ui.ts` modules, `editor.ts` and `repositories.ts`,
  and the page half of `buzz-channels.ts`.
- `scripts/catalog-browser/journey.mjs` is rewritten to drive the React
  application against Docker Compose (phase P6). The rule that browser tests use
  real routes, not mocked responses, stays.
- The routes for scripts and styles (`/v1/admin/catalog/editor.js`,
  `/v1/workspace/calendar.css` and others) disappear; CloudFront serves the
  application's own files.
- A new package, `packages/web`, holds the application.

## References

- Today's routes: `packages/catalog-worker/src/routes.ts`,
  `packages/intake-worker/src/index.ts`.
- Today's headers: `packages/catalog-worker/src/admin-headers.ts`.
- Page rules: [catalog spec](../catalog-worker/spec.md#runtime-catalog-editor),
  [credential-admin spec](../credential-admin/spec.md#admin-ui),
  [directory contract](../credential-admin/directory-contract.md),
  [runner lifecycle](../runner-lifecycle/spec.md),
  [fleet monitoring](../fleet-monitoring/spec.md).
