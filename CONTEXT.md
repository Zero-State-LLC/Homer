# Homer glossary

Homer is the Zero State engineering headquarters: it observes work in GitHub, Linear, the Control Room and software-factory, records it in one Event Ledger, and projects it into calendars and timelines. This file is the ubiquitous language only. Code, specs, tests, issues and PRs use these terms exactly.

## Sources and authority

**Source System**:
A system Homer reads from: `github`, `linear`, `control-room`, `software-factory`, and, from Activity Event contract version 2, `buzz`. `homer` is Homer's own operations, such as curator runs and profile switches. Homer never becomes the authority for a fact another Source System owns.
_Avoid_: integration, provider

**Authority**:
The one Source System whose value wins for a fact. Linear is the Authority for Task ownership, priority and status. GitHub is the Authority for Repository Events. The Control Room is the Authority for Work Sessions and Handoffs. software-factory is the Authority for Work Packet stage and Verdicts. Homer is the Authority only for Observations, Projections, and its own operations.
_Avoid_: owner (for systems), source of truth

**Collector**:
An adapter that reads one Source System and appends Activity Events to the Event Ledger. Collectors map, they never invent.
_Avoid_: sync job, scraper, ingester

**Observation**:
A fact Homer saw for itself: what a Collector read from a Source System and when, or what a Fleet Report says a Machine's state was at its read. Homer is the Authority for its Observations, never for the fact a Source System owns. An Observation says what was seen and when, and nothing about why.
_Avoid_: reading, sample (for the record)

**Source Freshness**:
The time of the last successful collection from one Source System. A Source is Stale when that time is older than its freshness budget. Stale data is shown as stale, never silently.
_Avoid_: last updated (unqualified)

## The ledger

**Activity Event**:
An immutable record that something happened in a Source System, with Provenance. It has a Kind, an occurred-at instant in UTC, an Actor reference and a Project reference when known.
_Avoid_: log entry, activity, record (unqualified)

