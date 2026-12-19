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
import type { OpenHandsObserver } from "./openhands-dry-run.js";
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
  {{json .Image}},{{json .HostConfig.Privileged}},{{json .HostConfig.CapAdd}},
  {{json .HostConfig.Devices}},{{json .HostConfig.PidMode}},{{json .HostConfig.IpcMode}}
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
  ({ code }) => ["ECONNREFUSED", "ETIMEOUT", "ESERVFAIL", "EREFUSED"].includes(code),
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

function validTarget({ container, proxy, network, proxyAddress }: DockerSessionTarget): boolean {
  const run = container.slice(0, -"-agent".length);
  return (
    /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(run) &&
    container === `${run}-agent` &&
    network === `${run}-net` &&
    proxy === `${run}-proxy` &&
    isIP(proxyAddress) === 4
  );
}

function emptyList(value: unknown): boolean {
  return value === null || (Array.isArray(value) && value.length === 0);
}

async function untilAbort<T>(signal: AbortSignal, failed: T, check: () => Promise<T>): Promise<T> {
  if (signal.aborted) return failed;
  let onAbort: () => void = () => undefined;
  const aborted = new Promise<T>((resolve) => {
    onAbort = () => resolve(failed);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([check().catch(() => failed), aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

/** Observes live Docker resources through field projections and trusted, fixed probes. */
export function createOpenHandsDockerObserver(options: ObserverOptions): OpenHandsObserver {
  const { profile, proxyImage, harnessImage, processes = nodeProcesses } = options;
  const [allowedHost] = PROVIDERS[profile.provider].egressHosts;

  const docker = async (signal: AbortSignal, args: readonly string[]): Promise<string> => {
    signal.throwIfAborted();
    const result = await processes.run("docker", args, { signal, timeoutMs: 8000 });
    signal.throwIfAborted();
    if (result.code !== 0) throw new Error("Docker observation failed");
    return result.stdout;
  };
  const inspect = (signal: AbortSignal, name: string, format: string) =>
    docker(signal, ["inspect", "--type", "container", "--format", format, "--", name]).then(
      (stdout) => stdout.trim(),
    );
  const imageId = (signal: AbortSignal, image: string) =>
    docker(signal, ["image", "inspect", "--format", "{{.Id}}", "--", image]).then((stdout) =>
      stdout.trim(),
    );

  return {
    async observeLive(target, signal) {
      const failed = { containerSettings: false, restrictedNetwork: false, writeBoundaries: false };
      if (!validTarget(target)) return failed;
      const { container, proxy, network, proxyAddress } = target;

      const settings = async () => {
        const [stdout, proxyId, pinnedHarness, pinnedProxy, proxyArgs] = await Promise.all([
          inspect(signal, container, SETTINGS_FORMAT),
          inspect(signal, proxy, "{{.Image}}"),
          imageId(signal, harnessImage),
          imageId(signal, proxyImage),
          inspect(signal, proxy, "{{json .Args}}"),
        ]);
        const [
          root,
          caps,
          security,
          pids,
          memory,
          cpu,
          user,
          command,
          entrypoint,
          label,
          image,
          privileged,
          capAdd,
          devices,
          pidMode,
          ipcMode,
        ] = tuple(stdout);
        return (
          root === true &&
          JSON.stringify(caps) === '["ALL"]' &&
          Array.isArray(security) &&
          security.length >= 1 &&
          security.every(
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
          /^[1-9]\d*:[1-9]\d*$/.test(user) &&
          JSON.stringify(command) === JSON.stringify(OPENHANDS_COMMAND) &&
          emptyList(entrypoint) &&
          label === profile.harnessVersion &&
          DIGEST.test(pinnedHarness) &&
          image === pinnedHarness &&
          DIGEST.test(pinnedProxy) &&
          proxyId === pinnedProxy &&
          privileged === false &&
          emptyList(capAdd) &&
          emptyList(devices) &&
          pidMode === "" &&
          ipcMode === "private" &&
          allowedHost !== undefined &&
          JSON.stringify(tuple(proxyArgs)) ===
            JSON.stringify(["/proxy.mjs", proxyAddress, String(PROXY_PORT), allowedHost])
        );
      };
      const restrictedNetwork = async () => {
        const [internal, dns, networks] = await Promise.all([
          docker(signal, ["network", "inspect", "--format", "{{.Internal}}", "--", network]),
          inspect(signal, container, DNS_FORMAT),
          inspect(signal, container, NETWORKS_FORMAT),
        ]);
        return (
          internal.trim() === "true" &&
          JSON.stringify(tuple(dns)) === '["127.0.0.1"]' &&
          networks === network
        );
      };
      return untilAbort(signal, failed, async () => {
        const mounts = inspect(signal, container, MOUNTS_FORMAT)
          .then((stdout) => validMounts(stdout, options.runnerClone))
          .catch(() => false);
        const writes = async () =>
          (await mounts) &&
          (await docker(signal, ["exec", "--", container, "/bin/sh", "-c", WRITE_PROBE])).trim() ===
            "";
        const [containerSettings, networkRestricted, writeBoundaries] = await Promise.all([
          settings().catch(() => false),
          restrictedNetwork().catch(() => false),
          writes().catch(() => false),
        ]);
        return {
          containerSettings: containerSettings && (await mounts),
          restrictedNetwork: networkRestricted,
          writeBoundaries,
        };
      });
    },

    async observeProxy(target, signal) {
      if (!validTarget(target) || allowedHost === undefined) return false;
      const { container, network, proxy, proxyAddress } = target;
      const run = container.slice(0, -"-agent".length);
      return untilAbort(signal, false, async () => {
        const provider = await docker(signal, ["logs", "--", proxy]);
        return (
          provider.split(/\r?\n/).includes(PROXY_UPSTREAM_MARKER) &&
          (
            await docker(signal, [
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
            ])
          ).trim() === "403 403 403"
        );
      });
    },
  };
}
