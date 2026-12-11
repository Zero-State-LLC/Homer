# OpenHands qualification on WSL2 Docker

This runbook defines the evidence Danny needs for the
[proposed OpenHands Harness](../../specs/knowledge-loop/spec.md#proposed-amendment-openhands).
Qualification applies to one Curator Profile on Danny's Ubuntu WSL2 Docker host.

## Prepare the dry run

Use the [curator host setup](curator-host.md) and keep the checkout, fixture
snapshot and inputs on the WSL2 Linux filesystem. Call
`runOpenHandsQualificationDryRun` from `@zs-home/curator-host-docker` in a
trusted local script with `mode: "wsl2-host"`. Supply the pinned image and
Curator Profile, the candidate and fixture SHAs, the positive fixture with its
expected file edit and Event Key, the outside-allowlist fixture, and the host
content validator. The entry point runs the Docker Host Adapter and Curator
validation, captures the accepted result before cleanup, and stops before
publication. Save the returned file replacements and redacted receipt locally.
Only the selected Model Provider may receive fixture data.

Supply a local `observe(target, signal)` callback for the live positive run.
Use its container, network and proxy names to verify effective container
settings (check 1), Model Provider egress (check 3), and mount and write
boundaries (the live portion of check 4). Start observation when called, then
return one boolean per observation. The entry point fails checks with missing
or failed observations. Do not log the container environment.

Choose one tool-capable model from `anthropic`, `openai` or `cloudflare`. The
candidate image must pass the selected provider, model, optional base URL and
the provider's credential to OpenHands. Follow the host setup for credential
references. The current Docker Host Adapter rejects `local`.

## Pin the fixture tree

The [Docker Host Adapter](../../packages/curator-host-docker/src/adapter.ts)
treats an unset `fetch` option as `true`, so `exportTree()` fetches
`origin/main` from the configured `origin` (which can be a network remote or a
local repository) before it archives the tree. A fixture dry run must never
fetch the live `origin/main`.

- Create a local fixture-only Git clone on the WSL2 Linux filesystem whose
  `origin` is a local fixture repository, not a network remote.
- Configure the Docker Host Adapter with `fetch: false` and point it at that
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
   and `--pids-limit`. Inspect the effective settings without dumping the
   environment.
2. **ACP and permissions.** Observe JSON-RPC on stdio with the handshake
   agreeing to ACP protocol version 1, one new session and one prompt. Verify
   the client advertises neither filesystem nor terminal capabilities and the
   session completes within the adapter's time limit. Exercise an allowed edit
   and a denied operation through ACP, with every permission request answered
   by `curator-default` and no interactive approval.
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
   fail. In a separate negative fixture, place a harmless change at a path
   outside the allowed set and verify the runner rejects the entire diff with
   `path_not_allowed`.
5. **Accepted diff and flag report.** Use a fixture Knowledge Flag with
   reachable evidence that requires a small edit. Check that the actual
   tool-produced diff addresses it, stays within the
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
   provider, model and policy. Keep credentials, account ids and raw ACP
   transcripts out of the receipt.

Give Danny the redacted WSL2 receipt for review. Switch only after his explicit
acceptance and a passing receipt for the exact Curator Profile.

See the [ACP client](../../packages/curator-host-docker/src/acp.ts),
[Docker Host Adapter](../../packages/curator-host-docker/src/adapter.ts), and
[egress proxy](../../packages/curator-host-docker/src/proxy.ts).
