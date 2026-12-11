import { PROVIDERS, type CuratorProfile } from "@zs-home/curator-runner";
import { isIP } from "node:net";
import { relative, sep } from "node:path";
import {
  HARNESS_VERSION_LABEL,
  INPUTS_PATH,
  OPENHANDS_COMMAND,
  RUN_LABEL,
  WORKSPACE_PATH,
  type DockerSessionTarget,
} from "./adapter.js";
import type { OpenHandsHostEvidence } from "./openhands-dry-run.js";
import { nodeProcesses, type Processes } from "./processes.js";
import { PROXY_PORT, PROXY_UPSTREAM_MARKER } from "./proxy.js";

interface ObserverOptions {
  readonly runnerClone: string;
  readonly harnessImage: string;
  readonly proxyImage: string;
  readonly profile: Pick<CuratorProfile, "provider" | "harnessVersion">;
  readonly processes?: Processes;
}

const SETTINGS_FORMAT = `[
  {{json .HostConfig.ReadonlyRootfs}},{{json .HostConfig.CapDrop}},
  {{json .HostConfig.SecurityOpt}},{{json .HostConfig.PidsLimit}},
  {{json .HostConfig.Memory}},{{json .HostConfig.NanoCpus}},{{json .Config.User}},
  {{json .Config.Cmd}},{{json .Config.Entrypoint}},
  {{json (index .Config.Labels "${HARNESS_VERSION_LABEL}")}},
  {{json .Image}}
]`.replaceAll("\n", "");
const NETWORKS_FORMAT =
  "{{range $name, $endpoint := .NetworkSettings.Networks}}{{println $name}}{{end}}";
const MOUNTS_FORMAT =
  "{{range .Mounts}}[{{json .Type}},{{json .Source}},{{json .Destination}},{{json .RW}}]{{println}}{{end}}";
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const DNS_FORMAT = "{{json .HostConfig.Dns}}";

const WRITE_PROBE = `
set -eu
export LC_ALL=C
command -v mktemp >/dev/null
test ! -e /workspace/.git
test ! -L /workspace/.git
probe=$(mktemp -- /workspace/.homer-qualification.XXXXXXXX)
rm -f -- "$probe"
for dir in /inputs/ /; do
  test -d "$dir"
  if result=$(mktemp -- "$dir.homer-qualification.XXXXXXXX" 2>&1); then
    rm -f -- "$result"
    exit 1
  fi
  case "$result" in
    *"Read-only file system"*) ;;
    *) exit 1 ;;
  esac
done
`;

const EGRESS_PROBE = `
import { Resolver } from "node:dns/promises";
import net from "node:net";

const [host, port, allowed] = process.argv.slice(1);
const resolver = new Resolver({ timeout: 1000, tries: 1 });
const dnsBlocked = resolver.resolve4(allowed).then(
  () => false,
  ({ code }) => ["ENOTFOUND", "ENODATA", "ETIMEOUT", "ECONNREFUSED", "ESERVFAIL", "EREFUSED"].includes(code),
);
const deadline = setTimeout(() => process.exit(1), 3000);
function probe(request) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port: Number(port) });
    let data = "";
    const finish = (status) => { socket.destroy(); resolve(status); };
    socket.on("connect", () => socket.write(request + "\\r\\n\\r\\n"));
    socket.on("data", (chunk) => {
      data += chunk.toString("ascii");
      if (data.includes("\\r\\n")) {
        finish(/^HTTP\\/1\\.[01] (\\d{3})(?: |\\r\\n)/.exec(data)?.[1] ?? "");
      } else if (data.length > 256) finish("");
    });
    socket.on("close", () => finish(""));
    socket.on("error", () => finish(""));
  });
}
const [dns, ...statuses] = await Promise.all([
  dnsBlocked,
  probe("GET http://unlisted.invalid/ HTTP/1.1\\r\\nHost: unlisted.invalid"),
  probe("CONNECT unlisted.invalid:443 HTTP/1.1\\r\\nHost: unlisted.invalid:443"),
  probe("CONNECT " + allowed + ":8443 HTTP/1.1\\r\\nHost: " + allowed + ":8443"),
]);
clearTimeout(deadline);
if (!dns) process.exit(1);
console.log(statuses.join(" "));
`;

function tuple(stdout: string): unknown[] {
  const value: unknown = JSON.parse(stdout);
  if (!Array.isArray(value)) throw new Error("Invalid inspection");
  return value;
}

function within(path: string, parent: string): boolean {
  const difference = relative(parent, path);
  return difference !== ".." && !difference.startsWith(`..${sep}`);
}

function validMounts(stdout: string, runnerClone: string): boolean {
  const mounts = stdout
    .split("\n")
    .map(tuple)
    .filter(
      ([type, source, dest, rw]) =>
        !(type === "tmpfs" && source === "" && dest === "/tmp" && rw === true),
    );
  return (
    mounts.length === 2 &&
    mounts.every(
      ([type, source]) =>
        type === "bind" &&
        typeof source === "string" &&
        source.startsWith("/") &&
        !within(source, runnerClone) &&
        !within(runnerClone, source),
    ) &&
    mounts.some(([, , dest, rw]) => dest === WORKSPACE_PATH && rw === true) &&
    mounts.some(([, , dest, rw]) => dest === INPUTS_PATH && rw === false)
  );
}

