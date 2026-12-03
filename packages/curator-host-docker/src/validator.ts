/**
 * The curator's content validator: runs `markdownlint-cli2` and the pinned `check-agents-md.sh`
 * on the host, against the accepted contents only, with configuration and the pin from the
 * runner's own clone at `origin/main`. Nothing is read from the agent's folder. Every trust
 * decision fails closed by throwing, which the core records as `validation_failed`.
 * Spec: specs/knowledge-loop/spec.md, workflow step 7.
 */
import type { AcceptedFile, ContentFailure, ContentValidator } from "@zs-home/curator-runner";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { nodeProcesses, type Processes } from "./processes.js";

export interface ContentValidatorConfig {
  /** The runner's own clone of Homer, the same one the host adapter exports from. */
  readonly runnerClone: string;
  /** Parent of each validation's temporary folder. */
  readonly workRoot: string;
  /**
   * Absolute path to `markdownlint-cli2`'s `markdownlint-cli2-bin.mjs` in the host's locked
   * install. It runs with the runner's own Node, so no Node on `PATH` is needed.
   */
  readonly markdownlintScript: string;
  /** Absolute path to `check-agents-md.sh` on the host. Its sha256 must match the Context Pin. */
  readonly agentsMdCheck: string;
}

/** Read from the runner's clone at `origin/main`, never from the agent's folder. */
export const MARKDOWNLINT_CONFIG = ".markdownlint-cli2.yaml";
export const CONTEXT_PIN = "agent-context.pin.json";
/** The pin entry whose hash the host's `check-agents-md.sh` must match. */
export const PINNED_AGENTS_MD_CHECK = "scripts/check-agents-md.sh";

/**
 * Files checked in one call. Each starts its own lint run, and the core counts an empty added
 * file as 0 changed lines, so without a cap an agent could queue thousands of runs.
 */
export const MAX_VALIDATED_FILES = 50;

/** Time limits, so a hung tool cannot block this run and every later one. */
const GIT_TIMEOUT_MS = 30_000;
const LINT_TIMEOUT_MS = 60_000;
const SCRIPT_TIMEOUT_MS = 30_000;

/** The core's rule, repeated so this validator cannot be misused on its own: plain ASCII names. */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SHA256 = /^[0-9a-f]{64}$/;

function requireSafePaths(files: readonly AcceptedFile[]): void {
  const seen = new Set<string>();
  for (const { path } of files) {
    const plain = path.split("/").every((segment) => SEGMENT.test(segment));
    if (!plain || !path.endsWith(".md") || seen.has(path)) throw new Error("unsafe path");
    seen.add(path);
  }
}

/** The pinned hash of `check-agents-md.sh`, or a throw when the pin does not hold one. */
function pinnedHash(pinJson: string): string {
  const pin: unknown = JSON.parse(pinJson);
  const files: unknown = typeof pin === "object" && pin !== null ? Reflect.get(pin, "files") : null;
  const hash: unknown =
    typeof files === "object" && files !== null ? Reflect.get(files, PINNED_AGENTS_MD_CHECK) : null;
  if (typeof hash !== "string" || !SHA256.test(hash)) throw new Error("pin has no script hash");
  return hash;
}

/**
 * Main's configuration plus two locks: `noInlineConfig: true`, so a `<!-- markdownlint-disable -->`
 * in the agent's content cannot switch rules off, and `fix: false`, so the tool never rewrites
 * a file. If main ever sets either key itself, the duplicate key makes markdownlint-cli2 exit 2,
 * which throws: it fails closed.
 */
function lockedLintConfig(mainConfig: string): string {
  return `${mainConfig}\nnoInlineConfig: true\nfix: false\n`;
}

/** Absolute, so the AGENTS.md check never depends on `PATH`. */
const BASH = "/bin/bash";

/**
 * The banner line markdownlint-cli2 0.24.2 prints on stdout when it lints the one file it was
 * given. Without it, the file was skipped, for example by the configuration's `ignores`, so a
 * zero exit proves nothing.
 */
const LINTED_ONE_FILE = /^Linting: 1 file$/m;

