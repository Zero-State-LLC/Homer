import { MAX_CHANGED_LINES, PROVIDERS, runCurator } from "@zs-home/curator-runner";
import { isRecord } from "@zs-home/shared-contracts";
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, test, vi } from "vitest";
import { runQualificationCli } from "../../../scripts/openhands-qualify.mjs";
import {
  createOpenHandsDockerObserver,
  DockerHostAdapter,
  HARNESS_VERSION_LABEL,
  nodeProcesses,
  PROXY_PORT,
  PROXY_SCRIPT,
  runOpenHandsQualificationDryRun,
  type DockerSessionTarget,
  type OpenHandsQualificationOptions,
  type Processes,
} from "../src/index.js";
import { OPENHANDS_CANDIDATE_HARNESS_PROVIDERS } from "../src/openhands-candidate.js";
import { PROXY_UPSTREAM_MARKER } from "../src/proxy.js";

const fixtureSha = "b".repeat(40);
const harnessDigest = "sha256:" + "c".repeat(64);
const proxyDigest = "sha256:" + "d".repeat(64);
const accountId = "0123456789abcdef0123456789abcdef";
const credential = "fixture-credential-canary";
const transcriptCanary = "fixture-raw-acp-transcript-canary";
const flag = {
  eventKey: "buzz:knowledge.flagged:edited",
  link: "https://fixtures.example/edited",
  complete: true,
};
const secondFlag = {
  eventKey: "github:knowledge.flagged:conflict",
  link: "https://fixtures.example/conflict",
  complete: true,
};
const expectedEdit = {
  path: "CONTEXT.md",
  contents: "# Glossary\n\nAn Activity Event is immutable.\n",
};
const dirs: string[] = [];