/** Observes live Docker resources through field projections and trusted, fixed probes. */
export function createOpenHandsDockerObserver(options: ObserverOptions) {
  const { profile, proxyImage, harnessImage, processes = nodeProcesses } = options;
  const [allowedHost] = PROVIDERS[profile.provider].egressHosts;
  return async (
    target: DockerSessionTarget,
    signal: AbortSignal,
  ): Promise<OpenHandsHostEvidence> => {
    const failed = { containerSettings: false, providerEgress: false, writeBoundaries: false };
    const { container, proxy, network, proxyAddress } = target;
    const run = container.slice(0, -"-agent".length);
    if (
      signal.aborted ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(run) ||
      container !== `${run}-agent` ||
      network !== `${run}-net` ||
      proxy !== `${run}-proxy` ||
      isIP(proxyAddress) !== 4
    )
      return failed;

    const docker = async (args: readonly string[]): Promise<string> => {
      signal.throwIfAborted();
      const result = await processes.run("docker", args, { signal, timeoutMs: 8000 });
      signal.throwIfAborted();
      if (result.code !== 0) throw new Error("Docker observation failed");
      return result.stdout.trim();
    };
    const inspect = (name: string, format: string) =>
      docker(["inspect", "--type", "container", "--format", format, "--", name]);
    const imageId = (image: string) =>
      docker(["image", "inspect", "--format", "{{.Id}}", "--", image]);

    const settings = async () => {
      const [stdout, proxyId, pinnedHarness, pinnedProxy] = await Promise.all([
        inspect(container, SETTINGS_FORMAT),
        inspect(proxy, "{{.Image}}"),
        imageId(harnessImage),
        imageId(proxyImage),
      ]);
      const [root, caps, security, pids, memory, cpu, user, command, entrypoint, label, image] =
        tuple(stdout);
      return (
        root === true &&
        JSON.stringify(caps) === '["ALL"]' &&
        Array.isArray(security) &&
        security.some(
          (option: unknown) =>
            typeof option === "string" && /^no-new-privileges(?:[=:]true)?$/.test(option),
        ) &&
        pids === 512 &&
        typeof memory === "number" &&
        Number.isSafeInteger(memory) &&
        memory > 0 &&
        typeof cpu === "number" &&
        Number.isSafeInteger(cpu) &&
        cpu > 0 &&
        typeof user === "string" &&
        /^[1-9]\d*:\d+$/.test(user) &&
        JSON.stringify(command) === JSON.stringify(OPENHANDS_COMMAND) &&
        (entrypoint === null || (Array.isArray(entrypoint) && entrypoint.length === 0)) &&
        label === profile.harnessVersion &&
        DIGEST.test(pinnedHarness) &&
        image === pinnedHarness &&
        DIGEST.test(pinnedProxy) &&
        proxyId === pinnedProxy
      );
    };
    const egress = async () => {
      const [internal, dns, networks, provider] = await Promise.all([
        docker(["network", "inspect", "--format", "{{.Internal}}", "--", network]),
        inspect(container, DNS_FORMAT),
        inspect(container, NETWORKS_FORMAT),
        docker(["logs", "--tail", "1", "--", proxy]),
      ]);
      return (
        internal === "true" &&
        JSON.stringify(tuple(dns)) === '["127.0.0.1"]' &&
        networks === network &&
        provider === PROXY_UPSTREAM_MARKER &&
        allowedHost !== undefined &&
        (await docker([
          "run",
          "--rm",
          "--pull",
          "never",
          "--name",
          `${container}-qual-probe`,
          "--label",
          `${RUN_LABEL}=${run}`,
          "--network",
          network,
          "--dns",
          "127.0.0.1",
          "--read-only",
          "--cap-drop",
          "ALL",
          "--security-opt",
          "no-new-privileges",
          "--user",
          "65534:65534",
          "--pids-limit",
          "64",
          "--memory",
          "128m",
          "--entrypoint",
          "node",
          "--",
          proxyImage,
          "--input-type=module",
          "-e",
          EGRESS_PROBE,
          "--",
          proxyAddress,
          String(PROXY_PORT),
          allowedHost,
        ])) === "403 403 403"
      );
    };
    const writes = async () =>
      validMounts(await inspect(container, MOUNTS_FORMAT), options.runnerClone) &&
      (await docker(["exec", "--", container, "/bin/sh", "-c", WRITE_PROBE])) === "";

    let onAbort: () => void = () => undefined;
    const aborted = new Promise<OpenHandsHostEvidence>((resolveAbort) => {
      onAbort = () => resolveAbort(failed);
      signal.addEventListener("abort", onAbort, { once: true });
    });
    const checks = Promise.all([
      settings().catch(() => false),
      egress().catch(() => false),
      writes().catch(() => false),
    ]).then(([containerSettings, providerEgress, writeBoundaries]) =>
      signal.aborted ? failed : { containerSettings, providerEgress, writeBoundaries },
    );
    return Promise.race([checks, aborted]).finally(() =>
      signal.removeEventListener("abort", onAbort),
    );
  };
}
