# ADR 020: versions, releases and deploys without Cloudflare

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decisions: D9, D14 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Would amend: [ADR 012](012-one-product-version.md) rule 4 and the
[versioning spec](../versioning/spec.md), "Worker version", "Deploy a Worker"
and "Deploy Receipt".
Depends on: O14.

## Context

The versioning spec gives every Worker a way to say which release it runs:

- Cloudflare's `version_metadata` binding (`CF_VERSION_METADATA`) supplies the
  version id and upload tag;
- `homer-catalog` serves `GET /v1/version` behind Access;
- the other Workers' Deploy Receipts take the version from Wrangler's output.

A Deploy Receipt records the Cloudflare version id and the Durable Object
migration tags.

The parts that do not depend on Cloudflare stay:

- one SemVer Product Version for the whole repository (ADR 012);
- `scripts/version.mjs`, `scripts/check-versions.mjs` and
  `scripts/build-info.mjs`;
- the Build Version `X.Y.Z+<sha>`;
- the CHANGELOG, the tag that only Danny makes, and `scripts/deploy-check.mjs`;
- the Release Gate.

## Decision

1. **The image carries the version.** GitHub Actions builds each service image
   once per tag. The image is labelled with the Build Version and the commit
   (`org.opencontainers.image.version`, `org.opencontainers.image.revision`).
   The same values are already compiled in by `scripts/build-info.mjs`
   (`BUILD_VERSION`, `PRODUCT_VERSION`). This replaces `CF_VERSION_METADATA`.
2. **`homer-api` serves `GET /api/v1/version`** to any signed-in caller.
   - Today's `/v1/version` body has four fields (`productVersion`,
     `buildVersion`, `workerVersionId`, `workerVersionTag`), built in
     `packages/shared-contracts/src/worker-version.ts`.
   - The first two stay. The two Worker fields become `releaseTag`, baked in
     at build, and `imageDigest`. A digest exists only after the image is
     built, so the deploy passes it to the container as configuration.
     Neither is ever read from the request.
   - It never carries an account id, a host name or a connection string.
3. **A Deploy Receipt records**:
   - the tag and commit;
   - each service's image digest;
   - the database migration applied (the highest migration number);
   - the time;
   - the `/api/v1/version` answer;
   - who deployed.

   This replaces the Cloudflare version id and the Durable Object migration
   tags. One file per deploy, as today, named
   `docs/receipts/deploy-<environment>-<service>-vX.Y.Z.md`.
4. **Deploy order:**
   - check the tag (`scripts/deploy-check.mjs`);
   - apply database migrations;
   - replace `homer-intake`, then `homer-jobs`, then `homer-api`;
   - publish the React application to S3 and invalidate CloudFront;
   - read `/api/v1/version`.

   Migrations are expand-then-contract, so the previous images keep working
   while the new ones start ([ADR 018](018-three-services-by-caller.md)).
5. **GitHub Actions deploys** through OIDC into a deploy role
   ([ADR 016](016-aws-hosting.md)). A deploy to production runs only from a tag
   and only after approval in the GitHub `production` environment, whose
   required reviewers are Danny, Badri and Fry (D51). A dirty or
   unknown build is refused, as today.
6. **Production only for v1** (D9). The versioning spec's release candidate
   deploy to staging is skipped until staging exists after v1. A release
   candidate is still tagged, built and checked by `deploy-check.mjs`. Danny
   must accept this change to the Release Gate (O14).
7. **Rollback** redeploys the previous tag's images. A migration is not rolled
   back; because migrations are forward-only and expand-then-contract, the
   previous images run against the newer schema.

## Options considered

| Option | Why |
| --- | --- |
| **Image labels and a baked Build Version (chosen)** | One build per tag, identical locally and in AWS; the digest names exactly what ran |
| Read the version from the instance at run time (tags, SSM parameters) | Can drift from what the container actually runs |
| AWS CodePipeline and CodeDeploy | Badri chose GitHub Actions (D14) |

## Consequences

- `CF_VERSION_METADATA` and `workerVersion()` in
  `@zs-home/shared-contracts/workers` are replaced in phase P0.
- `docs/deployment/releases.md` is rewritten in phase P8, with the new receipt
  format.
- `CONTEXT.md`'s Deploy Receipt and Release Gate entries change if Danny
  accepts (see the proposed notes there).

## References

- [ADR 012](012-one-product-version.md), [versioning spec](../versioning/spec.md)
- `scripts/build-info.mjs`, `scripts/deploy-check.mjs`
- [OCI image annotations](https://github.com/opencontainers/image-spec/blob/main/annotations.md)
- [GitHub Actions: OpenID Connect in AWS](https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)
