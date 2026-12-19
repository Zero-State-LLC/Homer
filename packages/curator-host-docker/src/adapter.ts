/**
 * The Docker host adapter: runs the curator's harness in a locked-down container on Linux,
 * including inside WSL2 on Windows. See specs/knowledge-loop/spec.md, "Docker host adapter".
 */
import type {
  Change,
  HostAdapter,
  HostDescription,
  ProviderSpec,
  SessionResult,
  SessionSpec,
  WorkspaceHandle,
} from "@zs-home/curator-runner";
import { randomBytes } from "node:crypto";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, open, readdir, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { CANCEL_GRACE_MS, lineSplitter, runAcpTurn, type AcpTransport } from "./acp.js";
import { OPENHANDS_COMMAND } from "./openhands-candidate.js";
import { nodeProcesses, type Processes } from "./processes.js";
import { PROBE_EGRESS_OPEN, PROBE_SCRIPT, PROXY_PORT, PROXY_SCRIPT } from "./proxy.js";
import { listTreeChanges, readAcceptedFile } from "./tree.js";

/** Image label that states the harness version an image holds. */
export const HARNESS_VERSION_LABEL = "homer.curator.harness-version";
/** Label on every container and network a run creates, so cleanup can find them. */
export const RUN_LABEL = "homer.curator.run";
export const WORKSPACE_PATH = "/workspace";
export const INPUTS_PATH = "/inputs";

export const HARDENED_CONTAINER_FLAGS = [
  "--read-only",
  "--cap-drop",
  "ALL",
  "--security-opt",
  "no-new-privileges",
  "--ipc=private",
] as const;

export interface ExportedWorkspace extends WorkspaceHandle {
  readonly exportedCommitSha: string;
}

export interface DockerSessionTarget {
  readonly container: string;
  readonly network: string;
  readonly proxy: string;
  readonly proxyAddress: string;
}

interface SessionHooks {
  readonly prepareWork?: (work: string) => Promise<void>;
  readonly observeLive?: (target: DockerSessionTarget) => Promise<void>;
  readonly observeProxy?: (target: DockerSessionTarget) => Promise<void>;
}

export interface HarnessImage {
  /** Pinned by digest: `name@sha256:<64 hex>`. */
  readonly image: string;
  /** ACP command for the image. OpenHands always uses `openhands acp`. */
  readonly command: readonly string[];
}

export interface DockerHostConfig {
  readonly hostId: string;
  /** The runner's own clone of Homer. Never mounted into a container. */
  readonly runnerClone: string;
  /** Parent folder of every run's folders. Must be on the Linux file system. */
  readonly workRoot: string;
  /**
   * 1Password secret references (`op://vault/item/field`) by credential name, read on the host
   * with the 1Password CLI. Authenticate it with a service account that can read only the
   * curator's vault, through `OP_SERVICE_ACCOUNT_TOKEN` in the runner's environment.
   */
  readonly onePassword?: Readonly<Record<string, string>>;
  /**
   * The fallback: one file per credential, named by the credential, readable only by the
   * runner. Used for any credential not in `onePassword`.
   */
  readonly secretsDir?: string;
  /** A Node image pinned by digest, for the proxy and the egress probe. */
  readonly proxyImage: string;
  readonly harnesses: Readonly<Record<string, HarnessImage>>;
  /**
   * Needed for the `cloudflare` provider: the account id, or a 1Password secret reference to
   * it. Not a secret, but it stays out of the repository, so a reference is preferred.
   */
  readonly cloudflareAccountId?: string;
  /** The internal network's /24 subnet. Default 172.31.250.0/24. */
  readonly subnet?: string;
  /** A public address the probe must fail to reach directly. Default 1.1.1.1. */
  readonly probeTarget?: string;
  /** User the harness runs as, so the runner owns every file it writes. Default: the runner. */
  readonly user?: { readonly uid: number; readonly gid: number };
  readonly memory?: string;
  readonly cpus?: string;
  /** Fetch `origin/main` before each export. Default true. */
  readonly fetch?: boolean;
  /** Require this exact commit at origin/main. Only supported with fetch disabled. */
  readonly expectedCommitSha?: string;
  readonly gpu?: HostDescription["gpu"];
  readonly clientVersion?: string;
}

