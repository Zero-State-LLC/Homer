# Curator Docker host adapter

Runs the knowledge-loop curator's harness in Docker on Linux, including inside WSL2
on Windows. It implements `HostAdapter` from
[curator-runner](../curator-runner/). Contract: the
[knowledge-loop spec](../../specs/knowledge-loop/spec.md), "Docker host adapter".
Host setup: [curator host runbook](../../docs/deployment/curator-host.md).

```ts
import { runCurator } from "@zs-home/curator-runner";
import { DockerHostAdapter } from "@zs-home/curator-host-docker";

const host = new DockerHostAdapter({
  hostId: "curator-1",
  runnerClone: "/home/curator/curator/clone",
  workRoot: "/home/curator/curator/runs",
  proxyImage: "node@sha256:<digest>",
  harnesses: { hermes: { image: "homer/hermes@sha256:<digest>", command: ["hermes", "acp"] } },
  // Read at run time with the 1Password CLI, through OP_SERVICE_ACCOUNT_TOKEN.
  onePassword: { CLOUDFLARE_AI_TOKEN: "op://Homer Curator/Cloudflare/<field>" },
  cloudflareAccountId: "op://Homer Curator/Cloudflare/<field>",
});
const receipt = await runCurator({ host, inputs, validator, publisher }, request);
```

## What a run does

1. `exportTree()` fetches `origin/main` in the runner's clone and extracts it twice
   with `git archive`: a folder the agent edits and a reference copy it never sees.
   Neither has Git metadata.
2. `runSession()` starts an internal Docker network, an allowlist proxy, and a probe
   that must fail to connect out directly. Then it runs the harness:
   - as the runner's user, with a read-only root file system, no capabilities, no
     privilege escalation, and memory, CPU and process limits;
   - with the folder at `/workspace` and the inputs read-only at `/inputs`;
   - with no DNS, and `HTTPS_PROXY` pointing at the proxy, which allows `CONNECT`
     only to the provider's hosts on port 443;
   - with the credential passed through the environment by name, never on the
     command line. Credentials and the Cloudflare account id come from 1Password
     (`onePassword` and `op://` references, read with the 1Password CLI), or from
     files in `secretsDir`.

   It speaks ACP over the container's standard streams, answers permission requests
   with the core's policy, and returns only after the container is gone. A harness
   that stops reading its input, or sends an oversized message or request id, ends
   the session.
3. `listChanges()` compares the two copies on the host, without Git, and reports
   symlinks, modes and line counts for the core's checks. It marks any change whose
   path or contents hold the run's credential, plain, split or base64-encoded, so
   the core refuses it without naming the path.
4. `readFile()` refuses a symlink anywhere on the path, anything that is not UTF-8
   text, and anything holding the run's credential.
5. `cleanup()` removes the containers, the network and the folders, and fails if
   any are left.

## Content validator

`HostContentValidator` implements the core's `ContentValidator`. Pass it to
`runCurator` as `validator`.

```ts
import { HostContentValidator } from "@zs-home/curator-host-docker";

const validator = new HostContentValidator({
  runnerClone: "/home/curator/curator/clone",
  workRoot: "/home/curator/curator/runs",
  markdownlintScript:
    "/home/curator/curator/tools/node_modules/markdownlint-cli2/markdownlint-cli2-bin.mjs",
  agentsMdCheck: "/home/curator/curator/tools/check-agents-md.sh",
});
```

For each run with accepted changes, it:

1. Refuses more than 50 files, and any path that is not a plain ASCII `.md` name
   inside the repository, before it reads or writes anything.
2. Reads `.markdownlint-cli2.yaml` and `agent-context.pin.json` with `git show` from
   `origin/main` in the runner's clone, never from the agent's folder.
3. Writes the accepted contents to a fresh folder under `workRoot`, and the trusted
   configuration beside it, with `noInlineConfig: true` added so a
   `markdownlint-disable` comment in the contents changes nothing, and `fix: false`.
4. Runs `markdownlint-cli2` with the runner's own Node, once per file, in that
   folder, so no configuration in it can apply. Exit 1 reports the file as a
   `markdownlint` failure. A run that does not print `Linting: 1 file` skipped the
   file, for example through the configuration's `ignores`, and throws.
5. When `AGENTS.md` changed, hashes `agentsMdCheck`, and runs those exact bytes with
   `bash` only if the hash matches the pin. Exit 1 reports an `agents_md` failure.
6. Removes the folder, whatever happened.

Each program has a time limit: 30 s for `git show` and the script, 60 s for each
lint, and never past 5 minutes for the whole call. At its limit a program is
killed with everything it started. More files, a pin mismatch, a missing script,
a failed `git show`, a program killed at its limit, a spent deadline, or any other
exit code throws, and the core records `validation_failed`. Install both tools as
the
[curator host runbook](../../docs/deployment/curator-host.md) says.
`markdownlint-cli2` comes from the lock file in [`host-tools/`](host-tools/), which
is not a workspace and not a dependency of this package.

## Harness images

Each image is pinned by digest, carries the label `homer.curator.harness-version`,
and runs its ACP command as any user with `HOME=/tmp`. It reads its settings from
the environment:

| Variable | Value |
| --- | --- |
| `CURATOR_PROVIDER` | `anthropic`, `openai`, `cloudflare` or `xai` |
| `CURATOR_MODEL` | The profile's model id |
| `CURATOR_BASE_URL` | The OpenAI-compatible endpoint, when the provider has one |
| The provider's credential | For example `CLOUDFLARE_AI_TOKEN` |

The `local` provider is not supported by this adapter yet.
