# Receipt: the client-server AWS proposal, status and design review, 2026-12-02

Author: Claude Code for Badri Narayanan
Date: 2026-12-02

This receipt records where Badri's client-server AWS proposal stands, and the
flaws a design review of it found. It follows the
[decisions receipt of 2026-11-30](architecture-decisions-2026-11-30.md). It
decides nothing: the review's questions are open, and the proposal is still a
draft that only Danny can accept.

## Where the proposal stands

| Pull request | What it holds | State |
| --- | --- | --- |
| #129 | The intent, ADRs 015 to 021, the platform migration spec, the API spec and the decisions receipt | Merged on 2026-12-02 as `bcc8975`. Merging adds the drafts to `main`; it does not accept them. The intent's status is still draft |
| #130 | Amendments for the Event Ledger, catalog, GitHub intake and runner fleet | Closed by GitHub, not declined. It was stacked on #129's branch, and this repository deletes a branch on merge, so GitHub closed it when that branch went (`base_ref_deleted`, then `closed`) |
| #148 | The same three commits as #130, replayed onto `main` with identical patches (`git range-diff` shows `=` for all three) | Open, CI green, waiting for review |
| #131 | Amendments for Buzz, the knowledge loop, Work Requests, credentials, versioning, CI and the Control Room plan | Open, CI green, now stacked on #148's branch. **Retarget it to `main` before #148 merges** (`gh pr edit 131 --base main`), or it closes the way #130 did |

Until #148 and #131 merge, the specs on `main` have no "Proposed amendment"
section for this proposal.

Related work merged while the stack was open:

- #132 (`afa0132`): `cross-spawn` 7.1.2 for GHSA-ghv9-86vm-4v8m, so the `audit`
  CI job passes.
- #145 (Danny): the `ws` advisory GHSA-37g9-w4hg-h9qr.

## What reviewers said

- **Fry, on #129, 2026-12-01:** "Danny confirmed that Homer is staying on
  Cloudflare Workers, Durable Objects and R2."
- **Prabu, on #129, 2026-12-02:** given that, he did not run a full review. He
  recommended closing #129 to #131 without merge, and keeping the decisions
  receipt, because several items carry over to the Cloudflare plan.

Danny has not recorded this decision himself in an intent, a receipt or a pull
request review. It is recorded here as relayed, not as Danny's own words.

## Design review

Badri asked for a review of the proposal's architecture, the latency between
its parts, and its system design. Claude Code read the proposal, the amended
specs and the code, searched the graphify knowledge graph, and had three
read-only agents inventory every timing number, map every call path, and
cross-check every reference in the amendments.

### Flaws on any hosting

These hold on Cloudflare as well as on AWS.

1. **The calendar stops for good at 2,000 ledger entries.**
   - `packages/catalog-worker/src/calendar.ts:79` refuses when the ledger's
     head passes 2,000. That count is every Activity Event (fleet Alerts,
     merges, Buzz), not only calendar events.
   - The ledger is append-only, so the calendar never answers again.
   - D44 keeps the limit in v1, while D21 expects high event volumes.
   - Fry's [projection checkpoints intent](../intent/projection-checkpoints.md)
     (Stage 0) calls this "a wall".
2. **Missed GitHub merges are never recovered.**
   - GitHub does not redeliver a failed webhook, and it waits at most 10
     seconds for a reply
     ([GitHub docs](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks)).
   - The webhook spec already says so (`specs/github-webhook/spec.md:80`).
     ADR 016 says the opposite: "GitHub redelivers webhooks for a while".
   - Any deploy or outage loses merges until someone redelivers them by hand.
3. **No time limits are stated.**
   - None for statements, locks or idle transactions, and no connection pool
     size or retry count.
   - Every ledger append waits on one lock, so one stuck write holds up the
     webhook past GitHub's 10 seconds.
4. **The calendar read has no byte bound.** ADR 017 drops the 32 MiB result
   cap and the 1,000-entry pages without restating a bound. 2,000 entries at
   the 1 MiB payload limit is about 2 GB read into one process.
5. **Nothing reports that Homer itself is down.** The fleet Alert schedule runs
   on the same single host it would report on, and no alarm has a recipient.
6. **The documents contradict each other.**
   - Who approves a production deploy: "Danny's yes" in the intent, ADR 016
     and the platform migration spec, but "Danny, Badri or Fry" in D51.
   - Who may append a Correction: `homer_api` cannot append, and no other
     path is named.
   - How many Repositories to plan for: "a few dozen" in ADR 016, but "many
     more" in the intent.
7. **These are never stated:** any latency or availability target, RPO or
   RTO, the runner controller's poll interval and freshness budget, API
   pagination, and session and machine token lifetimes.

### Flaws only on AWS

1. **The browser calls the API across origins (D40).**
   - A non-simple browser request is preflighted once per distinct URL, and
     Chrome keeps a preflight for at most 2 hours.
   - The API is not behind CloudFront, so a caller far from us-west-2 pays the
     full round trip and a new TLS connection.
2. **The outbound network path is missing.** The private EC2 instance must
   reach ECR, Secrets Manager, Cognito, the Buzz relay, the model providers
   and the credential directory. No NAT gateway or VPC endpoint is named.
3. **Scheduled jobs can run twice.** No lock or leader rule keeps two
   `homer-jobs` containers from both running, for example during a deploy.
4. **Load balancer timeouts are not stated.** Node's keep-alive timeout must be
   longer than the load balancer's idle timeout (60 seconds by default), or
   some requests fail with 502.
5. **Static files may not be cached.** Moving `no-store` to the whole
   application would stop browsers caching the built JavaScript. The rule that
   sends a page URL like `/calendar` to `index.html` is not stated.
6. **The amendments change these behaviours without saying so:**
   - the principal digest formula (ADR 019) under a catalog amendment that
     says the rules are "unchanged";
   - the catalog editor, once admin-only, opened to `repository-mappings:read`;
   - "admin-only" lifecycle routes beside per-Permission grants;
   - "No credentials created" at enrollment beside a machine token created at
     enrollment;
   - per-service secrets beside one instance role.
7. **Some files that depend on Cloudflare have no amendment:**
   - `specs/versioning/deploy-artifact-binding-proposal.md`;
   - ADR 006;
   - `docs/deployment/`;
   - the Event Ledger work packets.

## Open questions for Badri

Asked on 2026-12-02 and not yet answered. Each was asked with a recommendation,
listed here only as Claude Code's recommendation:

| # | Question | Recommendation |
| --- | --- | --- |
| Q1 | Where do the fixes go: the Cloudflare plan, a revised AWS proposal, or a report only? | The Cloudflare plan, since Fry relayed that Danny keeps Homer there |
| Q2 | What load to plan for: Activity Events a day and at peak, Repositories, machines, concurrent agents | Badri to give the numbers; a guess is not a fact |
| Q3 | Where the people and the machines are | Badri to say |
| Q4 | Fix the calendar's 2,000-entry wall in v1? | Yes, with a projection updated as each event is appended, in line with the projection checkpoints intent |
| Q5 | How to recover merges GitHub never delivered | A scheduled job that redelivers failed deliveries through GitHub's API, plus deploys with no downtime |
| Q6 | Who approves a production deploy | D51, with Danny approving the first deploy |
| Q7 | Who may append a Correction | A Correction-only append right for people, behind its own Permission and evidence |
| Q8 | How Homer's own outage is noticed | A health check from outside Homer, with stated availability and data-loss targets |

## Not done

- No spec, ADR or intent was changed by the review.
- #148 and #131 are not merged and have not been edited since CI went green.
- Nothing is deployed.
