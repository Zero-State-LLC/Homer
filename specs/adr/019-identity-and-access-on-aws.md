# ADR 019: members, sign-in and access tokens

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decisions: D22 to D28 and D45 to D49 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Still open: O1b (MFA) and O17 (roles), both deferred by Badri.

## Context

Cloudflare Access signs everyone in today. Homer's own check is in
`packages/catalog-worker/src/access.ts` [verified, 2026-11-30]:

- the token comes in `Cf-Access-Jwt-Assertion`, at most 16,384 characters;
- RS256 only; issuer pinned to `https://<team>.cloudflareaccess.com`; keys from
  the issuer's JWKS;
- audience pinned: read or admin for people, `RUNNER_CONTROLLER_AUD` and
  `FLEET_COLLECTOR_AUD` for machines;
- the principal is the SHA-256 of issuer and identity, never an email;
- human and workload principals are kept apart.

Agents (Claude Code, Codex and others) call Homer today as workloads, with
Access service tokens. A workload must be bound to an Agent with an
Accountable Human, and a Human cannot inherit workload identity
([directory contract](../credential-admin/directory-contract.md)).

Leaving Cloudflare (D5) removes Access. Badri decided how people, agents and
machines get in instead (D22 to D28).

## Decision

### 1. Members

- A **Member** is one person with a Homer account. Each Member has exactly one
  email, unique across Homer: **the email is the account's identity for
  sign-in** (D22).
- Membership is **by invitation only**. An admin invites an email address on the
  user management page; nobody can sign themselves up.
- Homer keeps Members in PostgreSQL (`identity.members`), with:
  - status: invited, active or disabled;
  - Permissions;
  - an append-only history of every change, with who made it and when.
- **Each Member has a permanent id, a UUID** (D48), and Homer's principal is
  derived from it, not from the email: the SHA-256 of `homer` and
  `member:<uuid>`. An admin may correct a Member's
  email; the principal, and every Activity Event and Identity Binding that
  points at it, stays the same.

### 2. Signing in to the UI

- Two ways, both ending at the same Member (D22):
  - **email and password**;
  - **Sign in with Google**, accepted only when Google's verified email equals
    an invited or active Member's email.
- **Amazon Cognito** checks the password or the Google account. Homer does not
  store passwords. Cognito's self-sign-up is off. Inviting a Member creates
  their Cognito user, and disabling a Member disables it.
- After Cognito, `homer-api` finishes the sign-in:
  1. It looks up the Member by verified email.
  2. Anyone else is refused, and no session is created.
  3. A disabled Member is refused.
- **The session is held by the server** (the backend-for-frontend pattern):
  - `homer-api` exchanges Cognito's code (authorization code with PKCE) and
    keeps the tokens in `identity.sessions`;
  - the browser gets only a random session id, in a cookie marked `HttpOnly`,
    `Secure`, `SameSite=Strict`, `Path=/api`;
  - no token ever reaches JavaScript, `localStorage` or a URL.
- The cookie is set by the API host name and is host-only. The application and
  API host names share one site (for example `homer.<domain>` and
  `api.homer.<domain>`), so a `SameSite=Strict` cookie is still sent on the
  application's credentialed requests. `SameSite=Strict`, the CORS allowlist and
  the `Origin` check on writes together protect against cross-site requests
  (D40). After sign-in, `homer-api` redirects only to an allowlisted
  application origin.
- **MFA is deferred (O1b).** The design leaves room for it: Cognito can require
  it, and the credential-admin spec's "fresh authentication for consequential
  actions" maps to Cognito's `auth_time`.

### 3. Permissions

- A **Permission** is one action on one resource, named
  `<resource>:<action>`: for example `calendar:read`,
  `repository-mappings:write`, `machines:operate`, `members:manage`.
- The first list is in the [API spec](../api/README.md#permissions). Each phase
  spec adds the Permissions its routes need.
- Every route declares the Permission it needs. A request without it gets
  `403 permission_denied`.
- A Member holds a set of Permissions, set by an admin. **Holding every
  Permission makes a Member an admin** (D25).
- **Roles are deferred (O17).** When Badri defines them, a role is a named bundle
  of Permissions and changes nothing below.
- In glossary terms, a Scope becomes the set of Permissions a caller holds (see
  the proposed notes in `CONTEXT.md`).

### 4. Personal access tokens

Everything except the browser uses an access token: agents, CLIs, backend
scripts and MCP clients (D23).

- A Member creates a token on the `/account` page and chooses three things:
  1. **Who uses it** (D24):
     - **Human**: it acts as the Member, with the Member's principal;
     - **Agent**: it acts as a named Agent registration owned by the Member.
       The Agent registration has its own workload principal, bound to an
       Agent with the Member as its Accountable Human. Rotating the Agent's
       token keeps its principal.
  2. **Permissions**: any subset of the Member's own, up to all of them (an
     admin token) (D25).
  3. **Lifetime**: 30 days, 60 days, 90 days, 1 year, or never expires (D26).
