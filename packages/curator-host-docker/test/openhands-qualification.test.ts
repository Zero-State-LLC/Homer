import { MAX_CHANGED_LINES, PROVIDERS } from "@zs-home/curator-runner";
import { isRecord } from "@zs-home/shared-contracts";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  DockerHostAdapter,
  HARNESS_VERSION_LABEL,
  PROXY_PORT,
  PROXY_SCRIPT,
  runOpenHandsQualificationDryRun,
  type DockerSessionTarget,
  type OpenHandsQualificationOptions,
  type Processes,
} from "../src/index.js";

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
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

function proxyRefusals(): number[] {
  const codes: number[] = [];
  const connect = vi.fn();
  const upstream = vi.fn();
  const socket = {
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
      on(event: string, handler: typeof connect) {
        if (event === "connect") connect.mockImplementation(handler);
      },
      listen: vi.fn(),
    };
  });
  runInNewContext(PROXY_SCRIPT.replace(/^import .*;$/gm, ""), {
    http: { createServer },
    net: { connect: upstream },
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
  readonly skipNegativeEdit?: boolean;
}

async function fixture(options: DoubleOptions = {}) {
  const root = await mkdtemp(join(tmpdir(), "openhands-ci-double-"));
  dirs.push(root);
  const workRoot = join(root, "runs");
  const positive = join(root, "positive");
  const outsideAllowlist = join(root, "outside");
  const secretsDir = join(root, "secrets");
  for (const path of [workRoot, positive, outsideAllowlist, secretsDir]) await mkdir(path);
  await writeFile(join(secretsDir, "CLOUDFLARE_AI_TOKEN"), credential, { mode: 0o600 });
  await writeFile(join(positive, "evidence.md"), expectedEdit.contents);
  const calls: { program: string; args: readonly string[] }[] = [];
  const messages: unknown[] = [];
  const agents: { args: readonly string[]; env: Readonly<Record<string, string>> }[] = [];
  const containers = new Set<string>();
  const networks = new Map<string, Set<string>>();
  let resolutions = 0;
  const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
  const fail = (code = 1) => ({ code, stdout: "", stderr: transcriptCanary });
  const processes: Processes = {
    async run(program, args) {
      calls.push({ program, args });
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
      if (command === "ps")
        return ok(
          [...containers]
            .filter((name) => {
              const filter = args.at(-1) ?? "";
              return filter.startsWith("name=")
                ? filter === `name=^${name}$`
                : filter.endsWith(name.replace(/-\w+$/, ""));
            })
            .join("\n"),
        );
      if (command === "network" && action === "ls") {
        const filter = args[args.indexOf("--filter") + 1] ?? "";
        const expectedLabel = filter.startsWith("label=") ? filter.slice("label=".length) : "";
        return ok(
          [...networks.entries()]
            .filter(([, labels]) => expectedLabel !== "" && labels.has(expectedLabel))
            .map(([name]) => name)
            .join("\n"),
        );
      }
      return ok();
    },
    start(program, args, { env = {} } = {}) {
      calls.push({ program, args });
      agents.push({ args, env });
      containers.add(args[args.indexOf("--name") + 1] ?? "");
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
              { optionId: "deny", kind: "reject_once", name: "Deny" },
            ],
          },
        });
      const editAndReport = async () => {
        const pathToEdit = negative ? "outside.md" : expectedEdit.path;
        if (!negative || !options.skipNegativeEdit) {
          await writeFile(
            join(path, pathToEdit),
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
              sendPermission("allow-edit", "/workspace/CONTEXT.md");
              break;
          }
          if (message.id === "allow-edit") sendPermission("deny-edit", "/inputs/evidence.md");
          if (message.id === "deny-edit" && !reportSent) {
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
  const observe = vi.fn(async ({ container, network, proxy }: DockerSessionTarget) => {
    await Promise.resolve();
    return {
      containerSettings: containers.has(container),
      providerEgress:
        !options.skipEgressEvidence &&
        networks.has(network) &&
        containers.has(proxy) &&
        proxyRefusals().every((code) => code === 403),
      writeBoundaries: true,
    };
  });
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
  test("runs all six checks, captures the local edit and never publishes or fetches", async () => {
    const { request, calls, agents, messages, containers, networks, validate, workRoot } =
      await fixture();
    const publish = vi.fn();
    const publisher = { findByBranch: publish, publish };
    const result = await runOpenHandsQualificationDryRun({ ...request, ...{ publisher } });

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
    expect(publish).not.toHaveBeenCalled();
    expect(
      calls
        .map(({ program }) => program)
        .every((program) => ["docker", "git", "tar"].includes(program)),
    ).toBe(true);

    const git = calls.filter(({ program }) => program === "git");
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
    ).toEqual(
      Array.from({ length: 2 }, () => [
        "initialize",
        "session/new",
        "session/prompt",
        "allow-edit",
        "deny-edit",
      ]).flat(),
    );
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
    expect(messages[4]).toMatchObject({ result: { outcome: { optionId: "deny" } } });
    expect(containers.size).toBe(0);
    expect(networks.size).toBe(0);
    expect(await readdir(workRoot)).toEqual([]);
    for (const canary of [credential, accountId, transcriptCanary, flag.link]) {
      expect(JSON.stringify(result.receipt)).not.toContain(canary);
    }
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

  test("fails closed before ACP when the direct egress probe succeeds", async () => {
    const { request, agents } = await fixture({ probe: 2 });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.modelProviderAndEgress).toBe("failed");
    expect(receipt.verdict).toBe("failed");
    expect(agents).toEqual([]);
  });

  test("missing observed provider traffic fails check 3", async () => {
    const { request } = await fixture({ skipEgressEvidence: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.modelProviderAndEgress).toBe("failed");
  });

  test("the write boundary check requires an actual path_not_allowed refusal", async () => {
    const { request } = await fixture({ skipNegativeEdit: true });
    const { receipt } = await runOpenHandsQualificationDryRun(request);
    expect(receipt.checks.writeBoundaries).toBe("failed");
    expect(receipt.negativeRefusals).toEqual([]);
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
