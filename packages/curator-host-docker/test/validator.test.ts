/* Test adapters intentionally implement async I/O contracts in memory. */
/* eslint-disable @typescript-eslint/require-await */
import {
  runCurator,
  type AcceptedFile,
  type CuratorProfile,
  type HostAdapter,
} from "@zs-home/curator-runner";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import {
  HostContentValidator,
  MAX_VALIDATED_FILES,
  VALIDATION_TIMEOUT_MS,
  type ContentValidatorConfig,
  type ProcessResult,
  type Processes,
  type RunOptions,
} from "../src/index.js";

const made: string[] = [];

afterEach(async () => {
  for (const dir of made.splice(0)) await rm(dir, { recursive: true, force: true });
});

const TRUSTED_CONFIG = "config:\n  default: true\n  MD013: false\n";
const SCRIPT = "#!/usr/bin/env bash\n# stands in for the pinned check-agents-md.sh\n";
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Everything the fake tools saw while they ran: the temporary folder is gone afterwards. */
interface Call {
  command: string;
  args: readonly string[];
  cwd: string | undefined;
  timeoutMs: number | undefined;
  /** For markdownlint-cli2: the configuration it was given and the files in its folder. */
  config?: string;
  folder?: string[];
  /** For the AGENTS.md check: the script it was given. */
  script?: string;
}

async function listFiles(root: string, prefix = ""): Promise<string[]> {
  const names: string[] = [];
  for (const entry of await readdir(join(root, prefix), { withFileTypes: true })) {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    names.push(...(entry.isDirectory() ? await listFiles(root, path) : [path]));
  }
  return names.sort();
}

interface Fakes {
  /** Exit code of `git show`. */
  git?: number;
  /** Hash in the pin. Default: the hash of the host's script. */
  pinHash?: string;
  /** Exit code of markdownlint-cli2 for contents holding `crash`. */
  lintCrash?: number;
  /** Exit code of the AGENTS.md check when the file has no Escalation heading. */
  agentsFail?: number;
  /** What markdownlint-cli2 prints on stdout. Default: the banner for one linted file. */
  lintStdout?: string;
  /** Milliseconds each program takes on the fake clock. */
  runMs?: number;
}

/** markdownlint-cli2 0.24.2's stdout for one linted file; findings go to stderr. */
const LINTED = [
  "markdownlint-cli2 v0.24.2 (markdownlint v0.42.2)",
  "Finding: CONTEXT.md !**/node_modules/**",
  "Linting: 1 file",
  "Summary: 0 issues in 0 files",
  "",
].join("\n");

/**
 * Fake git, markdownlint-cli2 (run as Node plus its script) and bash. A file holding `bad lint`
 * fails markdownlint.
 */