interface Run {
  readonly dir: string;
  readonly base: string;
  readonly work: string;
  readonly name: string;
  /** Credential values given to this run's container, kept to catch them in its changes. */
  readonly secrets: string[];
  subnet: string | null;
  proxyAddress: string | null;
}

const RESERVED_SUBNETS = new Set<string>();
const DOCKER_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const IPV4_CIDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;
const RUN_SUFFIXES = ["agent", "agent-qual-probe", "probe", "proxy"] as const;

function parseCidrRange(cidr: string): readonly [number, number] | null {
  const match = IPV4_CIDR.exec(cidr.trim());
  if (match === null) return null;
  const octets = [match[1], match[2], match[3], match[4]].map((part) => Number(part));
  const prefix = Number(match[5]);
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255) || prefix < 0 || prefix > 32) {
    return null;
  }
  const value =
    (((octets[0] ?? 0) << 24) |
      ((octets[1] ?? 0) << 16) |
      ((octets[2] ?? 0) << 8) |
      (octets[3] ?? 0)) >>>
    0;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const start = (value & mask) >>> 0;
  const end = (start | (~mask >>> 0)) >>> 0;
  return [start, end];
}

function cidrOverlaps(a: string, b: string): boolean {
  const ra = parseCidrRange(a);
  const rb = parseCidrRange(b);
  if (ra === null || rb === null) return false;
  return ra[0] <= rb[1] && rb[0] <= ra[1];
}

function proxyIpForSubnet(subnet: string): string {
  const match = SUBNET.exec(subnet);
  if (match === null) throw new TypeError("subnet must be an a.b.c.0/24 range.");
  return `${match[1]}.${match[2]}.${match[3]}.2`;
}

const DIGEST = /^[a-z0-9][a-z0-9._/:-]*@sha256:[0-9a-f]{64}$/;
const COMMIT_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const CREDENTIAL = /^[A-Z][A-Z0-9_]*$/;
const OP_REFERENCE = /^op:\/\/[^\r\n\0]+$/;
const ACCOUNT_ID = /^[0-9a-f]{32}$/;

/** A single-line secret value, without the trailing newline a reader may add. */
function singleLine(raw: string): string {
  const value = raw.replace(/\r?\n$/, "");
  if (value === "" || /[\r\n\0]/.test(value)) throw new Error("secret is malformed");
  return value;
}
const SUBNET = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.0\/24$/;
const WINDOWS_DRIVE = /^\/mnt\/[a-z](\/|$)/i;

function requireLinuxPath(label: string, path: string): void {
  if (!isAbsolute(path)) throw new TypeError(`${label} must be an absolute path.`);
  if (WINDOWS_DRIVE.test(path)) {
    throw new TypeError(`${label} must be on the Linux file system, not a Windows drive.`);
  }
}

/** The OpenAI-compatible base URL a harness should use, or null for the harness default. */
export function providerBaseUrl(
  provider: ProviderSpec,
  cloudflareAccountId: string | null,
): string | null {
  switch (provider.id) {
    case "openai":
      return "https://api.openai.com/v1";
    case "xai":
      return "https://api.x.ai/v1";
    case "cloudflare": {
      if (cloudflareAccountId === null || !ACCOUNT_ID.test(cloudflareAccountId)) {
        throw new Error("cloudflare account id missing");
      }
      return `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/ai/v1`;
    }
    default:
      return null;
  }
}

/** The prompt: fixed instructions, then where things are and which flags to report on. */
export function curatorPrompt(spec: SessionSpec): string {
  const flags = spec.inputs.flags.map((flag) => `- ${flag.link}`);
  return [
    spec.instructions,
    "",
    `The repository copy is ${spec.workspace.root}. The inputs, read-only, are in ${spec.workspace.inputsRoot}.`,
    flags.length > 0 ? "Flags:" : "Flags: none. Act only on the reviews in the inputs.",
    ...flags,
  ].join("\n");
}

