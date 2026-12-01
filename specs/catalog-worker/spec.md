# Cloudflare runtime catalog

Status: accepted by Danny on 2026-11-20, by his Cloudflare hosting direction,
under the accepted foundation intent and the migration plan's authenticated
adapter step.

## Proposed amendment: client-server Homer on AWS (draft)

Not accepted. Applies only if Danny accepts the draft
[client-server intent](../../docs/intent/client-server-aws.md) and
ADRs [015](../adr/015-client-server-react-rest.md) to
[021](../adr/021-mcp-server.md). The accepted text
below is unchanged until then. O-numbers are the intent's open questions.

- **Service and storage.** The catalog moves to `homer-api`
  ([ADR 018](../adr/018-three-services-by-caller.md)). The `MappingCatalogObject`
  Durable Object becomes the `catalog.history` table
  ([ADR 017](../adr/017-postgresql-storage.md)). Revision, `If-Match`, history
  and principal-digest rules are unchanged.
- **Routes.** `GET /v1/catalog`, `GET /v1/admin/catalog/snapshot` and
  `PUT /v1/admin/catalog` become `GET` and `PUT /api/v1/repository-mappings`
  ([API map](../api/README.md); D40). Status and error codes are unchanged.
- **Sign-in.** "Signed Access JWT", the read and admin application audiences and
  the Access JWKS become [ADR 019](../adr/019-identity-and-access-on-aws.md):
  a server-held session after email-and-password or Google sign-in for the UI,
  and personal access tokens for everything else. Read and admin become the
  `repository-mappings:read` and `repository-mappings:write` Permissions. The
  principal-digest and no-email rules carry over as its invariants.
- **Runtime catalog editor.** The editor page and its script and style routes
  become the React page `/admin/repositories`
  ([ADR 015](../adr/015-client-server-react-rest.md)). Every behaviour rule in
  that section stays: load, review, save with `If-Match`, disabled save while in
  flight, confirmation before reloading a dirty draft, the draft kept on a stale
  revision, an expired session or an uncertain network result, no automatic
  retry, and text rendered as text. The CSP and headers move to CloudFront and
  the API (ADR 015).
- **CORS (D40).** "Cross-origin browser requests are refused; no permissive
  CORS is enabled" becomes "only allowlisted application origins get CORS,
  with credentials; nothing permissive". The React application and the API are
  on separate origins in production and local development
  ([ADR 015](../adr/015-client-server-react-rest.md)). Writes still check
  `Origin`, now against the allowlist.
- **Deferred (D12).** "Catalog recovery contract" and "Hosted recovery runner"
  are deferred, not removed.
- **Workflows and acceptance.** Steps 1, 2 and 6 become Members and Permissions
  (ADR 019), AWS (ADR 016) and production only for v1 (D9). Step 5, "under local
  workerd", becomes "against PostgreSQL in Docker Compose". "Dry-run the actual
  Worker bundle" becomes "build the `homer-api` image".
- **Name.** If accepted, this spec is renamed "Repository catalog" in phase P2.

## Architecture and contracts

Cloudflare Workers serves the catalog API. A SQLite-backed Durable Object stores
versioned mappings and an append-only revision history. Cloudflare Access supplies
authenticated application tokens. No other hosting service is required.

Inventory and Project mappings remain runtime data. Access policies live in
Cloudflare Access. Deployment configuration supplies the Access issuer, distinct
read/admin application audiences and catalog object name. No account inventory,
principal allowlist, application id, credential or domain is seeded in code.

GET `/v1/catalog` requires a signed Access JWT for the read or admin application.
PUT `/v1/admin/catalog` requires the admin application audience. It accepts the complete
next MappingSnapshot with an `If-Match` header containing the quoted current
revision. Missing precondition returns 428, stale revision 409, invalid snapshot
400, oversized body 413, absent/invalid token 401. Missing deployment configuration
returns 503. Unknown routes return 404. API responses are JSON and `no-store`.

Tokens must use RS256 and have matching issuer/audience, expiry and issued-at
claims, application token type, and a nonempty subject or signed service-token
common_name. Signing keys are loaded from the configured
Access JWKS endpoint and refreshed by jose. A header's presence is not proof of
authentication. The read and admin audiences must differ. Email or display-name
headers cannot grant access. Application audience is the Scope boundary; Access
policies must limit the admin application to authorized administrators.

Cross-origin browser requests are refused; no permissive CORS is enabled.
Only application/json writes are accepted and actual streamed body bytes are
capped at 256 KiB. Bodies and tokens are never logged. The catalog is internal
configuration, not an Event Ledger API or a Work Session claim endpoint.

The Durable Object validates the complete snapshot again, checks that the next
revision is exactly expected+1, and inserts history in one synchronous transaction.
The current snapshot is the latest history row. Concurrent writers cannot both
win. History cannot be edited or deleted. Initial inventory is empty revision 0.
Each revision records server UTC time and a SHA-256 digest of issuer plus verified
user/service principal, not the token or email. Restoring an old mapping is a new revision, never
a history rewrite. RPC bindings are trusted capabilities and must not be granted
to untrusted Workers.

## Workflows and acceptance

1. Configure two Access applications and their read/admin policies.
2. Deploy to an isolated Cloudflare environment only after explicit deployment
   authorization. This change supplies no production route or live credentials.
3. Read current inventory and revision; authorized admins submit a full validated
   replacement with If-Match. Readers see the new inventory on the next request.
