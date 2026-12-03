# ADR 016: Homer is hosted on AWS

Status: proposed by Badri on 2026-11-30, under the draft
[client-server intent](../../docs/intent/client-server-aws.md). Not accepted.
Decisions: D5, D6, D8, D9, D13, D14, D15 in
[the decisions receipt](../../docs/receipts/architecture-decisions-2026-11-30.md).
Would supersede: Danny's hosting resolution of 2026-11-20 in
[`home-foundation.md`](../../docs/intent/home-foundation.md) and the hosting
line of 2026-11-23 in [`docs/map.md`](../../docs/map.md).
Depends on: O14. Decided: D35 to D37, D40, D41, D50, D51.

Scope of this ADR (D50): Badri decided the cloud, region, compute model, database,
IaC, secrets, logs, deploy tool and DNS provider. The rest of the detail below
(subnets, the load balancer, SSM, the operating system image, ECR, CloudFront's
certificate region, the patching approach) is a proposal for the deployment
specs, which Badri decides after v1 is built.

## Context

Homer runs on Cloudflare today: Workers for compute, SQLite Durable Objects for
data, Access for sign-in, Workflows and R2 for recovery drills, and
`version_metadata` for versions. None of it is deployed yet [verified:
`SECURITY.md`]. Badri wants Homer to leave Cloudflare completely (D5), to run on
EC2 (D6), and to be described as code in CDK (D8).

Homer is small: 3 to 5 people, a few dozen machines and Repositories, and bursts
of Activity Events from coding agents (D21). Runners stay on local machines.

## Decision

1. **Region and environments.** AWS, us-west-2. v1 has one environment,
   production, in its own AWS account (D9). Staging comes after v1, in a
   separate account, from the same CDK code.
2. **Compute.** One EC2 instance (D6), in a private subnet, running three
   containers: `homer-api`, `homer-intake` and `homer-jobs`
   ([ADR 018](018-three-services-by-caller.md)). The images are built once by
   GitHub Actions and pulled from Amazon ECR. The containers are the same images
   that Docker Compose runs locally. People reach the instance through SSM
   Session Manager; no SSH port is open. Instance and database sizes are chosen
   in the deployment specs (D37).
3. **Ingress.** An Application Load Balancer with an ACM certificate in a public
   subnet. It routes by host name:
   - the API host name, for example `api.homer.<domain>`: sent to `homer-api`
     (D40);
   - the intake host name: sent to `homer-intake`. The GitHub webhook keeps its
     own host name, as ADR 013 asked.

   `homer-jobs` takes no inbound traffic. A security group admits the load
   balancer only.
4. **The React application.** Built by Vite, stored in a private S3 bucket and
   served by CloudFront with origin access control, on the application host
   name, for example `homer.<domain>`. It calls the API host name through strict
   CORS ([ADR 015](015-client-server-react-rest.md), D40).
   DNS is Amazon Route 53 (D36); the domain and records are set up in the
   deployment phases. CloudFront's certificate is issued in us-east-1, as
   CloudFront requires.
5. **Database.** Amazon RDS for PostgreSQL, single-AZ for v1, in private
   subnets, reachable only from the instance's security group, encrypted at
   rest, TLS required ([ADR 017](017-postgresql-storage.md)). Automated
   backups are off until v1 is live (D35).
6. **UI sign-in.** An Amazon Cognito user pool checks email and password, and
   Google sign-in, for `homer-api` ([ADR 019](019-identity-and-access-on-aws.md)).
   Self-sign-up is off. Homer itself issues and checks access and machine
   tokens; Cognito is not involved in those.
7. **Secrets.** AWS Secrets Manager holds every secret: the database
   credentials of each service role, `GITHUB_WEBHOOK_SECRET`, Homer's Buzz key,
   the Cognito app client secret and the Google client secret. The instance role may read only its own secrets. No
   secret is in an image, an environment file in the repository, or a log.
8. **Monitoring and logs.** CloudWatch Logs for every container (the `awslogs`
   driver), CloudWatch metrics and alarms for the instance, the load balancer
   and RDS (D15). The accepted logging rules hold: bodies, tokens and secrets
   are never logged.
9. **Infrastructure as code.** AWS CDK in TypeScript, in a new `infra/`
   directory (D8). It holds no account id, host name or credential; a deployer
   supplies them at synthesis.
10. **Deploys.** GitHub Actions assumes a deploy role in AWS through OpenID
   Connect, with no long-lived AWS keys in GitHub (D14). The release steps are in
   [ADR 020](020-versions-and-deploys-on-aws.md). A production deploy still
   needs Danny's yes.

## Options considered

| Option | Fit | Cost to run | Why not |
| --- | --- | --- | --- |
| **One EC2 instance, containers (chosen)** | Long-running services and schedules; the same images as local | Lowest | Not highly available; Badri accepts this for v1 |
| ECS on Fargate | Long-running containers, no instance to patch | Higher per hour | Badri chose EC2 |
| Lambda and API Gateway | Pay per request | Lowest at idle | Cold starts; serializing ledger appends needs connection pooling (RDS Proxy); schedules need EventBridge |
| Stay on Cloudflare | Already built | Low | Badri's D5 |

## Consequences

- **Single point of failure.** One instance and a single-AZ database have no
  failover. If the instance stops, Homer's pages, intake and schedules stop
  until it is replaced. Machines retry; GitHub redelivers webhooks for a while.
  Accepted for v1; revisit before staging (after v1).
- The instance must be patched. Use an Amazon Linux 2023 image and SSM Patch
  Manager.
- New runbooks replace `docs/deployment/cloudflare-catalog.md`, `intake.md` and
  `event-ledger-recovery.md` in phase P8.
- Danny's hosting decisions of 2026-11-20 and 2026-11-23 are reversed only if
  he accepts the intent (O14).

## References

- [Client-server intent](../../docs/intent/client-server-aws.md)
- [Platform migration spec](../platform-migration/spec.md), phase P8
- [ADR 013](013-catalog-worker-boundary.md), for the separate intake host name