- **Strict enforcement on every request** (D23, D25):
  - A token cannot be created with a Permission its creator lacks.
  - On every request the token's effective Permissions are **its own
    Permissions intersected with its creator's current Permissions**. If a
    Member loses a Permission, every token they made loses it at once. If a
    Member is disabled, every token they made stops working.
  - No token can do what the invariants forbid, whatever its Permissions:
    edit or delete an Activity Event (only a Correction, with evidence), write
    a record another system is the Authority for, or read One Mind content.
- **Format and storage.**
  - A token is `homer_pat_<id>_<secret>`, where the secret is at least 32
    random bytes. It is shown once.
  - Homer stores only a SHA-256 hash of the secret, with: creator,
    Human or Agent, Permissions, created, expires, last used, revoked.
  - Tokens are sent as `Authorization: Bearer`, compared in constant time and
    never logged.
  - A Member can list and revoke their tokens; an admin can list and revoke
    anyone's.
- A token that never expires is allowed (D26). It is listed with its last-used
  time, so stale ones can be found and revoked.

### 5. Machine tokens

- Runner controllers and the Fleet Collector use **Homer-issued machine tokens**
  (D27), not Cognito.
- An admin creates one when enrolling a machine or binding a Fleet Collector.
  It is `homer_mt_<id>_<secret>`, shown once, and kept in 1Password as Access
  service tokens are today.
- For now (D49), a machine token carries only its protocol's Permissions
  (`runner-controller:report`, `fleet:report`), which no personal token can
  hold. It is tied to the machines its binding names, as today. A feature spec
  may later give machines more Permissions to read and write Homer's
  information.
- `homer-intake` checks machine tokens and accepts nothing else on machine
  paths.
- Revoking the token or the binding stops the machine at once.

### 6. The GitHub webhook

Unchanged: HMAC-SHA256 over the exact body bytes. Its secret moves to Secrets
Manager.

### 7. Agents and what they may change

- Agents help manage Homer (D28). With a token's Permissions, an agent can do
  anything the API and the MCP server
  ([ADR 021](021-mcp-server.md)) allow that token.
- Further agentic features are decided later (O18).

### Invariants kept from today

1. Every credential is verified on every request: a session id is looked up and
   checked for expiry; a token's hash, expiry, revocation and creator status are
   checked. A header's presence is never proof.
2. The principal is a digest, never an email or display name. Email and display
   name never grant access by themselves; the email is matched only after
   Cognito has verified it.
3. Human and workload principals stay apart. An Agent token is a workload; a
   machine token cannot open a person's route; a personal token cannot poll or
   report as a machine.
4. Missing sign-in configuration answers 503. No credential, or a bad one,
   answers 401. A valid credential without the needed Permission answers 403.
5. Local runs and CI use synthetic identities: a synthetic issuer for sign-in,
   and tokens minted by a seed command. No real credential is in the tree.

## Options considered

| Option | People | Agents and scripts | Machines | Why not chosen |
| --- | --- | --- | --- | --- |
| **Cognito for UI sign-in; Homer-issued tokens for everything else (chosen)** | Email and password, or Google mapped to the email | Personal access tokens with per-token Permissions | Machine tokens | — |
| Cognito for everything | As chosen | Cognito app clients per agent | Cognito app clients per machine | No per-token Permissions chosen by the Member; tokens last an hour, so every agent needs a refresh loop |
| Homer runs its own password sign-in | Homer stores password hashes and sends reset emails | As chosen | As chosen | Storing passwords and handling resets is risky to build; Cognito does it |
| Tokens in the browser (no server session) | Tokens in JavaScript memory | As chosen | As chosen | Lost on every reload; exposed to any script injection |

## Consequences

- New tables in an `identity` schema ([ADR 017](017-postgresql-storage.md)):
  `members`, `member_history`, `sessions`, `access_tokens`,
  `agent_registrations`, `machine_tokens`.
- New pages: `/admin/members` (invite, set Permissions, disable, see sign-in
  methods, tokens and history) and `/account` (a Member's own tokens and Agent
  registrations).
- The sign-in and token checks are built first, in phase P0, because every
  route needs them.
- Runner controllers and the Fleet Collector switch from Access service tokens to
  machine tokens in phase P3. Their request bodies do not change; their paths are tidied (D30).
- Cognito needs: a user pool with self-sign-up off, Google as an identity
  provider, and one app client for `homer-api` whose secret is in Secrets
  Manager (phase P8).

## References

- `packages/catalog-worker/src/access.ts`, `packages/intake-worker/src/index.ts`
- [Catalog spec](../catalog-worker/spec.md), token rules
- [Directory contract](../credential-admin/directory-contract.md), workload and
  Agent bindings
- [Credential-admin spec](../credential-admin/spec.md), fresh authentication
- [Amazon Cognito: user pools](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools.html)
- [OAuth 2.0 for browser-based applications (IETF draft), backend for frontend](https://datatracker.ietf.org/doc/draft-ietf-oauth-browser-based-apps/)