**Event Key**:
The stable identifier of an Activity Event, derived only from its Source System, source object id and Kind (plus the source's own revision id when the source has one). The same happening collected twice yields the same Event Key.
_Avoid_: id (unqualified), hash

**Event Ledger**:
The append-only, hash-chained sequence of Activity Events and Corrections. Nothing in it is edited or deleted.
_Avoid_: database, event store, log

**Provenance**:
Where an Activity Event came from: Source System, source object id, source URL, collector name and version, and collected-at instant. An Activity Event without Provenance is refused.
_Avoid_: metadata, origin

**Duplicate**:
An append whose Event Key is already in the Event Ledger with identical content. It is acknowledged and not stored twice.
_Avoid_: retry, replay

**Conflict**:
An append whose Event Key is already in the Event Ledger with different content. It is refused; the fix is a Correction.

**Correction**:
An appended entry that supersedes or retracts one earlier Activity Event, with a reason and its own Provenance. Projections apply Corrections; the original stays in the Event Ledger.
_Avoid_: edit, update, delete

## People and agents

**Actor**:
The principal that performed an action: a Human, an Agent, a System (a bot or automation without agency, such as Dependabot or a CI runner) or Unknown.
_Avoid_: user, author (unqualified)

**Human**:
A person on the team. Humans are accountable in Linear.

**Agent**:
An AI principal (for example Hermes, Grok Bot, Claude Code, Codex). An Agent always has an Accountable Human. An Agent is never recorded as a Human, or the reverse.
_Avoid_: bot (for AI agents), assistant

**Accountable Human**:
The Human answerable for an Agent's actions on a Task.

**Identity Binding**:
An evidence-backed mapping from a source account (a GitHub login, a Linear user id, a Control Room session principal) to one Actor. Bindings live in reviewed config, never inferred from a display name.
_Avoid_: alias, username mapping

**Attribution**:
The link from an Activity Event to an Actor, with its evidence. When no Identity Binding covers the source account, the Activity Event is Unattributed: it shows the raw source account and is never guessed.
_Avoid_: credit, blame

## Work

**Project**:
A Zero State project as named in Linear, mapped to zero or more Repositories in reviewed config.
_Avoid_: product (unless meaning the shipped product), workspace

**Repository**:
A GitHub repository under `Zero-State-LLC`.

**Task**:
A Linear issue. Linear is its Authority.
_Avoid_: ticket, card, todo

**Work Session**:
Declared, time-boxed activity by one contributor on one Project in the Control Room: scope, branch, acting Agent, blocker. It is a declaration, not proof of work.
_Avoid_: lock, claim (unless the Claim operation)

**Handoff**:
An evidence-linked transfer of a Work Session's next step from one Actor to another.
_Avoid_: baton (outside agent-context), note

**Blocker**:
A named condition stopping a Task, Milestone or Release Gate, raised and cleared by Activity Events.

**Milestone**:
A target in a Project with a Planned Date when the source has one. A Milestone without a source date has an Unknown Date and is never given an invented one.
_Avoid_: deadline (unless the source calls it one), phase

**Planned Date / Actual Date**:
The source's target date, and the instant of the Activity Event that verifiably completed the Milestone. An Actual Date needs evidence; a status flip alone is not completion.

**Release Gate**:
A condition a Release must pass in an environment: CI green on the tagged commit, passing software-factory Verdicts for the code in it, Danny's merge and tag, and a Deploy Receipt for each Worker deployed there.
_Proposed, not accepted ([client-server intent](docs/intent/client-server-aws.md))_: "for each Worker" becomes "for each Service".

**Release**:
A tagged product version: `vX.Y.Z`, or a release candidate `vX.Y.Z-rc.N`. Danny tags the merge commit of its release pull request; Agents never push a tag.
_Avoid_: build, drop, ship (as a noun)

**Build Version**:
The product version plus the commit the code was built from, as in `0.1.0+a1b2c3d`. `.dirty` marks a build with a changed working tree, and `+unknown` one without git; neither may be deployed. Every Collector writes it as Provenance's `collectorVersion`.

**Deploy Receipt**:
The file in `docs/receipts/` recording one deploy of one Worker to one environment: tag and commit, Cloudflare version id, migration tags, time, the version the Worker reports, and who deployed.
_Proposed, not accepted ([client-server intent](docs/intent/client-server-aws.md))_: one deploy of one Service; the image digest and the database migration replace the Cloudflare version id and migration tags.

**Service** _(proposed, not accepted; [client-server intent](docs/intent/client-server-aws.md))_:
One deployable Homer process, named by who calls it: `homer-api` for people and agents, `homer-intake` for GitHub and machines, `homer-jobs` for scheduled work.
_Avoid_: Worker (Cloudflare's term), worker (for the runner)

## software-factory

**Work Request**:
Homer's versioned request to software-factory to start a Work Packet at intake. Homer never advances a packet past intake.
_Avoid_: job, task (for factory work)

**Emitter**:
The part of Homer that builds one Work Request from a Source System object: a Linear Task, a GitHub issue, or a manual request. An Emitter maps, it never invents, and it never advances a Work Packet.
_Avoid_: generator, dispatcher, sender

**Work Packet**:
software-factory's unit of work (`factory/packet/work_packet.schema.json`). Homer reads it; software-factory owns it.

**Verdict**:
software-factory's independent judge result for one PR head SHA. Only software-factory produces one.

**Factory Event**:
A versioned Activity Event that software-factory emits about a Work Packet stage change or Verdict.

## Knowledge loop

**Knowledge Flag**:
A report that knowledge agents rely on is missing or wrong, raised where people already work: a Buzz message tagged `knowledge-flag`, or a Homer issue or ZER Task labelled `knowledge-flag`. Homer keeps its metadata and link, never its text, as a `knowledge.flagged` Activity Event. It is resolved only when a Curator Run cites its Event Key and that run's pull request merges.
_Avoid_: ticket, bug report (for knowledge)

**Curator**:
The Agent that fixes Homer's knowledge files (`CONTEXT.md`, `AGENTS.md`, `docs/agents/`, `docs/map.md`) from open Knowledge Flags, by opening a pull request for human review. It holds no GitHub token or Buzz key, never pushes, and never merges.
_Avoid_: knowledge bot

**Curator Run**:
One curator session on a local runner: gather the inputs, run the Harness in an isolated container, check its changes, and open at most one pull request. Recorded as `curator.run_completed`, which cites flags by Event Key: those it addressed, and those it reported as needing a human.
_Avoid_: job, sync

**Curator Profile**:
Reviewed configuration for Curator Runs: Harness, Model Provider, model, host, schedule and permission policy, with a monotonic revision. A switch is compare-and-swap, only to a qualified option, and takes effect at the next run.
_Avoid_: settings (unqualified)

**Harness**:
The coding-agent program a Curator Run drives over the Agent Client Protocol (ACP): Claude Code, Codex or Hermes, and later Grok Build and OpenClaw.
_Avoid_: model, provider

**Model Provider**:
Where a Harness's model runs: Anthropic, OpenAI, Cloudflare Workers AI, a local OpenAI-compatible endpoint, or xAI. Chosen separately from the Harness. A Model Provider is not a Source System; Homer does not observe it.
_Proposed, not accepted ([client-server intent](docs/intent/client-server-aws.md))_: Cloudflare Workers AI stays a Model Provider, and OpenRouter is added (D33).
_Avoid_: Source System, backend

**Host Adapter**:
The machine-specific part of the curator runner. The core is the same on every host, so a new machine needs only a new adapter. The first runs Docker on Linux, including inside WSL2 on Windows.
_Avoid_: driver, plugin

**Qualification**:
A dry run that proves a Curator Profile works on one host, against fixture flags with pushing disabled. Only qualified options can be switched to; changing the host clears it.
_Avoid_: certification, smoke test

**Candidate**:
A Curator Profile considered for one Work Request before any decision. A Candidate is not a claim that the host is free, qualified or safe.
_Avoid_: option, runner

**Assignment**:
Homer's record of which Curator Profile, Harness, Model Provider, model and host will do one Work Request, or an explicit Abstention. An Assignment is Homer's own record: not a Work Session, not a Work Packet stage, and not a switch of the active Curator Profile.
_Avoid_: dispatch, job, ticket

**Abstention**:
The router's answer when no Candidate is eligible: the work is assigned to nobody and the reason is recorded. Abstention is a valid result, never a silent fallback to a default host.
_Avoid_: failure, fallback

**Reason code**:
The single stable value explaining why a Candidate was excluded or why the router abstained. One Candidate carries one Reason code, drawn from a reviewed registry, never free text.
_Avoid_: error message, note

## Context

**Context Pin**:
The exact `Zero-State-LLC/agent-context` commit Homer consumes, with the sha256 of each consumed file. Changing it is a reviewed PR.
_Avoid_: vendored copy, fork

## Views

**Projection**:
A read view rebuilt deterministically from the Event Ledger. Projections own no facts.
_Avoid_: report, dashboard (for the data)

**Activity Calendar**:
The Projection that answers who did what, when, on which Project, with what evidence, bucketed by day, week or month in a Display Time Zone.

**Display Time Zone**:
The IANA zone a viewer reads the Activity Calendar in. Storage is UTC; bucketing happens at read time.

**Project Timeline**:
The Projection that shows each Project's Milestones, Planned versus Actual Dates, dependencies, owners, Blockers, Release Gates and Source Freshness over time.

## Fleet

**Machine**:
A computer the team can reach over SSH, named by its id in the runner fleet configuration. Homer knows its name, kind, state (up, down, stale or unknown) and firing alerts, never its address, SSH user, port or key. A runner Machine runs one Runner; a monitored Machine runs none and is only watched.

**Runner**:
The one GitHub Actions self-hosted runner on a runner Machine, scoped to one Repository, with the runner id GitHub gives it at registration. Homer records its desired mode (enabled or maintenance) and what its host reports. GitHub is the Authority for its registration and its jobs.
_Avoid_: agent, worker (for the runner)

**Job Attempt**:
One attempt of one GitHub Actions workflow job, as GitHub reports it in a `workflow_job` delivery, named by its job id and run attempt. The run attempt is Unknown until a read of the run confirms it. Runner timing Projections are built from Job Attempts.
_Avoid_: build, run (for one attempt)

**Fleet Collector**:
The Collector on sparkDash's host that reads sparkDash and the Reachability Checks, and posts a Fleet Report to `homer-intake` every poll. It can change no machine.

**Reachability Check**:
The Fleet Collector's timed read of one Machine's SSH identification line: a TCP connection to its SSH port, at most one line read, up only when that line starts with `SSH-2.0-`. Nothing is sent: no key, no login, no command. It proves the port answers, never that a login or a service works.

**Fleet Report**:
The Fleet Collector's report for one poll (`home.fleet-report/v1`): every configured Machine, sparkDash's state, the Collector's own diagnostics, and the oldest machine alert events waiting to be delivered.

## Alerts

**Alert**:
A change-only message from Homer to the Buzz `homer` channel, built from a fixed template and ids, never from source text. At most 30 messages go out in any rolling hour, the summary included: when Alerts are held, the last free slot says how many.
_Avoid_: notification, page

**Alert Key**:
The stable id of one Alert, such as `fleet:delphi:thermal`. Homer posts again under a key only when its message changes; a one-shot key, such as one occurrence of a held diagnostic, is posted once and never cleared.

## Access

**Scope**:
What an MCP or API caller may do: `read`, `claim` (Work Session and Handoff writes for oneself) or `admin`. Read never implies claim; claim never implies admin.
_Proposed, not accepted ([client-server intent](docs/intent/client-server-aws.md))_: a Scope is the set of Permissions a caller holds; `read`, `claim` and `admin` become named bundles of Permissions.
_Avoid_: role, permission level

**Permission** _(proposed, not accepted; [client-server intent](docs/intent/client-server-aws.md))_:
One action on one resource, named `<resource>:<action>`, such as `calendar:read` or `repository-mappings:write`. Every API operation and MCP tool needs exactly one. Holding every Permission is admin.
_Avoid_: role (a role is a named bundle of Permissions)

**Member** _(proposed, not accepted; [client-server intent](docs/intent/client-server-aws.md))_:
A person with a Homer account, invited by an admin and identified for sign-in by one email. A Member is a Human, with a permanent UUID; their principal is derived from that UUID, never the email.
_Avoid_: user (in specs), account

**Access Token** _(proposed, not accepted; [client-server intent](docs/intent/client-server-aws.md))_:
A secret a caller other than the browser sends to Homer. A personal Access Token is created by a Member, marked Human or Agent, and holds a subset of the Member's Permissions; a machine Access Token is created by an admin for one machine. Homer stores only its hash.
_Avoid_: API key, service token

**Credential**:
A metadata reference to an integration credential with an explicit owner Actor,
ownership class, Project and environment. Homer inventory never returns its value,
backend locator or local path. Local-only Credentials keep their values local.

**Credential Directory**:
A trusted, versioned read service supplying reviewed Identity Bindings, exact
metadata-read grants and Credential metadata. It is separate from the writable
Repository catalog; catalog administration grants no directory access.
