# Curator runner

The host-agnostic core of the knowledge-loop curator. It decides whether a Curator
Profile can run on a host, answers the agent's permission requests, checks the
agent's changes and writes the run receipt. Contract:
[knowledge-loop spec](../../specs/knowledge-loop/spec.md).

```ts
import { runCurator } from "@zs-home/curator-runner";

const receipt = await runCurator(
  { host: adapter, inputs: inputSource, validator, publisher },
  { runId: "nightly", date: "2026-11-23", profile },
);
```

## Adapters

Everything that depends on the machine sits behind `HostAdapter`. A new machine
needs a new adapter and nothing else:

| Method | Duty |
| --- | --- |
| `describe()` | OS, architecture, container runtime and egress limits, GPU, loopback model endpoints, installed harness versions and credential names (never values) |
| `exportTree()` | Homer's files at `main`, in a fresh folder with no Git metadata; returns the container paths of that folder and of the inputs |
| `runSession(spec)` | The harness over ACP, in a container that sees only the folder, the inputs and the provider; answers every permission request with `spec.decide`; returns the outcome and the agent's final reply, only after the agent has stopped |
| `listChanges()` | Every changed path with its status, file type, mode, line count, and whether it holds a credential the container was given |
| `readFile()` | The new contents of an accepted file |
| `cleanup()` | Removes the folder and the container |

Three more dependencies are trusted and never read the agent's folder:

- `InputSource` gathers open Knowledge Flags with their Event Keys, display links
  and evidence. It marks a flag incomplete when any of its evidence was unreachable.
- `ContentValidator` runs `markdownlint-cli2` and the pinned `check-agents-md.sh`
  on the accepted contents, with configuration from the runner's own clone.
- `Publisher` looks up the run branch and reports the published file changes,
  flag links, addressed Event Keys, profile revision and pull request state. It records
  the Event Keys in trusted metadata bound to the pull request and published head.
  It commits in its own clone with hooks disabled and creates a pull request only
  for a new branch.

## Providers

The model provider is part of the profile. Cloudflare Workers AI is reached
through its OpenAI-compatible endpoint, so any harness that takes an OpenAI-style
base URL can use it. The host keeps a Workers AI-only token as
`CLOUDFLARE_AI_TOKEN`; the account id is part of the base URL, not a secret.

| Provider | Egress | Credential |
| --- | --- | --- |
| `anthropic` | `api.anthropic.com` | `ANTHROPIC_API_KEY` |
| `openai` | `api.openai.com` | `OPENAI_API_KEY` |
| `cloudflare` | `api.cloudflare.com` | `CLOUDFLARE_AI_TOKEN` |
| `local` | none (loopback) | none |
| `xai` | `api.x.ai` | `XAI_API_KEY` |

## Curator Profiles

`@zs-home/curator-runner/profiles` holds the pure rules for the Curator Profile
catalog, which `homer-catalog` stores. Each profile is a `CuratorProfileEntry`:
a `CuratorProfile` with an `id`, a `schedule` and an optional `qualification`,
so `runCurator` takes the active profile unchanged.

| Function | Duty |
| --- | --- |
| `parseCuratorProfileSnapshot()` | Checks a stored snapshot's shape and invariants; throws on anything invalid |
| `replaceProfiles()` | Replaces every profile; keeps or clears each Qualification |
| `switchActiveProfile()` | Makes a qualified profile active |
| `recordQualification()` | Records a passing dry run for the profile's current revision and harness version |

- Every change is compare-and-swap on the catalog revision, which rises by one
  on every write and names the `curator.profile_switched` Event Key. A profile's
  revision is the catalog revision at which its qualifying fields last changed.
- A change to `harness`, `harnessVersion`, `provider`, `model`, `host` or
  `permissionPolicy` (`QUALIFYING_FIELDS`) gives the profile a new revision and
  clears its Qualification. A `schedule` change keeps both.
- Only a qualified profile can become active. The active profile cannot be
  removed or redefined, only rescheduled.
- There are at most 50 profiles in 64 KiB, and `id` is
  `^[a-z0-9][a-z0-9-]{0,39}$`. These, the length caps and the Qualification
  invariants are checked on every read.
- When a profile is saved, its harness must be in `HARNESS_PROVIDERS` and list
  the provider, `host` must have the fleet's machine id shape, `harnessVersion`
  and `model` must use letters, digits and a few separators, `permissionPolicy`
  must be `curator-default`, and `schedule` must be five cron fields in range, in
  `America/Los_Angeles`. A stored profile is not re-judged against these rules,
  so retiring a harness later never makes the history unreadable.
- `recordQualification()` refused with `revision_conflict` means another write
  moved the catalog on: the dry run re-reads it and retries. Refused with
  `stale_qualification`, the profile changed since the dry run, so the result is
  final and the dry run must run again.

## Rules the core enforces

- A profile runs only when `unmetNeeds()` is empty for that host.
- Permission requests are allowed once, never always: reads and searches inside
  the folder or inputs, and edits inside the folder. Everything else is refused.
- Changes must be Markdown files under `CONTEXT.md`, `AGENTS.md`, `docs/agents/`
  or `docs/map.md`, with plain ASCII names and no hidden files, no deletions, no
  mode changes, no credential the container was given, and at most 300 changed
  lines, and must pass both content validators. One refusal rejects the whole run.
- The agent's flag report is untrusted. `readFlagReport()` counts a flag as
  addressed only when the report says so once, the run changed something and the
  flag's evidence was complete. The pull request cites addressed flags by display
  link. The receipt records both addressed flags and those needing a human by
  Event Key.
- After an uncertain publish, the runner checks the run branch again. It reuses
  an open or merged pull request only when the published file changes, ordered
  flag links, addressed Event Key set and profile revision match the accepted
  request. Missing or unverifiable Event Key evidence and retries with different
  accepted output fail as `publish_failed`. The branch remains available for
  inspection.
- Adapter errors become failure codes. Their messages never reach the receipt.