async function makeRemovable(dir: string): Promise<void> {
  const stats = await lstat(dir).catch(() => null);
  if (stats === null || !stats.isDirectory()) return;
  await chmod(dir, 0o700);
  for (const name of await readdir(dir)) await makeRemovable(join(dir, name));
}

export class DockerHostAdapter implements HostAdapter {
  private readonly runs = new Map<string, Run>();
  private readonly user: { uid: number; gid: number };
  private readonly configuredSubnet: string | null;

  private readonly config: DockerHostConfig;
  private readonly processes: Processes;

  constructor(
    config: DockerHostConfig,
    processes: Processes = nodeProcesses,
    private readonly hooks: SessionHooks = {},
  ) {
    this.config = config;
    this.processes = processes;
    if (
      config.expectedCommitSha !== undefined &&
      (config.fetch !== false || !COMMIT_SHA.test(config.expectedCommitSha))
    ) {
      throw new TypeError("expectedCommitSha requires a full Git SHA and fetch: false.");
    }
    requireLinuxPath("runnerClone", config.runnerClone);
    requireLinuxPath("workRoot", config.workRoot);
    if (config.secretsDir !== undefined) requireLinuxPath("secretsDir", config.secretsDir);
    for (const [name, reference] of Object.entries(config.onePassword ?? {})) {
      if (!CREDENTIAL.test(name) || !OP_REFERENCE.test(reference)) {
        throw new TypeError("onePassword maps credential names to op:// references.");
      }
    }
    const account = config.cloudflareAccountId;
    if (account !== undefined && !ACCOUNT_ID.test(account) && !OP_REFERENCE.test(account)) {
      throw new TypeError("cloudflareAccountId must be an account id or an op:// reference.");
    }
    for (const image of [
      config.proxyImage,
      ...Object.values(config.harnesses).map((h) => h.image),
    ]) {
      if (!DIGEST.test(image)) throw new TypeError("Every image must be pinned by digest.");
    }
    if (config.subnet !== undefined) {
      if (parseCidrRange(config.subnet) === null || SUBNET.exec(config.subnet) === null) {
        throw new TypeError("subnet must be an a.b.c.0/24 range.");
      }
      this.configuredSubnet = config.subnet;
    } else {
      this.configuredSubnet = null;
    }
    const uid = config.user?.uid ?? process.getuid?.();
    const gid = config.user?.gid ?? process.getgid?.();
    if (uid === undefined || gid === undefined) throw new TypeError("user is required.");
    if (uid === 0) throw new TypeError("The harness must not run as root.");
    this.user = { uid, gid };
  }

  private docker(args: readonly string[]) {
    return this.processes.run("docker", args, { timeoutMs: 30_000 });
  }

  private async mustDocker(args: readonly string[]): Promise<string> {
    const result = await this.docker(args);
    if (result.code !== 0) throw new Error(`docker ${args[0] ?? ""} failed`);
    return result.stdout.trim();
  }

  private async git(args: readonly string[]): Promise<string> {
    const result = await this.processes.run(
      "git",
      ["-C", this.config.runnerClone, "-c", "core.hooksPath=/dev/null", ...args],
      this.config.fetch === false
        ? {
            timeoutMs: 60_000,
            env: {
              GIT_ALLOW_PROTOCOL: "",
              GIT_NO_LAZY_FETCH: "1",
              GIT_NO_REPLACE_OBJECTS: "1",
              GIT_TERMINAL_PROMPT: "0",
              GIT_CONFIG_NOSYSTEM: "1",
              GIT_CONFIG_GLOBAL: "/dev/null",
            },
          }
        : { timeoutMs: 60_000 },
    );
    if (result.code !== 0) throw new Error(`git ${args[0] ?? ""} failed`);
    return result.stdout.trim();
  }