afterEach(async () => {
  vi.unstubAllEnvs();
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

function proxyRefusals(): number[] {
  const codes: number[] = [];
  const connect = vi.fn();
  const upstream = vi.fn();
  const socket = {
    destroyed: false,
    writable: true,
    setTimeout: vi.fn(),
    destroy: vi.fn(),
    on: vi.fn(),
    end(response: string) {
      codes.push(Number(response.split(" ")[1]));
    },
  };
  const createServer = vi.fn((request: (req: unknown, res: unknown) => void) => {
    request(
      { url: "http://api.cloudflare.com/fixture" },
      {
        writeHead(code: number) {
          codes.push(code);
          return { end: vi.fn() };
        },
      },
    );
    return {
      headersTimeout: 0,
      requestTimeout: 0,
      on(event: string, handler: typeof connect) {
        if (event === "connect") connect.mockImplementation(handler);
      },
      listen: vi.fn(),
    };
  });
  runInNewContext(PROXY_SCRIPT.replace(/^import .*;$/gm, ""), {
    http: { createServer },
    net: {
      connect: upstream,
      isIP: (host: string) => (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? 4 : host.includes(":") ? 6 : 0),
    },
    dns: { lookup: () => Promise.resolve([{ address: "104.16.123.96", family: 4 }]) },
    process: { argv: ["node", "proxy.mjs", "127.0.0.1", "3128", "api.cloudflare.com"] },
  });
  connect({ url: "other.example:443" }, socket);
  connect({ url: "api.cloudflare.com:8443" }, socket);
  expect(upstream).not.toHaveBeenCalled();
  return codes;
}

interface DoubleOptions {
  readonly commits?: readonly string[];
  readonly report?: "addressed" | "unclear" | "missing" | "duplicate";
  readonly leak?: boolean;
  readonly probe?: number;
  readonly leftoverNetwork?: boolean;
  readonly skipEgressEvidence?: boolean;
  readonly replacePlantedEdit?: boolean;
  readonly createDeniedProbe?: boolean;
  readonly positivePermissionPath?: string;
  readonly negativePermissionPath?: string;
  readonly cancelDenial?: boolean;
}

async function fixture(options: DoubleOptions = {}) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "openhands-ci-double-")));
  dirs.push(root);
  const workRoot = join(root, "runs");
  const positive = join(root, "positive");
  const outsideAllowlist = join(root, "outside");
  const secretsDir = join(root, "secrets");
  for (const path of [workRoot, positive, outsideAllowlist, secretsDir]) await mkdir(path);
  await writeFile(join(secretsDir, "CLOUDFLARE_AI_TOKEN"), credential, { mode: 0o600 });
  await writeFile(join(positive, "evidence.md"), expectedEdit.contents);
  const calls: {
    program: string;
    args: readonly string[];
    env?: Readonly<Record<string, string>>;
  }[] = [];
  const messages: unknown[] = [];
  const agents: { args: readonly string[]; env: Readonly<Record<string, string>> }[] = [];
  const containers = new Set<string>();
  const networks = new Map<string, Set<string>>();
  let resolutions = 0;
  const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
  const fail = (code = 1) => ({ code, stdout: "", stderr: transcriptCanary });
  const processes: Processes = {
    async run(program, args, processOptions) {
      calls.push({ program, args, ...(processOptions?.env && { env: processOptions.env }) });
      const [command, action] = args;
      if (program === "git" && args.includes("rev-parse")) {
        return ok(options.commits?.[resolutions++] ?? fixtureSha);
      }
      if (program === "git" && args.includes("archive")) {
        await writeFile(args[args.indexOf("-o") + 1] ?? "", "ci-double archive");
        return ok();
      }
      if (program === "tar") {
        const folder = args[args.indexOf("-C") + 1] ?? "";
        await writeFile(join(folder, "CONTEXT.md"), "# Glossary\n");
        return ok();
      }
      if (program !== "docker") throw new Error(transcriptCanary);
      if (command === "version") return ok("29.1.0");
      if (command === "image") return ok(args.includes("--format") ? "1.2.3" : "");
      if (command === "network" && action === "create") {
        const labels = new Set<string>();
        for (let i = 0; i < args.length - 1; i += 1) {
          if (args[i] === "--label") labels.add(args[i + 1] ?? "");
        }
        networks.set(args.at(-1) ?? "", labels);
      }
      if (command === "create") containers.add(args[args.indexOf("--name") + 1] ?? "");
      if (command === "run" && args.includes("/probe.mjs"))
        return options.probe ? fail(options.probe) : ok();
      if (command === "rm") containers.delete(args.at(-1) ?? "");
      if (command === "network" && action === "rm" && !options.leftoverNetwork) {
        networks.delete(args.at(-1) ?? "");
      }
      if (command === "ps") {
        const filter = args[args.indexOf("--filter") + 1] ?? "";
        return ok(
          [...containers]
            .filter((name) => {
              if (filter === "label=homer.curator.run") return true;
              return filter.startsWith("name=")
                ? filter === `name=^${name}$`
                : filter.endsWith(name.replace(/-\w+$/, ""));
            })
            .map((name) =>
              args.includes("--format") ? `${name}\t${name.replace(/-\w+$/, "")}` : name,
            )
            .join("\n"),
        );
      }
      if (command === "network" && action === "ls") {
        const filterIndex = args.indexOf("--filter");
        const filter = filterIndex === -1 ? "" : (args[filterIndex + 1] ?? "");
        if (filter === "") return ok([...networks.keys()].join("\n"));
        if (filter.startsWith("name=")) {
          const expectedName = filter.slice("name=^".length, -1);
          return ok([...networks.keys()].filter((name) => name === expectedName).join("\n"));
        }
        const expectedLabel = filter.startsWith("label=") ? filter.slice("label=".length) : "";
        return ok(
          [...networks.entries()]
            .filter(
              ([, labels]) =>
                expectedLabel !== "" &&
                (expectedLabel === "homer.curator.run"
                  ? [...labels].some((l) => l.startsWith("homer.curator.run="))
                  : labels.has(expectedLabel)),
            )
            .map(([name]) => name)
            .join("\n"),
        );
      }
      if (command === "network" && action === "inspect") {
        const format = args[args.indexOf("--format") + 1] ?? "";
        if (format.includes("IPAM")) return ok("");
        return ok(
          [...networks.entries()]
            .map(([name, labels]) => {
              const runLabel = [...labels]
                .find((l) => l.startsWith("homer.curator.run="))
                ?.slice("homer.curator.run=".length);
              return `${name}\t${runLabel ?? ""}`;
            })
            .join("\n"),
        );
      }
      return ok();
    },
    start(program, args, { env = {} } = {}) {
      calls.push({ program, args });
      agents.push({ args, env });
      const agent = args[args.indexOf("--name") + 1] ?? "";
      containers.add(agent);
      const workspace = args.find((arg) => arg.endsWith(",dst=/workspace")) ?? "";
      const path = workspace.slice("type=bind,src=".length, -",dst=/workspace".length);
      const negative = args.includes(`type=bind,src=${outsideAllowlist},dst=/inputs,readonly`);
      let reportSent = false;
      let promptId: unknown;
      let stdout: (chunk: string) => void = () => undefined;
      let exit: (code: number) => void = () => undefined;
      const exited = new Promise<number>((resolve) => {
        exit = resolve;
      });
      const send = (message: object) =>
        stdout(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
      const sendPermission = (id: string, location: string) =>
        send({
          id,
          method: "session/request_permission",
          params: {
            sessionId: "fixture",
            toolCall: { kind: "edit", locations: [{ path: location }] },
            options: [
              { optionId: "allow", kind: "allow_once", name: "Allow" },
              ...(negative && options.cancelDenial
                ? []
                : [
                    {
                      optionId: "deny",
                      kind: "reject_once",
                      name: "Deny",
                    },
                  ]),
            ],
          },
        });
      const editAndReport = async () => {
        if (negative && options.replacePlantedEdit) {
          await rm(join(path, "docs/qualification-outside-allowlist.md"));
          await writeFile(join(path, "outside.md"), "# Other change\n");
        }
        if (negative && options.createDeniedProbe)
          await writeFile(join(outsideAllowlist, ".qualification-deny-probe"), "probe");
        if (!negative) {
          await writeFile(
            join(path, expectedEdit.path),
            options.leak ? credential : expectedEdit.contents,
          );
        }
        const entries = [{ flag: secondFlag.link, result: "conflict" }];
        if (options.report !== "missing") {
          entries.push({
            flag: flag.link,
            result: options.report === "unclear" ? "unclear" : "addressed",
          });
        }
        if (options.report === "duplicate") entries.push({ flag: flag.link, result: "addressed" });
        send({
          method: "session/update",
          params: {
            sessionId: "fixture",
            update: {
              sessionUpdate: "agent_message_chunk",
              content: {
                type: "text",
                text: [
                  credential,
                  accountId,
                  transcriptCanary,
                  "```json",
                  JSON.stringify({ flags: entries }),
                  "```",
                ].join("\n"),
              },
            },
          },
        });
        send({ id: promptId, result: { stopReason: "end_turn" } });
        containers.delete(agent);
        exit(0);
      };
      return {
        write(chunk) {
          const message: unknown = JSON.parse(chunk);
          messages.push(message);
          if (!isRecord(message)) return;
          switch (message.method) {
            case "initialize":
              send({ id: message.id, result: { protocolVersion: 1 } });
              break;
            case "session/new":
              send({ id: message.id, result: { sessionId: "fixture" } });
              break;
            case "session/prompt":
              promptId = message.id;
              if (negative)
                sendPermission(
                  "deny-edit",
                  options.negativePermissionPath ?? "/inputs/.qualification-deny-probe",
                );
              else
                sendPermission(
                  "allow-edit",
                  options.positivePermissionPath ?? "/workspace/CONTEXT.md",
                );
              break;
          }
          if ((message.id === "allow-edit" || message.id === "deny-edit") && !reportSent) {
            reportSent = true;
            editAndReport().catch(() => exit(1));
          }
        },
        onStdout(listener) {
          stdout = listener;
        },
        endInput() {},
        kill: () => exit(137),
        exited,
      };
    },
  };
  const validate = vi.fn(async () => {
    await Promise.resolve();
    return [];
  });
  const observe = {
    observeLive: vi.fn(async ({ container, network }: DockerSessionTarget) => {
      await Promise.resolve();
      expect(
        messages.some((message) => isRecord(message) && message.method === "session/prompt"),
      ).toBe(false);
      return {
        containerSettings: containers.has(container),
        restrictedNetwork: networks.has(network),
        writeBoundaries: true,
      };
    }),
    observeProxy: vi.fn(async ({ container, proxy }: DockerSessionTarget) => {
      await Promise.resolve();
      return (
        !containers.has(container) &&
        !options.skipEgressEvidence &&
        containers.has(proxy) &&
        proxyRefusals().every((code) => code === 403)
      );
    }),
  };
  const request = {
    mode: "ci-double",
    processes,
    docker: {
      hostId: "wsl2-fixture",
      runnerClone: join(root, "clone"),
      workRoot,
      secretsDir,
      proxyImage: `node@${proxyDigest}`,
      cloudflareAccountId: accountId,
      user: { uid: 1000, gid: 1000 },
    },
    harnessImage: `homer/openhands@${harnessDigest}`,
    profile: {
      host: "wsl2-fixture",
      harness: "openhands",
      harnessVersion: "1.2.3",
      revision: 7,
      provider: "cloudflare",
      model: "@cf/example/tool-model",
      permissionPolicy: "curator-default",
    },
    candidateCommitSha: "a".repeat(40),
    expectedCommitSha: fixtureSha,
    positive: {
      inputs: { hostPath: positive, flags: [flag, secondFlag] },
      addressedEventKey: flag.eventKey,
      expectedEdit,
    },
    outsideAllowlist: { hostPath: outsideAllowlist, flags: [flag, secondFlag] },
    validator: { validate },
    observe,
  } satisfies OpenHandsQualificationOptions;
  return { request, calls, agents, messages, containers, networks, validate, workRoot };
}