function fakeProcesses(lintScript: string, fakes: Fakes, clock: { now: number }) {
  const calls: Call[] = [];
  const processes: Processes = {
    async run(command, args, options: RunOptions = {}): Promise<ProcessResult> {
      const call: Call = { command, args, cwd: options.cwd, timeoutMs: options.timeoutMs };
      calls.push(call);
      clock.now += fakes.runMs ?? 0;
      const exit = (code: number, stdout = "") => ({ code, stdout, stderr: "" });
      if (command === "git") {
        if ((fakes.git ?? 0) !== 0) return exit(fakes.git ?? 128);
        const spec = args[args.length - 1];
        if (spec === "origin/main:.markdownlint-cli2.yaml") return exit(0, TRUSTED_CONFIG);
        if (spec === "origin/main:agent-context.pin.json") {
          const hash = fakes.pinHash ?? sha256(SCRIPT);
          return exit(0, JSON.stringify({ files: { "scripts/check-agents-md.sh": hash } }));
        }
        return exit(128);
      }
      if (command === process.execPath && args[0] === lintScript) {
        call.config = await readFile(args[args.indexOf("--config") + 1] ?? "", "utf8");
        call.folder = await listFiles(options.cwd ?? "");
        const text = await readFile(join(options.cwd ?? "", args[args.length - 1] ?? ""), "utf8");
        if (text.includes("crash")) return exit(fakes.lintCrash ?? 2);
        return exit(text.includes("bad lint") ? 1 : 0, fakes.lintStdout ?? LINTED);
      }
      if (command === "/bin/bash") {
        call.script = await readFile(args[0] ?? "", "utf8");
        const text = await readFile(args[1] ?? "", "utf8");
        return exit(/^## Escalation$/m.test(text) ? 0 : (fakes.agentsFail ?? 1));
      }
      throw new Error(`unexpected command ${command}`);
    },
    start() {
      throw new Error("not used");
    },
  };
  return { processes, calls };
}

async function setup(fakes: Fakes = {}, script: string | null = SCRIPT) {
  const root = await mkdtemp(join(tmpdir(), "curator-validator-"));
  made.push(root);
  const workRoot = join(root, "runs");
  await mkdir(workRoot);
  const agentsMdCheck = join(root, "check-agents-md.sh");
  if (script !== null) await writeFile(agentsMdCheck, script);
  const config: ContentValidatorConfig = {
    runnerClone: join(root, "clone"),
    workRoot,
    markdownlintScript: join(root, "tools", "markdownlint-cli2-bin.mjs"),
    agentsMdCheck,
  };
  const clock = { now: 0 };
  const fake = fakeProcesses(config.markdownlintScript, fakes, clock);
  const validator = new HostContentValidator(config, fake.processes, () => clock.now);
  const leftovers = () => readdir(workRoot);
  return { root, config, validator, calls: fake.calls, leftovers };
}

const context: AcceptedFile = { path: "CONTEXT.md", contents: "# Glossary\n" };
const guide: AcceptedFile = { path: "docs/agents/buzz.md", contents: "# Buzz\n" };
const agents: AcceptedFile = {
  path: "AGENTS.md",
  contents: "# Agent contract\n\n## Escalation\n\nOpen a defect.\n",
};

describe("the host content validator", () => {
  test("clean files pass", async () => {
    const s = await setup();
    expect(await s.validator.validate([context, guide, agents])).toEqual([]);
  });

  test("a lint failure names that file only", async () => {
    const s = await setup();
    const broken = { ...guide, contents: "# Buzz\nbad lint\n" };
    expect(await s.validator.validate([context, broken])).toEqual([
      { path: "docs/agents/buzz.md", check: "markdownlint" },
    ]);
  });

  test("an AGENTS.md that fails the pinned check is reported as agents_md", async () => {
    const s = await setup();
    const noEscalation = { ...agents, contents: "# Agent contract\n" };
    expect(await s.validator.validate([context, noEscalation])).toEqual([
      { path: "AGENTS.md", check: "agents_md" },
    ]);
  });

  test("without AGENTS.md among the files, the check never runs", async () => {
    // No script on the host at all: it is neither hashed nor run.
    const s = await setup({}, null);
    expect(await s.validator.validate([context])).toEqual([]);
    expect(s.calls.map((c) => c.command)).not.toContain("/bin/bash");
  });

  test("a script whose hash differs from the pin throws and is never run", async () => {
    const s = await setup({ pinHash: sha256("the reviewed script") });
    await expect(s.validator.validate([agents])).rejects.toThrow(/does not match pin/);
    expect(s.calls.map((c) => c.command)).not.toContain("/bin/bash");
  });

  test("a missing script or a pin without its hash throws", async () => {
    const missing = await setup({}, null);
    await expect(missing.validator.validate([agents])).rejects.toThrow();
    const noHash = await setup({ pinHash: "not-a-hash" });
    await expect(noHash.validator.validate([agents])).rejects.toThrow(/pin has no script hash/);
    for (const s of [missing, noHash]) {
      expect(s.calls.map((c) => c.command)).not.toContain("/bin/bash");
    }
  });

  test("configuration comes from origin/main, and the tool's folder holds only accepted files", async () => {
    const s = await setup();
    await s.validator.validate([context, guide, agents]);
    const lints = s.calls.filter((c) => c.args[0] === s.config.markdownlintScript);
    expect(lints).toHaveLength(3);
    for (const lint of lints) {
      // Main's exact text, then inline directives are switched off and fixing is locked off.
      expect(lint.config).toBe(`${TRUSTED_CONFIG}\nnoInlineConfig: true\nfix: false\n`);
      // The configuration sits outside the folder the tool runs in and reads.
      const configArg = lint.args[lint.args.indexOf("--config") + 1] ?? "";
      expect(relative(lint.cwd ?? "", configArg).startsWith("..")).toBe(true);
      expect(lint.folder).toEqual(["AGENTS.md", "CONTEXT.md", "docs/agents/buzz.md"]);
    }
    expect(s.calls.find((c) => c.command === "/bin/bash")?.script).toBe(SCRIPT);
  });

  test.each<[string, Fakes, AcceptedFile, RegExp]>([
    ["git show fails", { git: 128 }, context, /git show .* failed/],
    [
      "markdownlint-cli2 exits 2",
      {},
      { ...context, contents: "crash\n" },
      /markdownlint-cli2 exited 2/,
    ],
    [
      "markdownlint-cli2 is killed at its time limit",
      { lintCrash: -1 },
      { ...context, contents: "crash\n" },
      /markdownlint-cli2 exited -1/,
    ],
    [
      "the AGENTS.md check exits 2",
      { agentsFail: 2 },
      { ...agents, contents: "# A\n" },
      /check-agents-md.sh exited 2/,
    ],
  ])("a tool error throws with its exit code: %s", async (_name, fakes, file, message) => {
    const s = await setup(fakes);
    await expect(s.validator.validate([file])).rejects.toThrow(message);
  });

  test(`more than ${MAX_VALIDATED_FILES} files throw before anything runs`, async () => {
    const s = await setup();
    const many = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        path: `docs/agents/f${i}.md`,
        contents: "# F\n",
      }));
    await expect(s.validator.validate(many(MAX_VALIDATED_FILES + 1))).rejects.toThrow(
      "too many files",
    );
    expect(s.calls).toEqual([]);
    expect(await s.validator.validate(many(MAX_VALIDATED_FILES))).toEqual([]);
  });

  test.each([
    ["the file was skipped", "markdownlint-cli2 v0.24.2\nLinting: 0 files\nSummary: 0 issues\n"],
    ["the banner is missing", ""],
  ])("a zero exit without linting the file throws: %s", async (_name, lintStdout) => {
    const s = await setup({ lintStdout });
    const ignored = { path: "docs/agents/node_modules/x.md", contents: "# X\n" };
    await expect(s.validator.validate([ignored])).rejects.toThrow(/skipped a file/);
    expect(await s.leftovers()).toEqual([]);
  });

  test.each(["../x.md", ".hidden.md", "docs/.markdownlint.md", "/abs.md", "x.txt", "a//b.md", ""])(
    "a bad path throws before anything runs: %j",
    async (path) => {
      const s = await setup();
      await expect(s.validator.validate([{ path, contents: "# X\n" }])).rejects.toThrow(
        "unsafe path",
      );
      expect(s.calls).toEqual([]);
    },
  );

  test("every program gets its own limit or the time left, and the deadline ends the call", async () => {
    // Each program takes 130 s, so the third has 40 s left and the fourth none.
    const s = await setup({ runMs: 130_000 });
    await expect(s.validator.validate([context, guide, agents])).rejects.toThrow(
      "validation deadline exceeded",
    );
    expect(s.calls.map((c) => c.timeoutMs)).toEqual([
      30_000,
      30_000,
      VALIDATION_TIMEOUT_MS - 2 * 130_000,
    ]);
    expect(await s.leftovers()).toEqual([]);
  });

  test("a path given twice throws", async () => {
    const s = await setup();
    await expect(s.validator.validate([context, context])).rejects.toThrow("unsafe path");
  });

  test("the temporary folder is removed after a pass, a failure and a throw", async () => {
    const s = await setup();
    await s.validator.validate([context]);
    expect(await s.leftovers()).toEqual([]);
    await s.validator.validate([{ ...context, contents: "bad lint\n" }]);
    expect(await s.leftovers()).toEqual([]);
    await expect(s.validator.validate([{ ...context, contents: "crash\n" }])).rejects.toThrow();
    expect(await s.leftovers()).toEqual([]);
    // The tools did run inside it.
    expect(s.calls.some((c) => c.cwd?.startsWith(s.config.workRoot))).toBe(true);
  });

  test("programs run directly, with exact arguments", async () => {
    const s = await setup();
    await s.validator.validate([guide, agents]);
    const dir = join(s.calls[2]?.cwd ?? "", "..");
    const git = (path: string) => ({
      command: "git",
      args: [
        "-C",
        s.config.runnerClone,
        "-c",
        "core.hooksPath=/dev/null",
        "show",
        `origin/main:${path}`,
      ],
      cwd: undefined,
      timeoutMs: 30_000,
    });
    const lint = (path: string) => ({
      command: process.execPath,
      args: [
        s.config.markdownlintScript,
        "--no-globs",
        "--config",
        join(dir, "trusted", ".markdownlint-cli2.yaml"),
        path,
      ],
      cwd: join(dir, "content"),
      timeoutMs: 60_000,
    });
    // Every program has a time limit, so a hung tool cannot block later runs.
    expect(
      s.calls.map(({ command, args, cwd, timeoutMs }) => ({ command, args, cwd, timeoutMs })),
    ).toEqual([
      git(".markdownlint-cli2.yaml"),
      git("agent-context.pin.json"),
      lint("docs/agents/buzz.md"),
      lint("AGENTS.md"),
      {
        command: "/bin/bash",
        args: [join(dir, "trusted", "check-agents-md.sh"), join(dir, "content", "AGENTS.md")],
        cwd: undefined,
        timeoutMs: 30_000,
      },
    ]);
    expect(relative(s.config.workRoot, dir)).toMatch(/^validate-/);
  });

  test("relative tool paths are refused", async () => {
    const s = await setup();
    expect(
      () => new HostContentValidator({ ...s.config, markdownlintScript: "markdownlint-cli2" }),
    ).toThrow(/markdownlintScript must be an absolute path/);
  });

  test("a folder on a Windows drive is refused, as the host adapter refuses it", async () => {
    const s = await setup();
    expect(
      () => new HostContentValidator({ ...s.config, workRoot: "/mnt/c/curator/runs" }),
    ).toThrow(/workRoot must be on the Linux file system/);
  });
});