  private run(workspace: WorkspaceHandle): Run {
    const run = this.runs.get(workspace.id);
    if (run === undefined) throw new Error("unknown workspace");
    return run;
  }

  async describe(): Promise<HostDescription> {
    const os =
      process.platform === "linux" ? "linux" : process.platform === "darwin" ? "macos" : "windows";
    const version = await this.docker(["version", "--format", "{{.Server.Version}}"]).catch(
      () => null,
    );
    let container: HostDescription["container"] = null;
    if (version !== null && version.code === 0) {
      const proxy = await this.docker([
        "image",
        "inspect",
        "--format",
        "{{.Id}}",
        this.config.proxyImage,
      ]);
      container = { runtime: `docker ${version.stdout.trim()}`, egressAllowlist: proxy.code === 0 };
    }
    const harnesses: Record<string, string> = {};
    if (container !== null) {
      for (const [id, harness] of Object.entries(this.config.harnesses)) {
        const label = await this.docker([
          "image",
          "inspect",
          "--format",
          `{{index .Config.Labels "${HARNESS_VERSION_LABEL}"}}`,
          harness.image,
        ]);
        const value = label.stdout.trim();
        if (label.code === 0 && value !== "" && value !== "<no value>") harnesses[id] = value;
      }
    }
    const credentials = new Set<string>();
    const dir = this.config.secretsDir;
    if (dir !== undefined) {
      for (const name of await readdir(dir).catch(() => [] as string[])) {
        if (CREDENTIAL.test(name) && (await lstat(join(dir, name))).isFile()) credentials.add(name);
      }
    }
    // Names only: the values are read at session time, never to describe the host.
    const onePassword = Object.keys(this.config.onePassword ?? {});
    if (onePassword.length > 0) {
      const cli = await this.processes
        .run("op", ["--version"], { timeoutMs: 30_000 })
        .catch(() => null);
      if (cli !== null && cli.code === 0) for (const name of onePassword) credentials.add(name);
    }
    return {
      hostId: this.config.hostId,
      os,
      arch: process.arch,
      container,
      gpu: this.config.gpu ?? "none",
      localEndpoints: [],
      harnesses,
      credentials: [...credentials].sort(),
    };
  }

  async resolveExportCommit(): Promise<string> {
    const sha = await this.git(["rev-parse", "--verify", "origin/main^{commit}"]);
    if (!COMMIT_SHA.test(sha)) throw new Error("bad commit");
    if (this.config.expectedCommitSha !== undefined && sha !== this.config.expectedCommitSha) {
      throw new Error("fixture commit does not match expectedCommitSha");
    }
    return sha;
  }

  async exportTree(): Promise<ExportedWorkspace> {
    const dir = await mkdtemp(join(this.config.workRoot, "run-"));
    try {
      await chmod(dir, 0o700);
      if (this.config.fetch ?? true) {
        await this.git(["fetch", "--quiet", "--no-tags", "origin", "main"]);
      }
      const sha = await this.resolveExportCommit();
      const archive = join(dir, "main.tar");
      await this.git(["archive", "--format=tar", "-o", archive, sha]);
      const base = join(dir, "base");
      const work = join(dir, "work");
      for (const target of [base, work]) {
        await mkdir(target, { mode: 0o700 });
        const tar = await this.processes.run(
          "tar",
          ["-x", "--no-same-owner", "-f", archive, "-C", target],
          { timeoutMs: 60_000 },
        );
        if (tar.code !== 0) throw new Error("tar failed");
      }
      await rm(archive);
      await this.hooks.prepareWork?.(work);
      const id = randomBytes(6).toString("hex");
      this.runs.set(id, {
        dir,
        base,
        work,
        name: `homer-curator-${id}`,
        secrets: [],
        subnet: null,
        proxyAddress: null,
      });
      return { id, root: WORKSPACE_PATH, inputsRoot: INPUTS_PATH, exportedCommitSha: sha };
    } catch (error) {
      await makeRemovable(dir);
      await rm(dir, { recursive: true, force: true });
      throw error;
    }
  }

