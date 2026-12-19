import {
  CURATOR_INSTRUCTIONS,
  PROVIDERS,
  decidePermission,
  type SessionSpec,
} from "@zs-home/curator-runner";
import { lstat, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import {
  DockerHostAdapter,
  curatorPrompt,
  providerBaseUrl,
  type DockerHostConfig,
  type InteractiveProcess,
  type ProcessResult,
  type Processes,
  type RunOptions,
} from "../src/index.js";

const digest = "@sha256:" + "a".repeat(64);
const accountId = "0123456789abcdef0123456789abcdef";
const made: string[] = [];

afterEach(async () => {
  for (const dir of made.splice(0)) await rm(dir, { recursive: true, force: true });
});

async function folders() {
  const root = await mkdtemp(join(tmpdir(), "curator-docker-"));
  made.push(root);
  const secretsDir = join(root, "secrets");
  const workRoot = join(root, "runs");
  const inputs = join(root, "inputs");
  for (const dir of [secretsDir, workRoot, inputs]) await mkdir(dir);
  await writeFile(join(secretsDir, "CLOUDFLARE_AI_TOKEN"), "cf-test-value\n", { mode: 0o600 });
  await writeFile(join(secretsDir, "not a name"), "x");
  return { root, secretsDir, workRoot, inputs };
}

function config(dirs: { root: string; secretsDir: string; workRoot: string }): DockerHostConfig {
  return {
    hostId: "curator-1",
    runnerClone: join(dirs.root, "clone"),
    workRoot: dirs.workRoot,
    secretsDir: dirs.secretsDir,
    proxyImage: "node" + digest,
    harnesses: { hermes: { image: "homer/hermes" + digest, command: ["hermes", "acp"] } },
    cloudflareAccountId: accountId,
    user: { uid: 1000, gid: 1000 },
    fetch: false,
  };
}

interface Call {
  command: string;
  args: readonly string[];
  env: Readonly<Record<string, string>>;
}

/** Fake docker, git and tar. `tar` writes the exported files; the agent speaks ACP. */
function fakeProcesses(
  options: { probe?: number; leftover?: string; op?: Record<string, string> | "missing" } = {},
) {
  const calls: Call[] = [];
  const agentReceived: string[] = [];
  const processes: Processes = {
    async run(command, args, runOptions: RunOptions = {}): Promise<ProcessResult> {
      calls.push({ command, args, env: runOptions.env ?? {} });
      const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
      if (command === "op") {
        if (options.op === undefined || options.op === "missing") throw new Error("ENOENT");
        if (args[0] === "--version") return ok("2.41.1\n");
        const value = options.op[args[1] ?? ""];
        return value === undefined
          ? { code: 1, stdout: "", stderr: "[ERROR] item not found: secret detail" }
          : ok(value + "\n");
      }
      if (command === "git" && args.includes("rev-parse")) return ok("b".repeat(40) + "\n");
      if (command === "git" && args.includes("archive")) {
        await writeFile(args[args.indexOf("-o") + 1] ?? "", "tar");
        return ok();
      }
      if (command === "tar") {
        const target = args[args.indexOf("-C") + 1] ?? "";
        await writeFile(join(target, "CONTEXT.md"), "# Glossary\n");
        return ok();
      }
      if (args[0] === "version") return ok("29.1.0\n");
      if (args[0] === "image" && args.includes("--format")) return ok("0.15.2\n");
      if (args[0] === "run" && args.includes("/probe.mjs")) {
        return { code: options.probe ?? 0, stdout: "", stderr: "" };
      }
      if (args[0] === "ps") return ok(options.leftover ?? "");
      if (args[0] === "network" && args[1] === "inspect")
        return { code: 1, stdout: "", stderr: "" };
      return ok();
    },
    start(command, args, runOptions: RunOptions = {}): InteractiveProcess {
      calls.push({ command, args, env: runOptions.env ?? {} });
      let stdout: (chunk: string) => void = () => undefined;
      let exit: (code: number) => void = () => undefined;
      const exited = new Promise<number>((resolve) => {
        exit = resolve;
      });
      const send = (body: unknown) => queueMicrotask(() => stdout(JSON.stringify(body) + "\n"));
      return {
        write(chunk) {
          agentReceived.push(chunk);
          const message = JSON.parse(chunk) as { id?: number; method?: string };
          if (message.method === "initialize") {
            send({ jsonrpc: "2.0", id: message.id, result: { protocolVersion: 1 } });
          } else if (message.method === "session/new") {
            send({ jsonrpc: "2.0", id: message.id, result: { sessionId: "s1" } });
          } else if (message.method === "session/prompt") {
            send({
              jsonrpc: "2.0",
              method: "session/update",
              params: {
                sessionId: "s1",
                update: {
                  sessionUpdate: "agent_message_chunk",
                  content: { type: "text", text: "Report" },
                },
              },
            });
            send({ jsonrpc: "2.0", id: message.id, result: { stopReason: "end_turn" } });
          }
        },
        endInput: () => undefined,
        onStdout(listener) {
          stdout = listener;
        },
        exited,
        kill: () => exit(137),
      };
    },
  };
  return { processes, calls, agentReceived };
}

const profile = {
  revision: 3,
  harness: "hermes",
  harnessVersion: "0.15.2",
  provider: "cloudflare" as const,
  model: "@cf/example/model",
  host: "curator-1",
  permissionPolicy: "curator-default" as const,
};

function sessionSpec(workspace: SessionSpec["workspace"], hostPath: string): SessionSpec {
  return {
    workspace,
    inputs: { hostPath, flags: [] },
    profile,
    provider: PROVIDERS.cloudflare,
    instructions: CURATOR_INSTRUCTIONS,
    maxDurationMs: 60_000,
    decide: () => ({ outcome: { outcome: "cancelled" } }),
  };
}

describe("configuration", () => {
  test("unpinned images, Windows drives, root and bad subnets are refused", async () => {
    const dirs = await folders();
    const good = config(dirs);
    expect(() => new DockerHostAdapter({ ...good, proxyImage: "node:22" })).toThrow(TypeError);
    expect(() => new DockerHostAdapter({ ...good, workRoot: "/mnt/c/curator" })).toThrow(TypeError);
    expect(() => new DockerHostAdapter({ ...good, user: { uid: 0, gid: 0 } })).toThrow(TypeError);
    expect(() => new DockerHostAdapter({ ...good, subnet: "10.0.0.0/16" })).toThrow(TypeError);
    expect(() => new DockerHostAdapter(good, fakeProcesses().processes)).not.toThrow();
  });

  test("Cloudflare needs an account id; Anthropic uses the harness default", () => {
    expect(providerBaseUrl(PROVIDERS.cloudflare, accountId)).toBe(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
    );
    expect(() => providerBaseUrl(PROVIDERS.cloudflare, "x")).toThrow();
    expect(() => providerBaseUrl(PROVIDERS.cloudflare, null)).toThrow();
    expect(providerBaseUrl(PROVIDERS.anthropic, null)).toBeNull();
  });

  test("1Password settings must be credential names and op:// references", async () => {
    const dirs = await folders();
    const good = config(dirs);
    const bad = [
      { ...good, onePassword: { "not a name": "op://Curator/Cloudflare/token" } },
      { ...good, onePassword: { CLOUDFLARE_AI_TOKEN: "plain-token-value" } },
      { ...good, cloudflareAccountId: "not-an-id" },
    ];
    for (const settings of bad) expect(() => new DockerHostAdapter(settings)).toThrow(TypeError);
    expect(
      () => new DockerHostAdapter({ ...good, cloudflareAccountId: "op://Curator/Cloudflare/id" }),
    ).not.toThrow();
  });
});

describe("the Docker host adapter", () => {
  test("describes the host with credential names only", async () => {
    const dirs = await folders();
    const adapter = new DockerHostAdapter(config(dirs), fakeProcesses().processes);
    const description = await adapter.describe();
    expect(description).toMatchObject({
      hostId: "curator-1",
      container: { runtime: "docker 29.1.0", egressAllowlist: true },
      gpu: "none",
      localEndpoints: [],
      harnesses: { hermes: "0.15.2" },
      credentials: ["CLOUDFLARE_AI_TOKEN"],
    });
    expect(JSON.stringify(description)).not.toContain("cf-test-value");
  });

  test("runs a session in a locked-down container behind the proxy, then stops it", async () => {
    const dirs = await folders();
    const fake = fakeProcesses();
    const adapter = new DockerHostAdapter(config(dirs), fake.processes);
    const workspace = await adapter.exportTree();
    expect(workspace).toMatchObject({ root: "/workspace", inputsRoot: "/inputs" });
    const spec: SessionSpec = {
      workspace,
      inputs: {
        hostPath: dirs.inputs,
        flags: [
          { eventKey: "buzz:knowledge.flagged:e1", link: "buzz://message?id=e1", complete: true },
        ],
      },
      profile,
      provider: PROVIDERS.cloudflare,
      instructions: CURATOR_INSTRUCTIONS,
      maxDurationMs: 60_000,
      decide: (request) =>
        decidePermission(request, { workspace: "/workspace", inputs: "/inputs" }),
    };
    const previousUmask = process.umask(0o077);
    try {
      expect(await adapter.runSession(spec)).toEqual({ outcome: "completed", report: "Report" });
    } finally {
      process.umask(previousUmask);
    }

    const docker = fake.calls.filter((c) => c.command === "docker");
    const network = docker.find((c) => c.args[0] === "network" && c.args[1] === "create");
    expect(network?.args).toContain("--internal");
    const proxy = docker.find((c) => c.args[0] === "create");
    expect(proxy?.args.slice(-3)).toEqual(["172.31.250.2", "3128", "api.cloudflare.com"]);
    const probeIndex = docker.findIndex((c) => c.args.includes("/probe.mjs"));
    const agentIndex = docker.findIndex((c) => c.args[0] === "run" && c.args.includes("-i"));
    expect(probeIndex).toBeGreaterThan(-1);
    expect(agentIndex).toBeGreaterThan(probeIndex);

    const agent = docker[agentIndex];
    const args = agent?.args ?? [];
    for (const container of [agent, proxy, docker[probeIndex]]) {
      expect(container?.args).toContain("--ipc=private");
    }
    for (const flag of ["--read-only", "--cap-drop", "ALL", "no-new-privileges", "1000:1000"]) {
      expect(args).toContain(flag);
    }
    expect(args).toContain(`type=bind,src=${dirs.inputs},dst=/inputs,readonly`);
    expect(args).toContain("HTTPS_PROXY=http://172.31.250.2:3128");
    expect(args).toContain("CURATOR_MODEL=@cf/example/model");
    expect(args).toContain("CLOUDFLARE_AI_TOKEN");
    expect(args.join(" ")).not.toContain("cf-test-value");
    expect(agent?.env).toEqual({
      CURATOR_BASE_URL: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
      CLOUDFLARE_AI_TOKEN: "cf-test-value",
    });
    expect(args).toContain("CURATOR_BASE_URL");
    expect(args.join(" ")).not.toContain(accountId);
    expect(args.slice(-3)).toEqual(["homer/hermes" + digest, "hermes", "acp"]);

    const prompt = fake.agentReceived.find((line) => line.includes("session/prompt")) ?? "";
    expect(prompt).toContain("buzz://message?id=e1");
    const after = docker.slice(agentIndex + 1).map((c) => c.args.slice(0, 2).join(" "));
    expect(after).toEqual(["rm -f", "ps -a"]);

    // The credential the container was given is caught if the agent copies it into a file.
    const [runDir] = await readdir(dirs.workRoot);
    const runPath = join(dirs.workRoot, runDir ?? "");
    expect((await lstat(runPath)).mode & 0o777).toBe(0o700);
    for (const helper of ["proxy.mjs", "probe.mjs"]) {
      expect((await lstat(join(runPath, helper))).mode & 0o777).toBe(0o444);
    }
    await writeFile(join(dirs.workRoot, runDir ?? "", "work", "CONTEXT.md"), "cf-test-value\n");
    expect(await adapter.listChanges(workspace)).toMatchObject([
      { path: "CONTEXT.md", containsSecret: true },
    ]);
    await expect(adapter.readFile(workspace, "CONTEXT.md")).rejects.toThrow("credential");

    await adapter.cleanup(workspace);
    expect(await readdir(dirs.workRoot)).toEqual([]);
  });

  test("credentials and the account id can come from 1Password, and both are guarded", async () => {
    const dirs = await folders();
    const references = {
      token: "op://Homer Curator/Cloudflare/workers ai token",
      account: "op://Homer Curator/Cloudflare/account id",
    };
    const fake = fakeProcesses({
      op: { [references.token]: "op-token-value", [references.account]: accountId },
    });
    const adapter = new DockerHostAdapter(
      {
        hostId: "curator-1",
        runnerClone: join(dirs.root, "clone"),
        workRoot: dirs.workRoot,
        proxyImage: "node" + digest,
        harnesses: { hermes: { image: "homer/hermes" + digest, command: ["hermes", "acp"] } },
        onePassword: { CLOUDFLARE_AI_TOKEN: references.token },
        cloudflareAccountId: references.account,
        user: { uid: 1000, gid: 1000 },
        fetch: false,
      },
      fake.processes,
    );
    expect((await adapter.describe()).credentials).toEqual(["CLOUDFLARE_AI_TOKEN"]);
    const previous = process.env.OP_SERVICE_ACCOUNT_TOKEN;
    process.env.OP_SERVICE_ACCOUNT_TOKEN = "ops_test";
    const workspace = await adapter.exportTree();
    try {
      await adapter.runSession({
        workspace,
        inputs: { hostPath: dirs.inputs, flags: [] },
        profile,
        provider: PROVIDERS.cloudflare,
        instructions: "x",
        maxDurationMs: 60_000,
        decide: () => ({ outcome: { outcome: "cancelled" } }),
      });
    } finally {
      if (previous === undefined) delete process.env.OP_SERVICE_ACCOUNT_TOKEN;
      else process.env.OP_SERVICE_ACCOUNT_TOKEN = previous;
    }
    const reads = fake.calls.filter((c) => c.command === "op" && c.args[0] === "read");
    expect(reads.map((c) => c.args)).toEqual([
      ["read", references.account],
      ["read", references.token],
    ]);
    expect(reads.every((c) => c.env.OP_SERVICE_ACCOUNT_TOKEN === "ops_test")).toBe(true);
    const docker = fake.calls.filter((c) => c.command === "docker");
    expect(docker.every((c) => c.env.OP_SERVICE_ACCOUNT_TOKEN === undefined)).toBe(true);
    const agent = docker.find((c) => c.args[0] === "run" && c.args.includes("-i"));
    expect(agent?.env.CLOUDFLARE_AI_TOKEN).toBe("op-token-value");

    const [runDir] = await readdir(dirs.workRoot);
    await writeFile(join(dirs.workRoot, runDir ?? "", "work", "CONTEXT.md"), `id ${accountId}\n`);
    expect(await adapter.listChanges(workspace)).toMatchObject([{ containsSecret: true }]);
    await adapter.cleanup(workspace);
  });

  test("a failed 1Password read stops the session without its message", async () => {
    const dirs = await folders();
    const fake = fakeProcesses({ op: {} });
    const adapter = new DockerHostAdapter(
      { ...config(dirs), onePassword: { CLOUDFLARE_AI_TOKEN: "op://Homer Curator/Cloudflare/x" } },
      fake.processes,
    );
    const workspace = await adapter.exportTree();
    const session = adapter.runSession({
      workspace,
      inputs: { hostPath: dirs.inputs, flags: [] },
      profile,
      provider: PROVIDERS.cloudflare,
      instructions: "x",
      maxDurationMs: 60_000,
      decide: () => ({ outcome: { outcome: "cancelled" } }),
    });
    await expect(session).rejects.toThrow("1Password read failed");
    await session.catch((error: unknown) => {
      expect(String(error)).not.toContain("secret detail");
    });
    expect(fake.calls.some((c) => c.command === "docker" && c.args.includes("-i"))).toBe(false);
    await adapter.cleanup(workspace);
  });

  test("1Password names are not offered when the CLI is missing", async () => {
    const dirs = await folders();
    const adapter = new DockerHostAdapter(
      { ...config(dirs), onePassword: { OPENAI_API_KEY: "op://Homer Curator/OpenAI/key" } },
      fakeProcesses({ op: "missing" }).processes,
    );
    expect((await adapter.describe()).credentials).toEqual(["CLOUDFLARE_AI_TOKEN"]);
  });

  test("open egress stops the session before the harness starts", async () => {
    const dirs = await folders();
    const fake = fakeProcesses({ probe: 2 });
    const adapter = new DockerHostAdapter(config(dirs), fake.processes);
    const workspace = await adapter.exportTree();
    const spec: SessionSpec = {
      workspace,
      inputs: { hostPath: dirs.inputs, flags: [] },
      profile,
      provider: PROVIDERS.cloudflare,
      instructions: "x",
      maxDurationMs: 60_000,
      decide: () => ({ outcome: { outcome: "cancelled" } }),
    };
    await expect(adapter.runSession(spec)).rejects.toThrow("egress is not limited");
    expect(fake.calls.some((c) => c.args.includes("-i"))).toBe(false);
    await adapter.cleanup(workspace);
  });

  test("cleanup reports containers left behind, after removing the folders", async () => {
    const dirs = await folders();
    const adapter = new DockerHostAdapter(
      config(dirs),
      fakeProcesses({ leftover: "abc123\n" }).processes,
    );
    const workspace = await adapter.exportTree();
    await expect(adapter.cleanup(workspace)).rejects.toThrow("left behind");
    expect(await readdir(dirs.workRoot)).toEqual([]);
  });

  test("the prompt names every flag", () => {
    const text = curatorPrompt({
      workspace: { id: "w", root: "/workspace", inputsRoot: "/inputs" },
      inputs: {
        hostPath: "/x",
        flags: [
          { eventKey: "buzz:knowledge.flagged:a", link: "a", complete: true },
          { eventKey: "buzz:knowledge.flagged:b", link: "b", complete: false },
        ],
      },
      profile,
      provider: PROVIDERS.cloudflare,
      instructions: "Rules.",
      maxDurationMs: 1,
      decide: () => ({ outcome: { outcome: "cancelled" } }),
    });
    expect(text).toBe(
      "Rules.\n\nThe repository copy is /workspace. The inputs, read-only, are in /inputs.\nFlags:\n- a\n- b",
    );
  });

  test("sweeping leaves another Curator Run's live containers and attached network alone", async () => {
    const dirs = await folders();
    const fake = fakeProcesses();
    const adapter = new DockerHostAdapter(config(dirs), {
      ...fake.processes,
      async run(command, args, options) {
        const result = await fake.processes.run(command, args, options);
        if (command !== "docker") return result;
        if (args[0] === "ps" && args.includes("label=homer.curator.run")) {
          expect(args[args.indexOf("--format") + 1]).toContain("{{.State}}");
          const stdout = ["running", "restarting", "paused", "created", "dead"]
            .map((state) => `ctr-${state}\t${state}\thomer-curator-other`)
            .join("\n");
          return { ...result, stdout };
        }
        if (args[0] === "network" && args.includes("label=homer.curator.run")) {
          return { ...result, stdout: "other-net\n" };
        }
        if (args[1] === "inspect" && args.includes("other-net")) {
          expect(args[args.indexOf("--format") + 1]).toContain("{{len .Containers}}");
          return { ...result, code: 0, stdout: "other-net\t1\thomer-curator-other\n" };
        }
        return result;
      },
    });
    const workspace = await adapter.exportTree();
    try {
      await adapter.runSession(sessionSpec(workspace, dirs.inputs));
      const removals = fake.calls.filter(({ args }) => args.includes("rm"));
      expect(removals.map(({ args }) => args)).toEqual([
        ["rm", "--", "ctr-created"],
        ["rm", "--", "ctr-dead"],
        ["rm", "-f", `homer-curator-${workspace.id}-agent`],
      ]);
    } finally {
      await adapter.cleanup(workspace);
    }
  });

  test("concurrent adapters reserve distinct subnets after inspecting the same networks", async () => {
    const dirs = await folders();
    const fake = fakeProcesses();
    let release!: () => void;
    const bothInspecting = new Promise<void>((resolve) => {
      release = resolve;
    });
    let inspections = 0;
    const processes: Processes = {
      ...fake.processes,
      async run(command, args, options) {
        if (command === "docker" && args[0] === "network") {
          if (args[1] === "ls" && !args.includes("--filter")) {
            return { code: 0, stdout: "existing-net\n", stderr: "" };
          }
          if (args[1] === "inspect") {
            if (++inspections === 2) release();
            await bothInspecting;
            return { code: 0, stdout: "172.17.0.0/16\n", stderr: "" };
          }
        }
        return fake.processes.run(command, args, options);
      },
    };
    const adapters = [
      new DockerHostAdapter(config(dirs), processes),
      new DockerHostAdapter(config(dirs), processes),
    ];
    const runs = await Promise.all(
      adapters.map(async (adapter) => ({ adapter, workspace: await adapter.exportTree() })),
    );
    try {
      await Promise.all(
        runs.map(({ adapter, workspace }) =>
          adapter.runSession(sessionSpec(workspace, dirs.inputs)),
        ),
      );
      const subnets = fake.calls
        .filter(({ args }) => args.includes("--subnet"))
        .map(({ args }) => args[args.indexOf("--subnet") + 1]);
      expect(subnets.sort()).toEqual(["172.31.249.0/24", "172.31.250.0/24"]);
    } finally {
      await Promise.all(runs.map(({ adapter, workspace }) => adapter.cleanup(workspace)));
    }
  });

  test("allocates a free subnet when 172.31.250.0/24 is occupied and sweeps orphan run resources", async () => {
    const dirs = await folders();
    const calls: { command: string; args: readonly string[]; timeoutMs?: number | undefined }[] =
      [];
    const processes: Processes = {
      async run(command, args, runOptions: RunOptions = {}): Promise<ProcessResult> {
        calls.push({ command, args, timeoutMs: runOptions.timeoutMs });
        const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
        if (command === "git" && args.includes("rev-parse")) return ok("b".repeat(40) + "\n");
        if (command === "git" && args.includes("archive")) {
          await writeFile(args[args.indexOf("-o") + 1] ?? "", "tar");
          return ok();
        }
        if (command === "tar") {
          await writeFile(join(args[args.indexOf("-C") + 1] ?? "", "CONTEXT.md"), "# Glossary\n");
          return ok();
        }
        if (command === "docker" && args[0] === "ps" && args.includes("label=homer.curator.run")) {
          return ok("stale-ctr\texited\thomer-curator-stale\n");
        }
        if (
          command === "docker" &&
          args[0] === "network" &&
          args[1] === "ls" &&
          args.includes("label=homer.curator.run")
        ) {
          return ok("stale-net\n");
        }
        if (command === "docker" && args[0] === "network" && args[1] === "ls") {
          return ok(args.includes("--filter") ? "" : "existing-net\n");
        }
        if (command === "docker" && args[0] === "network" && args[1] === "inspect") {
          const fmt = args[args.indexOf("--format") + 1] ?? "";
          if (fmt.includes("IPAM")) return ok("172.31.250.0/24\n");
          return ok("stale-net\t0\thomer-curator-stale\n");
        }
        return ok();
      },
      start(command, args, runOptions: RunOptions = {}): InteractiveProcess {
        calls.push({ command, args, timeoutMs: runOptions.timeoutMs });
        let stdout: (chunk: string) => void = () => undefined;
        let exit: (code: number) => void = () => undefined;
        const exited = new Promise<number>((resolve) => {
          exit = resolve;
        });
        const send = (body: unknown) => queueMicrotask(() => stdout(JSON.stringify(body) + "\n"));
        return {
          write(chunk) {
            const message = JSON.parse(chunk) as { id?: number; method?: string };
            if (message.method === "initialize") {
              send({ jsonrpc: "2.0", id: message.id, result: { protocolVersion: 1 } });
            } else if (message.method === "session/new") {
              send({ jsonrpc: "2.0", id: message.id, result: { sessionId: "s1" } });
            } else if (message.method === "session/prompt") {
              send({ jsonrpc: "2.0", id: message.id, result: { stopReason: "end_turn" } });
            }
          },
          endInput: () => undefined,
          onStdout(listener) {
            stdout = listener;
          },
          exited,
          kill: () => exit(137),
        };
      },
    };
    const adapter = new DockerHostAdapter(config(dirs), processes);
    const workspace = await adapter.exportTree();
    const spec: SessionSpec = {
      workspace,
      inputs: { hostPath: dirs.inputs, flags: [] },
      profile,
      provider: PROVIDERS.cloudflare,
      instructions: CURATOR_INSTRUCTIONS,
      maxDurationMs: 60_000,
      decide: () => ({ outcome: { outcome: "cancelled" } }),
    };
    await adapter.runSession(spec);
    const netCreate = calls.find(
      (c) => c.command === "docker" && c.args[0] === "network" && c.args[1] === "create",
    );
    expect(netCreate?.args).toContain("172.31.249.0/24");
    const proxyCreate = calls.find((c) => c.command === "docker" && c.args[0] === "create");
    expect(proxyCreate?.args.slice(-3)).toEqual(["172.31.249.2", "3128", "api.cloudflare.com"]);
    expect(
      calls.some(
        (c) => c.command === "docker" && c.args[0] === "rm" && c.args.includes("stale-ctr"),
      ),
    ).toBe(true);
    expect(
      calls.some(
        (c) =>
          c.command === "docker" &&
          c.args[0] === "network" &&
          c.args[1] === "rm" &&
          c.args.includes("stale-net"),
      ),
    ).toBe(true);
    const gitCalls = calls.filter((c) => c.command === "git");
    expect(gitCalls.every((c) => (c.timeoutMs ?? 0) > 0)).toBe(true);
    const tarCall = calls.find((c) => c.command === "tar");
    expect((tarCall?.timeoutMs ?? 0) > 0).toBe(true);
    const startCall = calls.find(
      (c) => c.command === "docker" && c.args[0] === "run" && c.args.includes("-i"),
    );
    expect((startCall?.timeoutMs ?? 0) > spec.maxDurationMs).toBe(true);
    await adapter.cleanup(workspace);
  });

  test("cleanup checks exact container and network names even without labels", async () => {
    const dirs = await folders();
    const processes: Processes = {
      async run(command, args): Promise<ProcessResult> {
        const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
        if (command === "git" && args.includes("rev-parse")) return ok("b".repeat(40) + "\n");
        if (command === "git" && args.includes("archive")) {
          await writeFile(args[args.indexOf("-o") + 1] ?? "", "tar");
          return ok();
        }
        if (command === "tar") {
          await writeFile(join(args[args.indexOf("-C") + 1] ?? "", "CONTEXT.md"), "# Glossary\n");
          return ok();
        }
        if (command === "docker" && args[0] === "ps") {
          const filter = args[args.indexOf("--filter") + 1] ?? "";
          if (filter.startsWith("name=") && filter.endsWith("-agent$")) return ok("unnamed-ctr\n");
        }
        return ok();
      },
      start: () => {
        throw new Error("unused");
      },
    };
    const adapter = new DockerHostAdapter(config(dirs), processes);
    const workspace = await adapter.exportTree();
    await expect(adapter.cleanup(workspace)).rejects.toThrow("left behind");
  });

  test.each(["before", "during"])("classifies exit 137 %s host removal", async (timing) => {
    const dirs = await folders();
    let exit!: (code: number) => void;
    const processes: Processes = {
      async run(command, args): Promise<ProcessResult> {
        const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
        if (command === "docker" && args[0] === "rm" && args[2]?.endsWith("-agent")) {
          exit(137);
        }
        if (command === "git" && args.includes("rev-parse")) return ok("b".repeat(40) + "\n");
        if (command === "git" && args.includes("archive")) {
          await writeFile(args[args.indexOf("-o") + 1] ?? "", "tar");
          return ok();
        }
        if (command === "tar") {
          await writeFile(join(args[args.indexOf("-C") + 1] ?? "", "CONTEXT.md"), "# Glossary\n");
          return ok();
        }
        return ok();
      },
      start(): InteractiveProcess {
        const exited = new Promise<number>((resolve) => {
          exit = resolve;
        });
        return {
          write() {
            if (timing === "during") throw new Error("ACP write failed");
            queueMicrotask(() => exit(137));
          },
          endInput: () => undefined,
          onStdout: () => undefined,
          exited,
          kill: () => exit(137),
        };
      },
    };
    const adapter = new DockerHostAdapter(config(dirs), processes);
    const workspace = await adapter.exportTree();
    const result = await adapter.runSession(sessionSpec(workspace, dirs.inputs));
    await adapter.cleanup(workspace);
    expect(result).toEqual({
      outcome: "failed",
      report: null,
      ...(timing === "before" && { oomKilled: true }),
    });
  });

  test("rolls back network and proxy when egress probe fails", async () => {
    const dirs = await folders();
    const fake = fakeProcesses({ probe: 2 });
    const adapter = new DockerHostAdapter(config(dirs), fake.processes);
    const workspace = await adapter.exportTree();
    await expect(
      adapter.runSession({
        workspace,
        inputs: { hostPath: dirs.inputs, flags: [] },
        profile,
        provider: PROVIDERS.cloudflare,
        instructions: CURATOR_INSTRUCTIONS,
        maxDurationMs: 60_000,
        decide: () => ({ outcome: { outcome: "cancelled" } }),
      }),
    ).rejects.toThrow("egress is not limited");
    const probeIdx = fake.calls.findIndex((c) => c.args.includes("/probe.mjs"));
    const afterProbe = fake.calls.slice(probeIdx + 1);
    expect(afterProbe.some((c) => c.args[0] === "rm" && c.args.at(-1)?.endsWith("-proxy"))).toBe(
      true,
    );
    expect(
      afterProbe.some(
        (c) => c.args[0] === "network" && c.args[1] === "rm" && c.args.at(-1)?.endsWith("-net"),
      ),
    ).toBe(true);
    await adapter.cleanup(workspace);
  });
});
