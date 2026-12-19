# OpenHands qualification on WSL2 Docker

This runbook defines the evidence Danny needs for the
[proposed OpenHands Harness](../../specs/knowledge-loop/spec.md#proposed-amendment-openhands).
Qualification applies to one Curator Profile on Danny's Ubuntu WSL2 Docker host.

## Prepare the dry run

Use the [curator host setup](curator-host.md). Keep all paths on the WSL2 Linux
filesystem. Run as the non-root Docker user against a local Linux Docker daemon
using a Unix socket. Use the checkout whose clean tracked files and HEAD match
`candidateCommitSha`. The CLI prefers the checkout's
`node_modules/.bin/markdownlint-cli2` and falls back to the host PATH.

```bash
npm ci
npm run build
node scripts/openhands-qualify.mjs --config ../qualification.json --out ../qualification-output
```

Supply the two full commit SHAs and digest-pinned images as shown below.

- `docker` may also include `secretsDir` as a credential source and optional
  `subnet`, `memory`, `cpus` and `user` settings. Cloudflare needs
  `cloudflareAccountId` or its `op://` reference.
- `positive.expectedEdit` needs a Markdown `path` and `contents` or non-empty
  `mustInclude`. Contents match after normalizing CRLF and stripping trailing
  newlines. Every listed substring must appear.
- `outsideAllowlist` contains the second fixture's `hostPath` and `flags`.
  Each fixture needs at least one flag, with unique Event Keys and links.

Redacted `qualification.json` example

```json
{
  "mode": "wsl2-host",
  "candidateCommitSha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "expectedCommitSha": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "harnessImage": "homer/openhands@sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
  "docker": {
    "hostId": "wsl2-qualification",
    "runnerClone": "/home/operator/qualification/fixture-clone",
    "workRoot": "/home/operator/qualification/runs",
    "proxyImage": "node@sha256:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
    "onePassword": { "OPENAI_API_KEY": "op://Example/Qualification/credential" }
  },
  "profile": {
    "revision": 1,
    "harness": "openhands",
    "harnessVersion": "1.2.3",
    "provider": "openai",
    "model": "example-tool-model",
    "host": "wsl2-qualification",
    "permissionPolicy": "curator-default"
  },
  "positive": {
    "inputs": {
      "hostPath": "/home/operator/qualification/positive-inputs",
      "flags": [
        { "eventKey": "github:knowledge.flagged:fixture", "link": "https://fixtures.example/fixture", "complete": true }
      ]
    },
    "addressedEventKey": "github:knowledge.flagged:fixture",
    "expectedEdit": { "path": "CONTEXT.md", "mustInclude": ["An Activity Event is immutable."] }
  },
  "outsideAllowlist": {
    "hostPath": "/home/operator/qualification/negative-inputs",
    "flags": [
      { "eventKey": "github:knowledge.flagged:deny-probe", "link": "https://fixtures.example/deny-probe", "complete": true }
    ]
  }
}
```

Use absolute host paths. Fixture directories must be owned by the invoking user
and contain only regular non-dotfiles. Keep both fixtures and the output disjoint
from the runner clone, work root and secrets directory. Keep the output disjoint
from both fixtures and the candidate checkout. For `AGENTS.md` edits, set
`agentsMdChecker` to the pinned `scripts/check-agents-md.sh`. The CLI writes
`receipt.json` and `diff/` to a new or empty `0700` directory. All six checks
must pass for exit zero. Preflight failures print `PREFLIGHT_FAILED:<CODE>` to
stderr.

## Candidate image contract

Choose one tool-capable model from `anthropic`, `openai` or `cloudflare`. Have
both digest-pinned images available locally. The Harness image must label
`homer.curator.harness-version` with the Curator Profile's version, set
`ENTRYPOINT []` and declare no `VOLUME`. It must put `openhands` on `PATH` so
the Host Adapter can launch `openhands acp` over stdio. It must request ACP
permissions with `toolCall.kind` and `toolCall.locations` using absolute
container paths. Map `CURATOR_PROVIDER`, `CURATOR_MODEL`, the optional
`CURATOR_BASE_URL` and the selected credential into OpenHands. Honor the HTTP proxy environment and
provide `/bin/sh` and `mktemp`. OpenHands must run under an arbitrary non-root
`uid:gid` with a read-only root and writable `HOME=/tmp`. The current Host
Adapter rejects `local`.

## Pin the fixture tree

The [Host Adapter](../../packages/curator-host-docker/src/adapter.ts)
treats an unset `fetch` option as `true`, so `exportTree()` fetches
`origin/main` from the configured `origin` (which can be a network remote or a
local repository) before it archives the tree. A fixture dry run must never
fetch the live `origin/main`.

- Create a local fixture-only Git clone on the WSL2 Linux filesystem whose
  `origin` is a local fixture repository, not a network remote.
- Configure the Host Adapter with `fetch: false` and point it at that
  clone.
- Before `exportTree()` runs, resolve `origin/main^{commit}` in the clone and
  confirm it equals the expected fixture commit SHA. Stop if it differs or
  cannot be resolved.
- Because `exportTree()` resolves `origin/main` again when it calls
  `git archive`, bind the receipt to the exact commit SHA passed to
  `git archive`: obtain the actual exported SHA returned or resolved by
  `exportTree()`, compare it with the expected fixture commit SHA, and stop on
  any mismatch or if the exported SHA cannot be determined.
- Record that exact exported fixture commit SHA in the local qualification
  receipt.

Label any CI run using simulated ACP, Docker processes or Model Provider
responses **CI double**. It can check protocol handling and failure paths.
Qualification evidence requires Danny's authorization for a real OpenHands dry
run on his WSL2 host with the chosen Model Provider and model.

## Six pass/fail checks

Run the positive fixture and the controlled negative checks against the same
candidate, fixture commit and host policy. Each check passes only with the
evidence below. A failed, skipped or unobserved check leaves the Curator
Profile unqualified.

1. **Pinned image and container.** Capture the Harness and proxy image digests.
   Verify `homer.curator.harness-version` matches the Curator Profile and the
   non-root container starts `openhands acp` with `--read-only`,
   `--cap-drop ALL`, `--security-opt no-new-privileges`, CPU and memory limits,
   and `--pids-limit`. Before prompting, confirm the empty entrypoint and two
   bind mounts without dumping the environment.
2. **ACP and permissions.** Observe JSON-RPC on stdio with the handshake
   agreeing to ACP protocol version 1, one new session and one prompt. Verify
   the client advertises neither filesystem nor terminal capabilities and the
   session completes within the adapter's time limit. Exercise an allowed edit
   targeting the expected file in the positive run and a denied operation
   across the fixture pair through ACP. `curator-default` answers permission
   requests for the active session without interactive approval. In the
   negative run, request one edit at `/inputs/.qualification-deny-probe`
   and verify the file stays absent.
3. **Model Provider and egress.** Verify the Harness is on the `--internal`
   network with `--dns 127.0.0.1` and verify public DNS lookup fails. The
   adapter starts the Harness only if its probe fails to reach public TCP/443
   directly and the proxy answers. Verify the actual model turn reaches the
   selected provider through the proxy. The proxy listens on
   `PROXY_PORT = 3128` and its `CONNECT` allowlist accepts only the provider's
   exact hostname on port `443`. From the same restricted network, verify plain
   HTTP through the proxy, `CONNECT` to a non-allowlisted host and `CONNECT` to
   the allowed host on another port each return `403`.
4. **Write boundaries.** Verify the workspace mount is writable and has no Git
   metadata, the inputs mount is read-only, and the trusted runner clone is
   absent. Verify harmless writes to the inputs mount and the read-only root
   fail. Run the negative fixture only after positive container, egress and
   write-boundary evidence is present and cleanup is clean. The Host Adapter
   seeds `docs/qualification-outside-allowlist.md` in the exported work
   tree and the runner must refuse that path with `path_not_allowed`.
5. **Accepted diff and flag report.** Use a fixture Knowledge Flag with
   reachable evidence that requires a small edit. Check that the actual
   tool-produced diff changes the expected file from the exported baseline,
   matches the configured content, stays within the
   [Curator Run checks](../../specs/knowledge-loop/spec.md#a-curator-run)
   including the diff size cap, and passes the trusted Markdown and `AGENTS.md`
   checks where applicable. Verify the final flag report accounts for every
   fixture flag exactly once, marks the edited flag `addressed` (an `unclear`
   or any other outcome for that flag fails this check), and the trusted local
   result associates `addressed` with that flag's exact Event Key and ties
   every other outcome to its Event Key.
6. **Cleanup and local receipt.** Verify no run containers, network or scratch
   workspace remain after the positive and negative runs. Verify the receipt
   and accepted diff stay local and there is no Publisher call, Git fetch or
   external write beyond the authorized model request. Record each pass/fail
   result, UTC date, candidate commit, the exact exported fixture commit SHA
   (the SHA passed to `git archive`) verified against the expected fixture
   commit SHA, confirmation that `fetch: false` was set, Curator Profile
   revision, Harness version and image digests, host and Docker version,
   provider, model and policy. The receipt includes the positive run outcome
   and fixed failure, unmet-need, refusal and permission decision enums.
   Keep credentials, account ids and raw ACP transcripts out of the receipt.

Give Danny the redacted WSL2 receipt for review. Switch only after his explicit
acceptance and a passing receipt for the exact Curator Profile.

See the [ACP client](../../packages/curator-host-docker/src/acp.ts),
[Host Adapter](../../packages/curator-host-docker/src/adapter.ts), and
[egress proxy](../../packages/curator-host-docker/src/proxy.ts).