  /** Reads a 1Password secret reference. Neither the value nor the CLI's errors are logged. */
  private async onePasswordRead(reference: string): Promise<string> {
    if (!OP_REFERENCE.test(reference)) throw new Error("bad 1Password reference");
    const token = process.env.OP_SERVICE_ACCOUNT_TOKEN;
    const result = await this.processes.run(
      "op",
      ["read", reference],
      token === undefined
        ? { timeoutMs: 30_000 }
        : { timeoutMs: 30_000, env: { OP_SERVICE_ACCOUNT_TOKEN: token } },
    );
    if (result.code !== 0) throw new Error("1Password read failed");
    return singleLine(result.stdout);
  }

  private async readSecret(name: string): Promise<string> {
    if (!CREDENTIAL.test(name)) throw new Error("bad credential name");
    const onePassword = this.config.onePassword ?? {};
    if (Object.hasOwn(onePassword, name)) return this.onePasswordRead(onePassword[name] ?? "");
    const dir = this.config.secretsDir;
    if (dir === undefined) throw new Error("credential not configured");
    const file = await open(
      join(dir, name),
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    try {
      const stats = await file.stat();
      if (!stats.isFile() || stats.uid !== process.getuid?.() || (stats.mode & 0o077) !== 0) {
        throw new Error("credential file must be private and owner-owned");
      }
      return singleLine(await file.readFile("utf8"));
    } finally {
      await file.close();
    }
  }

  private async cloudflareAccountId(): Promise<string | null> {
    const configured = this.config.cloudflareAccountId;
    if (configured === undefined) return null;
    return OP_REFERENCE.test(configured) ? this.onePasswordRead(configured) : configured;
  }

  private activeRunNames(): Set<string> {
    return new Set([...this.runs.values()].map((entry) => entry.name));
  }

  private async sweepOrphans(): Promise<void> {
    const active = this.activeRunNames();
    const containers = await this.docker([
      "ps",
      "-a",
      "--filter",
      `label=${RUN_LABEL}`,
      "--format",
      `{{.ID}}\t{{.State}}\t{{.Label "${RUN_LABEL}"}}`,
    ]);
    if (containers.code === 0) {
      for (const line of containers.stdout.split(/\r?\n/)) {
        const [id, state, runLabel] = line.split("\t");
        if (state !== "exited" && state !== "created" && state !== "dead") continue;
        if (id && runLabel && DOCKER_ID.test(id) && !active.has(runLabel)) {
          // Another adapter may have started this container since docker ps.
          await this.docker(["rm", "--", id]).catch(() => null);
        }
      }
    }
    const networks = await this.docker(["network", "ls", "-q", "--filter", `label=${RUN_LABEL}`]);
    if (networks.code === 0) {
      const ids = networks.stdout
        .split(/\r?\n/)
        .map((id) => id.trim())
        .filter((id) => DOCKER_ID.test(id));
      if (ids.length > 0) {
        const inspected = await this.docker([
          "network",
          "inspect",
          "--format",
          `{{.Id}}\t{{len .Containers}}\t{{index .Labels "${RUN_LABEL}"}}`,
          "--",
          ...ids,
        ]);
        if (inspected.code === 0) {
          for (const line of inspected.stdout.split(/\r?\n/)) {
            const [id, attached, runLabel] = line.split("\t");
            if (attached !== "0") continue;
            if (id && runLabel && DOCKER_ID.test(id) && !active.has(runLabel)) {
              await this.docker(["network", "rm", "--", id]).catch(() => null);
            }
          }
        }
      }
    }
  }

  private async allocateSubnet(): Promise<{ subnet: string; proxyAddress: string }> {
    const netList = await this.docker(["network", "ls", "-q"]);
    if (netList.code !== 0) throw new Error("docker network ls failed");
    const ids = netList.stdout
      .split(/\r?\n/)
      .map((id) => id.trim())
      .filter((id) => DOCKER_ID.test(id));
    const used: string[] = [];
    if (ids.length > 0) {
      const inspected = await this.docker([
        "network",
        "inspect",
        "--format",
        "{{range .IPAM.Config}}{{println .Subnet}}{{end}}",
        "--",
        ...ids,
      ]);
      if (inspected.code !== 0) throw new Error("docker network inspect failed");
      for (const line of inspected.stdout.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (parseCidrRange(trimmed) !== null) used.push(trimmed);
      }
    }
    // Read reservations after the last await so selection and reservation stay synchronous.
    used.push(...RESERVED_SUBNETS);
    if (this.configuredSubnet !== null) {
      const configured = this.configuredSubnet;
      if (used.some((cidr) => cidrOverlaps(cidr, configured))) {
        throw new Error("configured subnet overlaps an existing network");
      }
      RESERVED_SUBNETS.add(configured);
      return {
        subnet: configured,
        proxyAddress: proxyIpForSubnet(configured),
      };
    }
    for (let octet = 250; octet >= 1; octet -= 1) {
      const candidate = `172.31.${octet}.0/24`;
      if (!used.some((cidr) => cidrOverlaps(cidr, candidate))) {
        RESERVED_SUBNETS.add(candidate);
        return { subnet: candidate, proxyAddress: proxyIpForSubnet(candidate) };
      }
    }
    throw new Error("no free subnet available");
  }

  private async teardownEgress(run: Run): Promise<void> {
    for (const suffix of ["probe", "proxy"]) {
      await this.docker(["rm", "-f", `${run.name}-${suffix}`]).catch(() => null);
    }
    await this.docker(["network", "rm", `${run.name}-net`]).catch(() => null);
    if (run.subnet !== null) {
      RESERVED_SUBNETS.delete(run.subnet);
      run.subnet = null;
      run.proxyAddress = null;
    }
  }

  /** Starts the allowlist proxy and proves, with a probe, that nothing else gets out. */
  private async openEgress(run: Run, provider: ProviderSpec): Promise<string> {
    await this.sweepOrphans();
    const { subnet, proxyAddress } = await this.allocateSubnet();
    run.subnet = subnet;
    run.proxyAddress = proxyAddress;
    const { name } = run;
    const label = `${RUN_LABEL}=${name}`;
    const proxyScript = join(run.dir, "proxy.mjs");
    const probeScript = join(run.dir, "probe.mjs");
    try {
      await writeFile(proxyScript, PROXY_SCRIPT, { mode: 0o444 });
      await writeFile(probeScript, PROBE_SCRIPT, { mode: 0o444 });
      await chmod(proxyScript, 0o444);
      await chmod(probeScript, 0o444);
      const locked = [
        ...HARDENED_CONTAINER_FLAGS,
        "--user",
        "65534:65534",
        "--pids-limit",
        "64",
        "--memory",
        "256m",
      ];
      await this.mustDocker([
        "network",
        "create",
        "--internal",
        "--subnet",
        subnet,
        "--label",
        label,
        `${name}-net`,
      ]);
      await this.mustDocker([
        "create",
        "--name",
        `${name}-proxy`,
        "--label",
        label,
        "--network",
        "bridge",
        ...locked,
        "--mount",
        `type=bind,src=${proxyScript},dst=/proxy.mjs,readonly`,
        "--entrypoint",
        "node",
        this.config.proxyImage,
        "/proxy.mjs",
        proxyAddress,
        String(PROXY_PORT),
        ...provider.egressHosts,
      ]);
      await this.mustDocker([
        "network",
        "connect",
        "--ip",
        proxyAddress,
        `${name}-net`,
        `${name}-proxy`,
      ]);
      await this.mustDocker(["start", `${name}-proxy`]);
      const probe = await this.docker([
        "run",
        "--rm",
        "--name",
        `${name}-probe`,
        "--label",
        label,
        "--network",
        `${name}-net`,
        "--dns",
        "127.0.0.1",
        ...locked,
        "--mount",
        `type=bind,src=${probeScript},dst=/probe.mjs,readonly`,
        this.config.proxyImage,
        "node",
        "/probe.mjs",
        proxyAddress,
        String(PROXY_PORT),
        this.config.probeTarget ?? "1.1.1.1",
      ]);
      if (probe.code === PROBE_EGRESS_OPEN) throw new Error("egress is not limited");
      if (probe.code !== 0) throw new Error("egress probe failed");
      return proxyAddress;
    } catch (error) {
      await this.teardownEgress(run);
      throw error;
    }
  }

  async runSession(spec: SessionSpec): Promise<SessionResult> {
    const run = this.run(spec.workspace);
    const harness = Object.hasOwn(this.config.harnesses, spec.profile.harness)
      ? this.config.harnesses[spec.profile.harness]
      : undefined;
    if (harness === undefined) throw new Error("harness image not configured");
    if (spec.provider.local) throw new Error("this adapter has no local model endpoint");
    if (!isAbsolute(spec.inputs.hostPath) || !(await lstat(spec.inputs.hostPath)).isDirectory()) {
      throw new Error("inputs must be a directory");
    }

    const secrets: Record<string, string> = {};
    const account = spec.provider.id === "cloudflare" ? await this.cloudflareAccountId() : null;
    const baseUrl = providerBaseUrl(spec.provider, account);
    // The base URL can hold the account id, so it travels like a secret and is guarded like one.
    if (baseUrl !== null) secrets.CURATOR_BASE_URL = baseUrl;
    if (account !== null) run.secrets.push(account);
    if (spec.provider.credential !== null) {
      const value = await this.readSecret(spec.provider.credential);
      secrets[spec.provider.credential] = value;
      run.secrets.push(value);
    }

    const proxyAddress = await this.openEgress(run, spec.provider);

    // Plain settings go on the command line. The credential travels only in the docker
    // client's environment and is named, never valued, on the command line.
    const settings: Record<string, string> = {
      HOME: "/tmp",
      HTTPS_PROXY: `http://${proxyAddress}:${PROXY_PORT}`,
      https_proxy: `http://${proxyAddress}:${PROXY_PORT}`,
      HTTP_PROXY: `http://${proxyAddress}:${PROXY_PORT}`,
      http_proxy: `http://${proxyAddress}:${PROXY_PORT}`,
      NO_PROXY: "",
      no_proxy: "",
      CURATOR_PROVIDER: spec.provider.id,
      CURATOR_MODEL: spec.profile.model,
    };

    const agent = `${run.name}-agent`;
    const args = [
      "run",
      "-i",
      "--rm",
      "--name",
      agent,
      "--label",
      `${RUN_LABEL}=${run.name}`,
      "--network",
      `${run.name}-net`,
      "--dns",
      "127.0.0.1",
      "--user",
      `${this.user.uid}:${this.user.gid}`,
      ...HARDENED_CONTAINER_FLAGS,
      "--tmpfs",
      "/tmp:rw,size=1g,mode=1777",
      "--pids-limit",
      "512",
      "--memory",
      this.config.memory ?? "8g",
      "--cpus",
      this.config.cpus ?? "4",
      ...Object.entries(settings).flatMap(([key, value]) => ["-e", `${key}=${value}`]),
      ...Object.keys(secrets).flatMap((key) => ["-e", key]),
      "--mount",
      `type=bind,src=${run.work},dst=${WORKSPACE_PATH}`,
      "--mount",
      `type=bind,src=${spec.inputs.hostPath},dst=${INPUTS_PATH},readonly`,
      "--workdir",
      WORKSPACE_PATH,
      harness.image,
      ...(spec.profile.harness === "openhands" ? OPENHANDS_COMMAND : harness.command),
    ];
    const child = this.processes.start("docker", args, {
      env: secrets,
      timeoutMs: spec.maxDurationMs + CANCEL_GRACE_MS + 30_000,
    });
    let hostKilled = false;
    let exitCodeBeforeKill: number | null = null;
    void child.exited.then((code) => {
      if (!hostKilled) exitCodeBeforeKill = code;
    });
    let closeListener: () => void = () => undefined;
    const transport: AcpTransport = {
      send: (line) => child.write(`${line}\n`),
      onLine: (listener) => child.onStdout(lineSplitter(listener, () => closeListener())),
      onClose: (listener) => {
        closeListener = listener;
        void child.exited.then(() => listener());
      },
    };
    const target = {
      container: agent,
      network: `${run.name}-net`,
      proxy: `${run.name}-proxy`,
      proxyAddress,
    };
    const { observeLive, observeProxy } = this.hooks;
    let result: SessionResult;
    try {
      result = await runAcpTurn(transport, {
        cwd: WORKSPACE_PATH,
        prompt: curatorPrompt(spec),
        decide: spec.decide,
        timeoutMs: spec.maxDurationMs,
        clientVersion: this.config.clientVersion ?? "0.0.0",
        ...(observeLive && { onSessionReady: () => observeLive(target) }),
      }).catch((): SessionResult => ({ outcome: "failed", report: null }));
      if (result.outcome === "completed") {
        await observeProxy?.(target).catch(() => undefined);
      }
    } finally {
      // The core checks the folder next, so the agent must be gone first.
      child.endInput();
      hostKilled = true;
      await this.docker(["rm", "-f", agent]).catch(() => null);
      child.kill();
      await child.exited;
    }
    const left = await this.mustDocker(["ps", "-a", "-q", "--filter", `name=^${agent}$`]);
    if (left !== "") throw new Error("agent container still present");
    if (child.timedOut?.() === true) {
      return { outcome: "timed_out", report: result.report };
    }
    if (exitCodeBeforeKill === 137 && result.outcome === "failed") {
      return { ...result, oomKilled: true };
    }
    return result;
  }

  async listChanges(workspace: WorkspaceHandle): Promise<readonly Change[]> {
    const run = this.run(workspace);
    return listTreeChanges(run.base, run.work, run.secrets);
  }

  async readFile(workspace: WorkspaceHandle, path: string): Promise<string> {
    const run = this.run(workspace);
    return readAcceptedFile(run.work, path, run.secrets);
  }

  async cleanup(workspace: WorkspaceHandle): Promise<void> {
    const run = this.runs.get(workspace.id);
    if (run === undefined) return;
    for (const suffix of RUN_SUFFIXES) {
      await this.docker(["rm", "-f", `${run.name}-${suffix}`]).catch(() => null);
    }
    await this.docker(["network", "rm", `${run.name}-net`]).catch(() => null);
    const leftover = await this.docker([
      "ps",
      "-a",
      "-q",
      "--filter",
      `label=${RUN_LABEL}=${run.name}`,
    ]);
    const namedContainers = await Promise.all(
      RUN_SUFFIXES.map((suffix) =>
        this.docker(["ps", "-a", "-q", "--filter", `name=^${run.name}-${suffix}$`]),
      ),
    );
    const network = await this.docker([
      "network",
      "ls",
      "-q",
      "--filter",
      `label=${RUN_LABEL}=${run.name}`,
    ]);
    const namedNetwork = await this.docker([
      "network",
      "ls",
      "-q",
      "--filter",
      `name=^${run.name}-net$`,
    ]);
    if (run.subnet !== null) {
      RESERVED_SUBNETS.delete(run.subnet);
      run.subnet = null;
      run.proxyAddress = null;
    }
    await makeRemovable(run.dir);
    await rm(run.dir, { recursive: true, force: true });
    this.runs.delete(workspace.id);
    if (
      leftover.code !== 0 ||
      leftover.stdout.trim() !== "" ||
      namedContainers.some((check) => check.code !== 0 || check.stdout.trim() !== "") ||
      network.code !== 0 ||
      network.stdout.trim() !== "" ||
      namedNetwork.code !== 0 ||
      namedNetwork.stdout.trim() !== ""
    ) {
      throw new Error("run containers or network left behind");
    }
  }
}