describe("a curator run with the host content validator", () => {
  test("a lint failure refuses the changes as lint_failed", async () => {
    const s = await setup();
    const profile: CuratorProfile = {
      revision: 7,
      harness: "hermes",
      harnessVersion: "0.15.2",
      provider: "cloudflare",
      model: "@cf/nvidia/nemotron-3-120b-a12b",
      host: "curator-1",
      permissionPolicy: "curator-default",
    };
    const host: HostAdapter = {
      describe: async () => ({
        hostId: "curator-1",
        os: "linux",
        arch: "x64",
        container: { runtime: "docker 29.1.0", egressAllowlist: true },
        gpu: "none",
        localEndpoints: [],
        harnesses: { hermes: "0.15.2" },
        credentials: ["CLOUDFLARE_AI_TOKEN"],
      }),
      exportTree: async () => ({ id: "w1", root: "/workspace", inputsRoot: "/inputs" }),
      runSession: async () => ({ outcome: "completed", report: null }),
      listChanges: async () => [
        {
          path: "CONTEXT.md",
          status: "modified",
          type: "file",
          executable: false,
          modeChanged: false,
          text: true,
          linesChanged: 2,
          containsSecret: false,
        },
      ],
      readFile: async () => "# Glossary\nbad lint\n",
      cleanup: async () => undefined,
    };
    const published: unknown[] = [];
    const receipt = await runCurator(
      {
        host,
        inputs: { gather: async () => ({ hostPath: "/srv/curator/inputs", flags: [] }) },
        validator: s.validator,
        publisher: {
          findByBranch: async () => null,
          publish: async (request) => {
            published.push(request);
            throw new Error("must not publish");
          },
        },
      },
      { runId: "nightly", date: "2026-12-02", profile },
    );
    expect(receipt).toMatchObject({
      outcome: "failed",
      code: "changes_refused",
      refusals: [{ path: "CONTEXT.md", reason: "lint_failed" }],
      cleanup: "ok",
    });
    expect(published).toEqual([]);
    expect(await s.leftovers()).toEqual([]);
  });
});