4. Verify denied unauthenticated/read-only writes, wrong issuer/audience/algorithm,
   forged/expired tokens, same-origin enforcement and malformed/oversized bodies.
5. Verify concurrent writes, restart persistence, stale revisions and immutable
   history under local workerd. Dry-run the actual Worker bundle.
6. Before production, prove Access policies, key rotation, private backup/restore,
   deployment bindings, and authorized read/write/rollback on Cloudflare itself.

References: docs/intent/home-foundation.md, specs/github-collector/spec.md,
docs/migration/control-room.md; CONTEXT.md Scope, Context Pin and Identity Binding.
The read agent-context HANDOFF/STATUS dates are not live Homer evidence.

Primary platform references:

- <https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/>
- <https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/>
- <https://github.com/panva/jose>

## Catalog recovery contract

GET `/v1/admin/catalog/archive` requires the admin application audience and
returns a version 1 archive with every persisted revision, its original principal
digest and recorded-at instant, the head revision and a SHA-256 content digest.
The initial empty revision 0 is implicit. Export captures history synchronously
before hashing so concurrent replacements cannot mix states in one archive.
Readers cannot export history. Missing/invalid authentication returns 401.

The archive is canonical JSON: `{version, headRevision, entries, digest}` with
entries `{snapshot, principalDigest, recordedAt}` in revision order. The digest
covers UTF-8 JSON of the first three fields in that order, using normalized
MappingSnapshots. Unknown fields are rejected, not silently removed. Revisions
must be contiguous from 1 through headRevision; digests and UTC timestamps must
be valid. The digest detects corruption, not an attacker who can replace both
archive and digest. Operators must retain the expected digest separately in
trusted private recovery evidence.

This first atomic recovery format is capped at 768 KiB of complete encoded JSON
and 1,000 revisions. Export refuses larger histories with 413, never truncates.
It does not claim a general paginated backup service. Capacity monitoring and a
paginated successor are required before these limits are approached.

`restoreArchive(archive, expectedDigest)` is an internal trusted-binding RPC,
never an HTTP endpoint. It validates the entire archive and the independently
supplied digest before one synchronous transaction. The target must contain no
history rows. All revisions and original audit fields are inserted atomically;
a failure leaves the target empty. Concurrent restore or normal writes cannot
overwrite the winner. Existing history is never replaced, even when its current
inventory is empty. The restored current snapshot and re-exported archive must
match the source exactly, including after object restart.

Recovery workflow: export through authenticated admin access to approved private
storage, retain digest and row count, restore through an authorized maintenance
binding into a separate namespace/object, then re-export and compare every
revision and audit field. Do not route callers or Collectors to the restored
object until reconciliation and human cutover approval. This catalog operation
neither exports nor restores the Event Ledger. Rollback of mapping content on a
live object still uses a new revision through the normal If-Match API.

Acceptance includes denied reader/anonymous exports, altered content/digest,
revision gaps, invalid audit fields, oversized archives, occupied targets,
concurrent restores, injected mid-import failure, and restart reconciliation.

## Hosted recovery runner

A separate maintenance Worker may run the catalog drill through a Cloudflare
Workflow invoked by the authenticated management API. It has no HTTP operation,
public hostname, schedule or Access policy. Its source binding reads the staging
catalog; its recovery binding targets its own SQLite namespace. Private R2 stores
one immutable archive per drill identifier. The source catalog is never replaced.
The runner requires an independently retained expected digest and an explicit
runtime enable flag. No inventory, principal or hosting account is compiled in.

The restore workflow validates and saves the archive before touching the target,
reads the backup back, restores an empty target, and re-exports every revision for
exact comparison. A retry may acknowledge an already identical target; any
other occupied target fails. A verify-only invocation reads the existing backup
and target without creating either. Workflow outputs contain only the archive
key, digest, revision count and verification outcome, never archive rows or
principal digests. Disable the runner and remove the source binding after the
drill. Keep private backup and recovery storage for evidence; do not delete
history as cleanup. Production cutover and Event Ledger restoration are separate.

## Runtime catalog editor

An operator opens GET `/v1/admin/catalog/editor` using the existing admin Access
application. The editor and its script/style assets require the admin audience;
reader tokens cannot load them. GET `/v1/admin/catalog/snapshot` supplies the
current snapshot under the same admin path, without requiring a second login.
These routes do not change policies, create credentials or seed inventory.

The editor loads runtime data, accepts a JSON array of Repository mappings,
shows the current and proposed mappings for review, then saves through the
existing PUT operation. It derives the next revision from the loaded revision
and sends If-Match. Editing invalidates review. Save remains disabled until a
successful load and review, and while a request is in flight. Reloading a dirty
draft requires confirmation. A stale revision, expired session or uncertain
network result preserves the draft and requires reload and reconciliation;
there is no automatic write retry or silent overwrite. A successful save shows
the server-returned snapshot. No Project or Identity Binding is inferred.

The HTML contains no runtime inventory, secrets, tokens or principal identifiers.
Dynamic text uses textarea.value and textContent, never HTML interpolation.
Same-origin external script/style assets, a restrictive Content Security Policy,
frame denial, no-store and no-referrer headers protect the editor. Existing
origin checks, JSON body limits, admin authentication and transactional history
remain the write boundary. Local acceptance covers all new routes, reader and
anonymous denial, script behavior on load/review/conflict/session/network failures,
double submission and preservation of drafts.