/** Exit 0 passes and 1 fails; anything else means the tool could not decide, so it throws. */
function passed(tool: string, code: number): boolean {
  if (code === 0) return true;
  if (code === 1) return false;
  throw new Error(`${tool} exited ${code}`);
}

export class HostContentValidator implements ContentValidator {
  private readonly config: ContentValidatorConfig;
  private readonly processes: Processes;

  constructor(config: ContentValidatorConfig, processes: Processes = nodeProcesses) {
    const { runnerClone, workRoot, markdownlintScript, agentsMdCheck } = config;
    const paths = { runnerClone, workRoot, markdownlintScript, agentsMdCheck };
    for (const [label, path] of Object.entries(paths)) {
      if (typeof path !== "string" || !isAbsolute(path)) {
        throw new TypeError(`${label} must be an absolute path.`);
      }
    }
    this.config = config;
    this.processes = processes;
  }

  private async atMain(path: string): Promise<string> {
    const result = await this.processes.run(
      "git",
      [
        "-C",
        this.config.runnerClone,
        "-c",
        "core.hooksPath=/dev/null",
        "show",
        `origin/main:${path}`,
      ],
      { timeoutMs: GIT_TIMEOUT_MS },
    );
    if (result.code !== 0) throw new Error(`git show ${path} failed`);
    return result.stdout;
  }

  /** The host's script, only if its bytes match the pin. The caller runs these exact bytes. */
  private async pinnedScript(pinJson: string): Promise<Buffer> {
    const bytes = await readFile(this.config.agentsMdCheck);
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (actual !== pinnedHash(pinJson)) throw new Error("check-agents-md.sh does not match pin");
    return bytes;
  }

  async validate(files: readonly AcceptedFile[]): Promise<readonly ContentFailure[]> {
    if (files.length > MAX_VALIDATED_FILES) throw new Error("too many files");
    requireSafePaths(files);
    const lintConfig = await this.atMain(MARKDOWNLINT_CONFIG);
    const pinJson = await this.atMain(CONTEXT_PIN);

    const dir = await mkdtemp(join(this.config.workRoot, "validate-"));
    try {
      // The tools run in `content`, which holds only the accepted files, so a tool that reads
      // configuration from its working folder finds none. Trusted inputs sit beside it.
      const content = join(dir, "content");
      const trusted = join(dir, "trusted");
      await mkdir(content, { mode: 0o700 });
      await mkdir(trusted, { mode: 0o700 });
      const configPath = join(trusted, MARKDOWNLINT_CONFIG);
      await writeFile(configPath, lockedLintConfig(lintConfig), { mode: 0o400 });
      for (const file of files) {
        const target = join(content, file.path);
        await mkdir(dirname(target), { recursive: true, mode: 0o700 });
        await writeFile(target, file.contents, { mode: 0o600, flag: "wx" });
      }

      const failures: ContentFailure[] = [];
      // One file per run, so each failure names its file exactly. `--no-globs` drops any `globs`
      // in main's configuration. The path goes in plain, not with the `:` literal prefix: a
      // literal path is counted in the banner even when `ignores` then skips it, which would
      // hide the skip. Plain is safe, since a checked path holds no glob character.
      for (const { path } of files) {
        const lint = await this.processes.run(
          process.execPath,
          [this.config.markdownlintScript, "--no-globs", "--config", configPath, path],
          { cwd: content, timeoutMs: LINT_TIMEOUT_MS },
        );
        // The exit code first, so a tool that could not decide reports its code.
        const clean = passed("markdownlint-cli2", lint.code);
        if (!LINTED_ONE_FILE.test(lint.stdout)) throw new Error("markdownlint-cli2 skipped a file");
        if (!clean) failures.push({ path, check: "markdownlint" });
      }

      if (files.some(({ path }) => path === "AGENTS.md")) {
        const script = join(trusted, "check-agents-md.sh");
        await writeFile(script, await this.pinnedScript(pinJson), { mode: 0o400 });
        const check = await this.processes.run(BASH, [script, join(content, "AGENTS.md")], {
          timeoutMs: SCRIPT_TIMEOUT_MS,
        });
        if (!passed("check-agents-md.sh", check.code)) {
          failures.push({ path: "AGENTS.md", check: "agents_md" });
        }
      }
      return failures;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