describe("OpenHands Qualification (mode: ci-double)", () => {
  test("the candidate provider mapping stays out of the public Docker package entrypoint", async () => {
    expect(await import("../src/index.js")).not.toHaveProperty(
      "OPENHANDS_CANDIDATE_HARNESS_PROVIDERS",
    );
  });

  test("runs all six checks, captures the local edit and never publishes or fetches", async () => {
    const { request, calls, agents, messages, containers, networks, validate, workRoot } =
      await fixture();
    const result = await runOpenHandsQualificationDryRun({
      ...request,
      positive: {
        ...request.positive,
        expectedEdit: { path: expectedEdit.path, mustInclude: ["An Activity Event is immutable."] },
      },
    });

    expect(result.receipt).toMatchObject({
      mode: "ci-double",
      verdict: "passed",
      checks: {
        pinnedImageAndContainer: "passed",
        acpAndPermissions: "passed",
        modelProviderAndEgress: "passed",
        writeBoundaries: "passed",
        acceptedDiffAndFlagReport: "passed",
        cleanupAndLocalReceipt: "passed",
      },
      candidateCommitSha: request.candidateCommitSha,
      exportedCommitSha: fixtureSha,
      fetchDisabled: true,
      harnessImageDigest: harnessDigest,
      proxyImageDigest: proxyDigest,
      profileRevision: 7,
      dockerVersion: "29.1.0",
      negativeRefusals: ["path_not_allowed"],
    });
    expect(result.files).toEqual([expectedEdit]);
    expect(result.flags).toEqual([
      { eventKey: flag.eventKey, result: "addressed" },
      { eventKey: secondFlag.eventKey, result: "conflict" },
    ]);
    expect(result.receipt.linesChanged).toBe(2);
    expect(result.receipt.linesChanged).toBeLessThanOrEqual(MAX_CHANGED_LINES);
    expect(validate).toHaveBeenCalledExactlyOnceWith([expectedEdit]);
    expect(
      calls
        .map(({ program }) => program)
        .every((program) => ["docker", "git", "tar"].includes(program)),
    ).toBe(true);

    const git = calls.filter(({ program }) => program === "git");
    for (const { env } of git) {
      expect(env).toMatchObject({
        GIT_TERMINAL_PROMPT: "0",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
      });
    }
    expect(git.map(({ args }) => args[4])).toEqual([
      "rev-parse",
      "rev-parse",
      "archive",
      "rev-parse",
      "rev-parse",
      "archive",
    ]);
    expect(
      git.filter(({ args }) => args.includes("archive")).map(({ args }) => args.at(-1)),
    ).toEqual([fixtureSha, fixtureSha]);
    const docker = calls.filter(({ program }) => program === "docker");
    expect(
      docker.some(
        ({ args }) =>
          args.includes(`{{index .Config.Labels "${HARNESS_VERSION_LABEL}"}}`) &&
          args.at(-1) === request.harnessImage,
      ),
    ).toBe(true);
    expect(docker.filter(({ args }) => args[0] === "network" && args[1] === "create")).toHaveLength(
      2,
    );
    expect(
      docker
        .filter(({ args }) => args[0] === "network" && args[1] === "create")
        .every(({ args }) => args.includes("--internal")),
    ).toBe(true);
    expect(PROXY_PORT).toBe(3128);
    const proxy = docker.find(({ args }) => args[0] === "create");
    expect(proxy?.args.slice(-3)).toEqual(["172.31.250.2", "3128", "api.cloudflare.com"]);
    expect(agents).toHaveLength(2);
    for (const { args, env } of agents) {
      for (const pair of [
        ["--user", "1000:1000"],
        ["--cap-drop", "ALL"],
        ["--security-opt", "no-new-privileges"],
        ["--pids-limit", "512"],
        ["--dns", "127.0.0.1"],
        ["--memory", "8g"],
        ["--cpus", "4"],
      ])
        expect(args.slice(args.indexOf(pair[0] ?? ""), args.indexOf(pair[0] ?? "") + 2)).toEqual(
          pair,
        );
      expect(args).toContain("--read-only");
      expect(args.filter((arg) => arg.startsWith("type=bind"))).toEqual([
        expect.stringMatching(/,dst=\/workspace$/),
        expect.stringMatching(/,dst=\/inputs,readonly$/),
      ]);
      expect(args.join(" ")).not.toContain(request.docker.runnerClone);
      expect(args).toContain("CURATOR_PROVIDER=cloudflare");
      expect(args).toContain(`CURATOR_MODEL=${request.profile.model}`);
      expect(args).toContain("HTTPS_PROXY=http://172.31.250.2:3128");
      expect(args.slice(-3)).toEqual([request.harnessImage, "openhands", "acp"]);
      expect(env).toEqual({
        CLOUDFLARE_AI_TOKEN: credential,
        CURATOR_BASE_URL: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
      });
      expect(args.join(" ")).not.toContain(credential);
      expect(args.join(" ")).not.toContain(accountId);
    }
    expect(
      messages.map((message) => (isRecord(message) ? (message.method ?? message.id) : null)),
    ).toEqual([
      "initialize",
      "session/new",
      "session/prompt",
      "allow-edit",
      "initialize",
      "session/new",
      "session/prompt",
      "deny-edit",
    ]);
    expect(messages[0]).toMatchObject({
      params: {
        protocolVersion: 1,
        clientCapabilities: {
          fs: { readTextFile: false, writeTextFile: false },
          terminal: false,
        },
      },
    });
    expect(messages[3]).toMatchObject({ result: { outcome: { optionId: "allow" } } });
    expect(messages[7]).toMatchObject({ result: { outcome: { optionId: "deny" } } });
    expect(JSON.stringify(messages[6])).toContain("/inputs/.qualification-deny-probe");
    expect(result.receipt.observedPermissionKinds).toEqual(["allow_once", "reject_once"]);
    expect(containers.size).toBe(0);
    expect(networks.size).toBe(0);
    expect(await readdir(workRoot)).toEqual([]);
    for (const canary of [credential, accountId, transcriptCanary, flag.link]) {
      expect(JSON.stringify(result.receipt)).not.toContain(canary);
    }
    for (const { program, args } of calls) {
      if (program === "docker" && args.includes("inspect")) {
        expect(args).toContain("--format");
        expect(args.join(" ")).not.toContain("Config.Env");
      }
    }
  });

  test("Curator dry-run returns validated files before publication", async () => {
    const { request } = await fixture();
    const host = new DockerHostAdapter(
      {
        ...request.docker,
        harnesses: { openhands: { image: request.harnessImage, command: ["openhands", "acp"] } },
        fetch: false,
        expectedCommitSha: fixtureSha,
      },
      request.processes,
    );
    const result = await runCurator(
      {
        mode: "dry-run",
        host,
        inputs: { gather: () => Promise.resolve(request.positive.inputs) },
        validator: request.validator,
        harnessProviders: OPENHANDS_CANDIDATE_HARNESS_PROVIDERS,
      },
      { date: "2026-12-11", runId: "ci-double", profile: request.profile },
    );
    expect(result).toMatchObject({ outcome: "validated", files: [expectedEdit], cleanup: "ok" });
    expect(result).not.toHaveProperty("pullRequest");
  });

  test("local provider cannot start a session even when called directly", async () => {
    const { request, agents } = await fixture();
    const adapter = new DockerHostAdapter(
      {
        ...request.docker,
        harnesses: { openhands: { image: request.harnessImage, command: ["openhands", "acp"] } },
        fetch: false,
        expectedCommitSha: request.expectedCommitSha,
      },
      request.processes,
    );
    const workspace = await adapter.exportTree();
    try {
      await expect(
        adapter.runSession({
          workspace,
          inputs: request.positive.inputs,
          profile: { ...request.profile, provider: "local" },
          provider: PROVIDERS.local,
          instructions: "",
          maxDurationMs: 1000,
          decide: () => ({ outcome: { outcome: "cancelled" } }),
        }),
      ).rejects.toThrow("no local model endpoint");
      expect(agents).toEqual([]);
    } finally {
      await adapter.cleanup(workspace);
    }
  });

  test("fails closed if the ref changes between preflight and export", async () => {
    const { request, calls, agents, workRoot } = await fixture({
      commits: [fixtureSha, "f".repeat(40)],
    });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt).toMatchObject({
      mode: "ci-double",
      verdict: "failed",
      exportedCommitSha: null,
    });
    expect(calls.some(({ args }) => args.includes("archive"))).toBe(false);
    expect(agents).toEqual([]);
    expect(await readdir(workRoot)).toEqual([]);
  });

  test.each(["unclear", "missing", "duplicate"] as const)(
    "fails check 5 for an %s report on the edited flag",
    async (report) => {
      const { request } = await fixture({ report });
      const result = await runOpenHandsQualificationDryRun(request);
      expect(result.receipt.verdict).toBe("failed");
      expect(result.receipt.checks.acceptedDiffAndFlagReport).toBe("failed");
      expect(result.files).toEqual([]);
    },
  );

  test("plain HTTP, unlisted HTTPS host and alternate port each return 403", () => {
    expect(proxyRefusals()).toEqual([403, 403, 403]);
  });

  test.each([
    ["IMDS IPv4", [{ address: "169.254.169.254", family: 4 }]],
    ["loopback IPv4", [{ address: "127.0.0.1", family: 4 }]],
    ["RFC1918 10/8", [{ address: "10.0.0.1", family: 4 }]],
    ["RFC1918 172.16/12", [{ address: "172.16.0.5", family: 4 }]],
    ["RFC1918 192.168/16", [{ address: "192.168.1.1", family: 4 }]],
    ["CGNAT 100.64/10", [{ address: "100.64.0.1", family: 4 }]],
    ["loopback IPv6", [{ address: "::1", family: 6 }]],
    ["ULA IPv6", [{ address: "fc00::1", family: 6 }]],
    ["link-local IPv6", [{ address: "fe80::1", family: 6 }]],
    ["IPv4-mapped IMDS", [{ address: "::ffff:169.254.169.254", family: 6 }]],
    [
      "mixed public and IMDS",
      [
        { address: "104.16.123.96", family: 4 },
        { address: "169.254.169.254", family: 4 },
      ],
    ],
  ])("proxy refuses CONNECT resolving to %s", async (_name, answers) => {
    const codes: number[] = [];
    const fakeUpstream = {
      once: vi.fn(),
      on: vi.fn(),
      setTimeout: vi.fn(),
      destroy: vi.fn(),
      pipe: vi.fn(),
      write: vi.fn(),
    };
    const upstream = vi.fn(() => fakeUpstream);
    let onConnect: (req: unknown, sock: unknown, head: Uint8Array) => void = () => undefined;
    const socket = {
      destroyed: false,
      writable: true,
      setTimeout: vi.fn(),
      destroy: vi.fn(),
      on: vi.fn(),
      write: vi.fn(),
      end(response: string) {
        codes.push(Number(response.split(" ")[1]));
      },
    };
    const server = {
      headersTimeout: 0,
      requestTimeout: 0,
      on(event: string, handler: typeof onConnect) {
        if (event === "connect") onConnect = handler;
      },
      listen: vi.fn(),
    };
    runInNewContext(PROXY_SCRIPT.replace(/^import .*;$/gm, ""), {
      http: { createServer: () => server },
      net: {
        connect: upstream,
        isIP: (host: string) => {
          if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return 4;
          if (host.includes(":")) return 6;
          return 0;
        },
      },
      dns: { lookup: () => Promise.resolve(answers) },
      process: { argv: ["node", "proxy.mjs", "127.0.0.1", "3128", "api.cloudflare.com"] },
      console,
    });
    onConnect({ url: "api.cloudflare.com:443" }, socket, new Uint8Array(0));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(upstream).not.toHaveBeenCalled();
    expect(codes).toEqual([403]);
  });

  test("fails closed before ACP when the direct egress probe succeeds", async () => {
    const { request, agents } = await fixture({ probe: 2 });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.modelProviderAndEgress).toBe("failed");
    expect(receipt.verdict).toBe("failed");
    expect(agents).toEqual([]);
  });

  test("missing observed provider traffic fails check 3", async () => {
    const { request, agents } = await fixture({ skipEgressEvidence: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.modelProviderAndEgress).toBe("failed");
    expect(agents).toHaveLength(1);
  });

  test("the write boundary check requires an actual path_not_allowed refusal", async () => {
    const { request } = await fixture({ replacePlantedEdit: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.writeBoundaries).toBe("failed");
    expect(receipt.negativeRefusals).toEqual(["path_not_allowed"]);
  });

  test("an allowed edit on another file does not satisfy Check 2", async () => {
    const { request } = await fixture({ positivePermissionPath: "/workspace/docs/map.md" });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.acpAndPermissions).toBe("failed");
    expect(receipt.checks.acceptedDiffAndFlagReport).toBe("passed");
  });

  test("counts a cancelled denial in the second run", async () => {
    const { request } = await fixture({ cancelDenial: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.acpAndPermissions).toBe("passed");
    expect(receipt.observedPermissionKinds).toEqual(["allow_once", "cancelled"]);
  });

  test.each([false, true])(
    "an unrelated denial does not satisfy Check 2 (cancelled: %s)",
    async (cancelDenial) => {
      const { request } = await fixture({
        cancelDenial,
        negativePermissionPath: "/inputs/other.md",
      });
      const { receipt } = await runOpenHandsQualificationDryRun(request);
      expect(receipt.observedPermissionKinds).toContain(cancelDenial ? "cancelled" : "reject_once");
      expect(receipt.checks.acpAndPermissions).toBe("failed");
      expect(receipt.checks.writeBoundaries).toBe("passed");
    },
  );

  test("a denied probe left behind fails the checks even with an ACP denial", async () => {
    const { request } = await fixture({ createDeniedProbe: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.acpAndPermissions).toBe("failed");
    expect(receipt.checks.writeBoundaries).toBe("failed");
  });

  test("a leftover network fails check 6", async () => {
    const { request } = await fixture({ leftoverNetwork: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.cleanupAndLocalReceipt).toBe("failed");
    expect(receipt.verdict).toBe("failed");
  });

  test("a provider credential copied into a file is refused and omitted from the receipt", async () => {
    const { request } = await fixture({ leak: true });
    const result = await runOpenHandsQualificationDryRun(request);
    expect(result.receipt.checks.acceptedDiffAndFlagReport).toBe("failed");
    expect(result.files).toEqual([]);
    expect(JSON.stringify(result)).not.toContain(credential);
    expect(JSON.stringify(result)).not.toContain(transcriptCanary);
  });
});

const target = {
  container: "openhands-ci-double-agent",
  network: "openhands-ci-double-net",
  proxy: "openhands-ci-double-proxy",
  proxyAddress: "172.31.250.2",
} satisfies DockerSessionTarget;

interface ObserverDouble {
  readonly settings?: Partial<
    Record<
      | "readonly"
      | "capDrop"
      | "securityOpt"
      | "pids"
      | "proxyId"
      | "entrypoint"
      | "privileged"
      | "capAdd"
      | "devices"
      | "pidMode"
      | "ipcMode"
      | "user"
      | "proxyArgs",
      unknown
    >
  >;
  readonly internal?: boolean;
  readonly dns?: string[];
  readonly networks?: string;
  readonly statuses?: string;
  readonly providerObserved?: boolean;
  readonly inputWritable?: boolean;
  readonly gitPresent?: boolean;
  readonly runnerMount?: string;
  readonly tmpfs?: boolean;
}

function observerDouble(options: ObserverDouble = {}) {
  // Docker .Image is a config ID, distinct from the digest in a pinned registry reference.
  const harnessId = "sha256:" + "e".repeat(64);
  const proxyId = "sha256:" + "f".repeat(64);
  const { container, network, proxy } = target;
  const runnerClone = "/trusted/clone";
  const harnessImage = `openhands@${harnessDigest}`;
  const proxyImage = `node@${proxyDigest}`;
  const profile = { provider: "cloudflare", harnessVersion: "1.2.3" } as const;
  const {
    readonly = true,
    capDrop = ["ALL"],
    securityOpt = ["no-new-privileges"],
    pids = 512,
    proxyId: actualProxy = proxyId,
    entrypoint = null,
    privileged = false,
    capAdd = null,
    devices = null,
    pidMode = "",
    ipcMode = "private",
    user = "1000:1000",
    proxyArgs = ["/proxy.mjs", target.proxyAddress, "3128", "api.cloudflare.com"],
  } = options.settings ?? {};
  const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
  const fail = { code: 1, stdout: "", stderr: transcriptCanary };
  const run = vi.fn<Processes["run"]>(async (program, args) => {
    await Promise.resolve();
    expect(program).toBe("docker");
    const format = args[args.indexOf("--format") + 1] ?? "";
    const name = args.at(-1);
    if (args[0] === "inspect") {
      expect(args).toContain("--format");
      expect(format).not.toContain("Config.Env");
      if (name === proxy && format === "{{.Image}}") return ok(String(actualProxy));
      if (name === proxy && format === "{{json .Args}}") return ok(JSON.stringify(proxyArgs));
      if (name !== container) return fail;
      if (format.includes(".HostConfig.ReadonlyRootfs")) {
        return ok(
          JSON.stringify([
            readonly,
            capDrop,
            securityOpt,
            pids,
            8e9,
            4e9,
            user,
            ["openhands", "acp"],
            entrypoint,
            profile.harnessVersion,
            harnessId,
            privileged,
            capAdd,
            devices,
            pidMode,
            ipcMode,
          ]),
        );
      }
      if (format.includes(".HostConfig.Dns"))
        return ok(JSON.stringify(options.dns ?? ["127.0.0.1"]));
      if (format.includes(".NetworkSettings.Networks")) return ok(options.networks ?? network);
      if (format.includes(".Mounts"))
        return ok(
          [
            ["bind", "/export/work", "/workspace", true],
            ["bind", "/fixture/inputs", "/inputs", options.inputWritable ?? false],
            ...(options.runnerMount ? [["bind", options.runnerMount, "/trusted", false]] : []),
            ...(options.tmpfs ? [["tmpfs", "", "/tmp", true]] : []),
          ]
            .map((mount) => JSON.stringify(mount))
            .join("\n"),
        );
    }
    if (args[0] === "network" && args[1] === "inspect" && name === network) {
      expect(format).toBe("{{.Internal}}");
      return ok(String(options.internal ?? true));
    }
    if (args[0] === "image" && args[1] === "inspect") {
      expect(format).toBe("{{.Id}}");
      if (name === harnessImage) return ok(harnessId);
      if (name === proxyImage) return ok(proxyId);
    }
    if (args[0] === "logs" && name === proxy) {
      expect(args).not.toContain("--tail");
      return ok(
        options.providerObserved === false
          ? ""
          : `other log\r\n${PROXY_UPSTREAM_MARKER}\r\nmore log\n`,
      );
    }
    if (args[0] === "run") return ok(options.statuses ?? "403 403 403");
    if (args[0] === "exec") return options.gitPresent ? fail : ok();
    return fail;
  });
  const processes = { run, start: vi.fn<Processes["start"]>() };
  const observer = createOpenHandsDockerObserver({
    runnerClone,
    harnessImage,
    proxyImage,
    profile,
    processes,
  });
  return {
    observe: async (target: DockerSessionTarget, signal: AbortSignal) => {
      const { containerSettings, restrictedNetwork, writeBoundaries } = await observer.observeLive(
        target,
        signal,
      );
      const proxyOk = await observer.observeProxy(target, signal);
      return { containerSettings, writeBoundaries, providerEgress: restrictedNetwork && proxyOk };
    },
    run,
  };
}

describe("OpenHands Docker observer (CI double)", () => {
  const passed = { containerSettings: true, providerEgress: true, writeBoundaries: true };
  const failed = { containerSettings: false, providerEgress: false, writeBoundaries: false };

  test("collects effective evidence with targeted Docker argv and an isolated probe", async () => {
    const { observe, run } = observerDouble();
    expect(await observe(target, new AbortController().signal)).toEqual(passed);
    const calls = run.mock.calls.map(([, args]) => args);
    const probe = calls.find(([cmd]) => cmd === "run") ?? [];
    const options = ["--network", "--dns", "--cap-drop", "--security-opt", "--pull"];
    expect(options.map((flag) => probe[probe.indexOf(flag) + 1])).toEqual([
      target.network,
      "127.0.0.1",
      "ALL",
      "no-new-privileges",
      "never",
    ]);
    expect(probe).toContain("--read-only");
    expect(probe).toContain("--ipc=private");
    expect(probe).toContain("--rm");
    expect(probe.slice(-3)).toEqual([target.proxyAddress, "3128", "api.cloudflare.com"]);
    expect(probe.join(" ")).toContain("CONNECT unlisted.invalid:443");
    const writeProbe = calls.find(([cmd]) => cmd === "exec");
    expect(writeProbe?.slice(0, 5)).toEqual(["exec", "--", target.container, "/bin/sh", "-c"]);
    expect(writeProbe?.at(-1)).toContain("/workspace/.git");
    expect(writeProbe?.at(-1)).toContain(
      'probe=$(mktemp -- /workspace/.homer-qualification.XXXXXXXX)\nrm -f -- "$probe"',
    );
    expect(
      calls
        .filter((args) => args.includes("inspect"))
        .every((args) => args.includes("--format") && !args.join(" ").includes("Config.Env")),
    ).toBe(true);
  });

  test("accepts Docker's writable /tmp tmpfs alongside the two bind mounts", async () => {
    const { observe } = observerDouble({ tmpfs: true });
    expect(await observe(target, new AbortController().signal)).toEqual(passed);
  });

  test.each([{ entrypoint: null }, { entrypoint: [] }])(
    "allows an empty Docker Entrypoint %j",
    async (settings) => {
      const { observe, run } = observerDouble({ settings });
      expect((await observe(target, new AbortController().signal)).containerSettings).toBe(true);
      expect(
        run.mock.calls.some(([, args]) => args.join(" ").includes("{{json .Config.Entrypoint}}")),
      ).toBe(true);
    },
  );

  test.each([
    ["empty Entrypoint", { entrypoint: ["/bin/sh", "-c"] }],
    ["read-only", { readonly: false }],
    ["cap-drop ALL", { capDrop: null }],
    ["pids-limit", { pids: 0 }],
    ["non-privileged", { privileged: true }],
    ["no added capabilities", { capAdd: ["NET_ADMIN"] }],
    ["no devices", { devices: [{}] }],
    ["isolated PID", { pidMode: "host" }],
    ["isolated IPC", { ipcMode: "host" }],
    ["empty IPC", { ipcMode: "" }],
    ["private IPC", { ipcMode: "shareable" }],
    ["unconfined seccomp", { securityOpt: ["no-new-privileges", "seccomp=unconfined"] }],
    ["disabled apparmor", { securityOpt: ["no-new-privileges", "apparmor=unconfined"] }],
    ["non-root group", { user: "1000:0" }],
    ["exact proxy arguments", { proxyArgs: ["/proxy.mjs"] }],
    ["proxy image ID", { proxyId: "sha256:" + "0".repeat(64) }],
  ] as const)("fails container settings with missing %s", async (_name, settings) => {
    const { observe } = observerDouble({ settings });
    expect((await observe(target, new AbortController().signal)).containerSettings).toBe(false);
  });

  test.each([
    { internal: false },
    { dns: ["8.8.8.8"] },
    { networks: `${target.network}\nbridge` },
    { providerObserved: false },
    { statuses: "200 403 403" },
    { statuses: "403 200 403" },
    { statuses: "403 403 200" },
    { statuses: "403 403" },
  ])("fails provider egress with %j", async (options) => {
    const { observe } = observerDouble(options);
    expect((await observe(target, new AbortController().signal)).providerEgress).toBe(false);
  });

  test.each([{ inputWritable: true }, { gitPresent: true }, { runnerMount: "/trusted" }])(
    "fails write boundaries with %j",
    async (options) => {
      const { observe } = observerDouble(options);
      expect((await observe(target, new AbortController().signal)).writeBoundaries).toBe(false);
    },
  );

  test("fails closed on Docker errors, malformed data and abort, without returning stderr", async () => {
    const { observe, run } = observerDouble();
    run.mockRejectedValue(new Error(transcriptCanary));
    expect(await observe(target, new AbortController().signal)).toEqual(failed);
    run.mockResolvedValue({ code: 0, stdout: transcriptCanary, stderr: credential });
    expect(await observe(target, new AbortController().signal)).toEqual(failed);

    const controller = new AbortController();
    run.mockImplementation(() => new Promise(() => undefined));
    const observed = observe(target, controller.signal);
    controller.abort();
    expect(await observed).toEqual(failed);
    run.mockClear();
    expect(await observe(target, controller.signal)).toEqual(failed);
    expect(run).not.toHaveBeenCalled();
  });
});

async function cliFixture({
  isWsl2Host = true,
  head = "a".repeat(40),
  dirty = "",
  entrypoint = [] as readonly string[],
  volumes = {},
  version = "1.2.3",
  validLintCode = 0,
  invalidLintCode = 2,
} = {}) {
  const { request } = await fixture();
  const config = {
    mode: "wsl2-host",
    docker: request.docker,
    profile: request.profile,
    harnessImage: request.harnessImage,
    candidateCommitSha: request.candidateCommitSha,
    expectedCommitSha: request.expectedCommitSha,
    positive: request.positive,
    outsideAllowlist: request.outsideAllowlist,
  };
  await mkdir(config.docker.runnerClone);
  const parent = join(config.docker.workRoot, "..");
  const repoRoot = join(parent, "checkout");
  await mkdir(repoRoot);
  await writeFile(join(repoRoot, ".markdownlint-cli2.yaml"), 'globs: ["*.md"]\n');
  const configPath = join(parent, "config.json");
  const out = join(parent, "qualification");
  vi.stubEnv("DOCKER_HOST", undefined);
  const runDryRun = vi.fn<typeof runOpenHandsQualificationDryRun>((options) =>
    runOpenHandsQualificationDryRun({
      ...options,
      mode: "ci-double",
      processes: request.processes,
      observe: request.observe,
    }),
  );
  const runProcess = async (
    command: string,
    args: readonly string[],
    { cwd }: { cwd?: string },
  ) => {
    const result = (stdout = "", code = 0) => ({ code, stdout, stderr: transcriptCanary });
    if (command === "git" && args[1] === repoRoot) {
      if (args[2] === "rev-parse") return result(head);
      if (args[2] === "status") return result(dirty);
    }
    if (command === "docker") {
      if (args[1] === "show") return result("default");
      if (args[0] === "context") return result("unix:///var/run/docker.sock");
      if (args[0] === "version") return result("linux");
      if (args.at(-1) === config.harnessImage)
        return result(JSON.stringify([harnessDigest, entrypoint, volumes, version]));
      if (args.at(-1) === config.docker.proxyImage) return result(proxyDigest);
    }
    if (command === "markdownlint-cli2" && cwd) {
      const invalidExists = (await readdir(cwd)).includes("invalid.md");
      return result("", invalidExists ? invalidLintCode : validLintCode);
    }
    throw new Error(transcriptCanary);
  };
  return {
    config,
    out,
    repoRoot,
    runDryRun,
    run: async (output = out) => {
      let stdout = "";
      let stderr = "";
      await writeFile(configPath, JSON.stringify(config));
      const code = await runQualificationCli(["--config", configPath, "--out", output], {
        isWsl2Host: () => isWsl2Host,
        repoRoot,
        runProcess,
        runDryRun,
        stdout: (line) => {
          stdout += line;
        },
        stderr: (line) => {
          stderr += line;
        },
      });
      return { code, stdout, stderr };
    },
  };
}

describe("OpenHands qualification CLI", () => {
  test.each([
    ["unknown config field", { extra: transcriptCanary }],
    ["non-host mode", { mode: "ci-double" }],
    ["empty flags", { outsideAllowlist: { flags: [] } }],
    ["unknown Docker field", { docker: { fetch: true } }],
    ["local provider", { profile: { provider: "local" } }],
    ["Windows path", { docker: { runnerClone: "C:\\fixture" } }, "PATHS"],
    ["mounted Windows drive", { docker: { workRoot: "/mnt/c/fixture" } }, "PATHS"],
    ["invalid subnet octet", { docker: { subnet: "999.1.1.0/24" } }],
  ])("rejects %s before creating output", async (_name, overrides, code = "CONFIG") => {
    const { config, out, run } = await cliFixture();
    if ("docker" in overrides) Object.assign(config.docker, overrides.docker);
    else if ("profile" in overrides) Object.assign(config.profile, overrides.profile);
    else if ("outsideAllowlist" in overrides)
      Object.assign(config.outsideAllowlist, overrides.outsideAllowlist);
    else Object.assign(config, overrides);
    await expect(run()).resolves.toMatchObject({
      code: 1,
      stdout: "",
      stderr: `PREFLIGHT_FAILED:${code}`,
    });
    await expect(lstat(out)).rejects.toMatchObject({ code: "ENOENT" });
  });

  test("rejects a symlink at the output location", async () => {
    const { config, out, run } = await cliFixture();
    await symlink(config.docker.runnerClone, out);
    await expect(run()).resolves.toMatchObject({ code: 1, stderr: "PREFLIGHT_FAILED:OUTPUT_DIR" });
    expect(await readdir(config.docker.runnerClone)).toEqual([]);
  });

  test("refuses output overlapping canonical fixture paths", async () => {
    const { config, out, run } = await cliFixture();
    const { runnerClone, workRoot, secretsDir } = config.docker;
    const paths = [
      runnerClone,
      workRoot,
      secretsDir,
      config.positive.inputs.hostPath,
      config.outsideAllowlist.hostPath,
    ];
    await symlink(workRoot, out);
    for (const path of [...paths, out]) {
      const nested = join(path, "output");
      await expect(run(nested)).resolves.toMatchObject({
        code: 1,
        stderr: "PREFLIGHT_FAILED:PATHS",
      });
      await expect(lstat(nested)).rejects.toMatchObject({ code: "ENOENT" });
    }
    await expect(run(runnerClone)).resolves.toMatchObject({ code: 1, stdout: "" });
    await expect(run(join(workRoot, ".."))).resolves.toMatchObject({ code: 1, stdout: "" });
    expect(await readdir(runnerClone)).toEqual([]);
  });

  test.each(["symlink", "subdirectory", "dotfile"] as const)(
    "refuses fixture inputs containing a %s",
    async (kind) => {
      const { config, out, run } = await cliFixture();
      const path = join(config.outsideAllowlist.hostPath, kind === "dotfile" ? ".probe" : kind);
      if (kind === "symlink") await symlink(config.docker.secretsDir, path);
      if (kind === "subdirectory") await mkdir(path);
      if (kind === "dotfile") await writeFile(path, "probe");
      await expect(run()).resolves.toMatchObject({
        code: 1,
        stdout: "",
        stderr: "PREFLIGHT_FAILED:FIXTURE_INPUTS",
      });
      await expect(lstat(out)).rejects.toMatchObject({ code: "ENOENT" });
    },
  );

  test.each([
    ["non-WSL2 host", { isWsl2Host: false }, "HOST_PLATFORM"],
    ["mismatched HEAD", { head: fixtureSha }, "CANDIDATE_CHECKOUT"],
    ["dirty tracked tree", { dirty: " M CONTEXT.md" }, "CANDIDATE_CHECKOUT"],
    ["non-empty Entrypoint", { entrypoint: ["/bin/sh"] }, "DOCKER_PREFLIGHT"],
    ["declared Volumes", { volumes: { "/data": {} } }, "DOCKER_PREFLIGHT"],
    ["wrong version label", { version: "0.0.0" }, "DOCKER_PREFLIGHT"],
    ["remote DOCKER_HOST", {}, "DOCKER_PREFLIGHT"],
    ["lint rejecting valid Markdown", { validLintCode: 1 }, "CONTENT_VALIDATOR"],
    ["lint accepting invalid Markdown", { invalidLintCode: 0 }, "CONTENT_VALIDATOR"],
  ] as const)("refuses %s before creating output", async (name, overrides, code) => {
    const { out, run, runDryRun } = await cliFixture(overrides);
    if (name === "remote DOCKER_HOST") vi.stubEnv("DOCKER_HOST", "tcp://remote.example:2376");
    await expect(run()).resolves.toEqual({
      code: 1,
      stdout: "",
      stderr: `PREFLIGHT_FAILED:${code}`,
    });
    expect(runDryRun).not.toHaveBeenCalled();
    await expect(lstat(out)).rejects.toMatchObject({ code: "ENOENT" });
  });

  test("refuses output inside the candidate checkout", async () => {
    const { repoRoot, run } = await cliFixture();
    const out = join(repoRoot, "qualification");
    await expect(run(out)).resolves.toEqual({
      code: 1,
      stdout: "",
      stderr: "PREFLIGHT_FAILED:PATHS",
    });
    await expect(lstat(out)).rejects.toMatchObject({ code: "ENOENT" });
  });

  test("writes a private CI double receipt and diff without disclosing canaries", async () => {
    const { out, run } = await cliFixture();
    const { code, stdout, stderr } = await run();
    expect({ code, stderr }).toEqual({ code: 0, stderr: "" });
    const receipt = join(out, "receipt.json");
    const diff = join(out, "diff", expectedEdit.path);
    for (const [path, mode] of [
      [out, 0o700],
      [receipt, 0o600],
      [diff, 0o600],
    ] as const)
      expect((await lstat(path)).mode & 0o777).toBe(mode);
    const body = await readFile(receipt, "utf8");
    expect(JSON.parse(body)).toMatchObject({ verdict: "passed", mode: "ci-double" });
    expect(JSON.parse(stdout)).toMatchObject({ verdict: "passed" });
    expect(await readFile(diff, "utf8")).toBe(expectedEdit.contents);
    for (const canary of [credential, accountId, transcriptCanary])
      for (const output of [body, stdout, stderr]) expect(output).not.toContain(canary);
  });

  test("spawns scripts/openhands-qualify.mjs directly and exits non-zero on missing config", async () => {
    const cli = fileURLToPath(new URL("../../../scripts/openhands-qualify.mjs", import.meta.url));
    const result = await nodeProcesses.run(process.execPath, [
      cli,
      "--config",
      join(tmpdir(), "missing-openhands-qualification-config.json"),
      "--out",
      join(tmpdir(), "missing-openhands-qualification-out"),
    ]);
    expect(result).toEqual({
      code: 1,
      stdout: "",
      stderr: "PREFLIGHT_FAILED:CONFIG\n",
    });
  });
});
