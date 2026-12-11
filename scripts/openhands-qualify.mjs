import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, realpathSync } from "node:fs";
import {
  access,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { release, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  createOpenHandsDockerObserver,
  HARNESS_VERSION_LABEL,
  nodeProcesses,
  runOpenHandsQualificationDryRun,
} from "@zs-home/curator-host-docker";

const IMAGE = /^[a-z0-9][a-z0-9._/:-]*@sha256:[0-9a-f]{64}$/;
const SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const ID = /^[A-Za-z0-9@_][A-Za-z0-9@_./:+-]{0,199}$/;
const EVENT_KEY = /^(buzz|github|linear):knowledge\.flagged:[A-Za-z0-9._:/#@-]{1,200}$/;
const OP_REFERENCE = /^op:\/\/[^\r\n\0]+$/;
const WINDOWS = /^(?:[a-z]:|\/mnt\/[a-z](?:\/|$)|\/\/)|\\/i;
const CREDENTIALS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "CLOUDFLARE_AI_TOKEN"];
const CHECKER = "scripts/check-agents-md.sh";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const IMAGE_ID = /^sha256:[0-9a-f]{64}$/;
const UNIX_SOCKET = /^unix:\/\/\/[^\s]+$/;

class PreflightError extends Error {}

async function preflight(code, check) {
  try {
    return await check();
  } catch {
    throw new PreflightError(code);
  }
}

function requireConfig(condition) {
  if (!condition) throw new Error("Invalid qualification configuration");
}

function keys(value, required, optional = []) {
  requireConfig(value != null && Object.getPrototypeOf(value) === Object.prototype);
  requireConfig(
    required.every((key) => Object.hasOwn(value, key)) &&
      Object.keys(value).every((key) => required.includes(key) || optional.includes(key)),
  );
}

function matches(value, pattern) {
  return typeof value === "string" && pattern.test(value);
}

function linuxPath(path) {
  requireConfig(
    typeof path === "string" &&
      isAbsolute(path) &&
      !WINDOWS.test(path) &&
      !WINDOWS.test(normalize(path)) &&
      !/[\u0000-\u001f,]/.test(path),
  );
  return normalize(path);
}

async function existingPath(path) {
  return linuxPath(await realpath(linuxPath(path)));
}

function filePath(path) {
  return matches(path, /^(?:[A-Za-z0-9][\w.-]*\/)*[A-Za-z0-9][\w.-]*\.md$/);
}

function fixtureInputs(value) {
  keys(value, ["hostPath", "flags"]);
  requireConfig(Array.isArray(value.flags) && value.flags.length > 0);
  const eventKeys = new Set();
  const links = new Set();
  for (const flag of value.flags) {
    keys(flag, ["eventKey", "link", "complete"]);
    requireConfig(matches(flag.eventKey, EVENT_KEY) && typeof flag.complete === "boolean");
    requireConfig(matches(flag.link, /^https:\/\/[^\s@/]+(?:\/[^\s]*)?$/));
    requireConfig(!eventKeys.has(flag.eventKey) && !links.has(flag.link));
    eventKeys.add(flag.eventKey);
    links.add(flag.link);
  }
}

function validateConfig(config) {
  keys(
    config,
    [
      "mode",
      "docker",
      "harnessImage",
      "profile",
      "candidateCommitSha",
      "expectedCommitSha",
      "positive",
      "outsideAllowlist",
    ],
    ["agentsMdChecker"],
  );
  requireConfig(
    config.mode === "wsl2-host" &&
      matches(config.harnessImage, IMAGE) &&
      matches(config.candidateCommitSha, SHA) &&
      matches(config.expectedCommitSha, SHA),
  );

  const { docker, profile, positive, outsideAllowlist } = config;
  keys(
    docker,
    ["hostId", "runnerClone", "workRoot", "proxyImage"],
    ["secretsDir", "onePassword", "cloudflareAccountId", "subnet", "memory", "cpus", "user"],
  );
  requireConfig(matches(docker.hostId, ID) && matches(docker.proxyImage, IMAGE));
  if (docker.onePassword !== undefined) {
    keys(docker.onePassword, [], CREDENTIALS);
    requireConfig(Object.values(docker.onePassword).every((value) => matches(value, OP_REFERENCE)));
  }
  if (docker.cloudflareAccountId !== undefined) {
    requireConfig(
      matches(docker.cloudflareAccountId, /^[0-9a-f]{32}$/) ||
        matches(docker.cloudflareAccountId, OP_REFERENCE),
    );
  }
  if (docker.subnet !== undefined)
    requireConfig(matches(docker.subnet, /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}0\/24$/));
  if (docker.memory !== undefined) requireConfig(matches(docker.memory, /^[1-9]\d*[bkmg]$/i));
  if (docker.cpus !== undefined)
    requireConfig(matches(docker.cpus, /^\d+(?:\.\d{1,9})?$/) && Number(docker.cpus) > 0);
  if (docker.user !== undefined) {
    keys(docker.user, ["uid", "gid"]);
    requireConfig(
      [docker.user.uid, docker.user.gid].every(Number.isSafeInteger) &&
        docker.user.uid > 0 &&
        docker.user.gid > 0,
    );
  }

  keys(profile, [
    "revision",
    "harness",
    "harnessVersion",
    "provider",
    "model",
    "host",
    "permissionPolicy",
  ]);
  requireConfig(
    profile.harness === "openhands" &&
      ["anthropic", "openai", "cloudflare"].includes(profile.provider) &&
      profile.permissionPolicy === "curator-default" &&
      profile.host === docker.hostId &&
      Number.isSafeInteger(profile.revision) &&
      profile.revision > 0 &&
      matches(profile.harnessVersion, ID) &&
      matches(profile.model, ID),
  );
  keys(positive, ["inputs", "addressedEventKey", "expectedEdit"]);
  fixtureInputs(positive.inputs);
  fixtureInputs(outsideAllowlist);
  keys(positive.expectedEdit, ["path"], ["contents", "mustInclude"]);
  const { path, contents, mustInclude } = positive.expectedEdit;
  requireConfig(
    filePath(path) &&
      (contents === undefined || typeof contents === "string") &&
      (mustInclude === undefined ||
        (Array.isArray(mustInclude) &&
          mustInclude.every((part) => typeof part === "string" && part.length > 0))) &&
      (contents !== undefined || (mustInclude?.length ?? 0) > 0) &&
      positive.inputs.flags.some(
        (flag) => flag.complete && flag.eventKey === positive.addressedEventKey,
      ),
  );
  if (positive.expectedEdit.path === "AGENTS.md")
    requireConfig(config.agentsMdChecker !== undefined);
}

function exitCode(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      shell: false,
      stdio: "ignore",
      timeout: 15_000,
      killSignal: "SIGKILL",
      env: { PATH: process.env.PATH, HOME: process.env.HOME },
    });
    child.on("error", reject);
    child.on("close", resolve);
  });
}

async function contentValidator(checkerPath, repoRoot, runProcess) {
  let checker;
  if (checkerPath !== undefined) {
    const pin = JSON.parse(await readFile(join(repoRoot, "agent-context.pin.json"), "utf8"));
    checker = await readFile(await existingPath(checkerPath));
    requireConfig(createHash("sha256").update(checker).digest("hex") === pin.files[CHECKER]);
  }
  const lintConfig = await readFile(join(repoRoot, ".markdownlint-cli2.yaml"));
  const localLint = join(repoRoot, "node_modules", ".bin", "markdownlint-cli2");
  const lint = await access(localLint, constants.X_OK).then(
    () => localLint,
    () => "markdownlint-cli2",
  );
  const lintFile = async (scratch, configPath, path) => {
    const args = ["--config", configPath, `./${path}`];
    return runProcess
      ? (await runProcess(lint, args, { cwd: scratch, timeoutMs: 15_000 })).code
      : exitCode(lint, args, scratch);
  };
  const withScratch = async (use) => {
    const scratch = await mkdtemp(join(tmpdir(), "openhands-content-"));
    try {
      const configPath = join(scratch, ".markdownlint-cli2.yaml");
      await writeFile(configPath, lintConfig, { mode: 0o600 });
      return await use(scratch, configPath);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  };
  const preflight = () =>
    withScratch(async (scratch, configPath) => {
      await writeFile(join(scratch, "valid.md"), "# Qualification fixture\n");
      requireConfig((await lintFile(scratch, configPath, "valid.md")) === 0);
      await writeFile(join(scratch, "invalid.md"), "# First\n\n# Second\n");
      const invalidCode = await lintFile(scratch, configPath, "invalid.md");
      requireConfig(invalidCode !== null && invalidCode !== 0);
    });
  const validate = (files) =>
    withScratch(async (scratch, configPath) => {
      const failures = [];
      for (const { path, contents } of files) {
        requireConfig(filePath(path));
        const target = join(scratch, path);
        await mkdir(dirname(target), { recursive: true, mode: 0o700 });
        await writeFile(target, contents, { flag: "wx", mode: 0o600 });
        if ((await lintFile(scratch, configPath, path)) !== 0) {
          failures.push({ path, check: "markdownlint" });
        }
        if (path === "AGENTS.md") {
          const script = join(scratch, "check-agents-md.sh");
          if (checker) await writeFile(script, checker, { flag: "wx", mode: 0o600 });
          if (!checker || (await exitCode("/bin/bash", [script, target], scratch)) !== 0) {
            failures.push({ path, check: "agents_md" });
          }
        }
      }
      return failures;
    });
  return { preflight, validate };
}

function argumentPath(value) {
  requireConfig(!WINDOWS.test(value));
  return resolve(value);
}

function contains(parent, path) {
  const difference = relative(parent, path);
  return difference !== ".." && !difference.startsWith("../");
}

function disjoint(left, right) {
  return !contains(left, right) && !contains(right, left);
}

async function checkOutput(out, create = false) {
  if (create) {
    await mkdir(out, { mode: 0o700 }).catch((error) => {
      if (error.code !== "EEXIST") throw error;
    });
  }
  const stats = await lstat(out).catch((error) => {
    if (create || error.code !== "ENOENT") throw error;
    return null;
  });
  if (stats === null) return;
  requireConfig(
    stats.isDirectory() &&
      stats.uid === process.getuid() &&
      (stats.mode & 0o0777) === 0o700 &&
      (await readdir(out)).length === 0,
  );
}

async function fixtureDirectory(path) {
  const stats = await lstat(path);
  requireConfig(stats.isDirectory() && stats.uid === process.getuid());
  const entries = await readdir(path, { withFileTypes: true });
  requireConfig(entries.every((entry) => entry.isFile() && !entry.name.startsWith(".")));
}

async function preflightDocker(config, commandOutput) {
  const host = process.env.DOCKER_HOST;
  requireConfig(host === undefined || UNIX_SOCKET.test(host));
  const docker = (args) => commandOutput("docker", args);
  const context = (await docker(["context", "show"])).trim();
  requireConfig(context.length > 0);
  const endpoint = await docker([
    "context",
    "inspect",
    "--format",
    "{{.Endpoints.docker.Host}}",
    "--",
    context,
  ]);
  requireConfig(UNIX_SOCKET.test(endpoint.trim()));
  requireConfig((await docker(["version", "--format", "{{.Server.Os}}"])).trim() === "linux");

  const format = `[{{json .Id}},{{json .Config.Entrypoint}},{{json .Config.Volumes}},{{json (index .Config.Labels "${HARNESS_VERSION_LABEL}")}}]`;
  const [imageId, entrypoint, volumes, version] = JSON.parse(
    await docker(["image", "inspect", "--format", format, "--", config.harnessImage]),
  );
  requireConfig(
    matches(imageId, IMAGE_ID) &&
      (entrypoint === null || (Array.isArray(entrypoint) && entrypoint.length === 0)) &&
      (volumes === null ||
        (typeof volumes === "object" &&
          !Array.isArray(volumes) &&
          Object.keys(volumes).length === 0)) &&
      version === config.profile.harnessVersion,
  );
  const proxy = await docker([
    "image",
    "inspect",
    "--format",
    "{{.Id}}",
    "--",
    config.docker.proxyImage,
  ]);
  requireConfig(IMAGE_ID.test(proxy.trim()));
}

async function main(argv, { isWsl2Host, runProcess, runDryRun, repoRoot, stdout }) {
  const commandOutput = async (command, args) => {
    const result = await (runProcess ?? nodeProcesses.run)(command, args, { timeoutMs: 15_000 });
    requireConfig(result.code === 0);
    return result.stdout;
  };
  const { config, output } = await preflight("CONFIG", async () => {
    const { values } = parseArgs({
      args: argv,
      options: {
        config: { type: "string", multiple: true },
        out: { type: "string", multiple: true },
      },
    });
    requireConfig(values.config?.length === 1 && values.out?.length === 1);
    const config = JSON.parse(
      await readFile(await existingPath(argumentPath(values.config[0])), "utf8"),
    );
    validateConfig(config);
    return { config, output: linuxPath(argumentPath(values.out[0])) };
  });
  const { docker, profile, harnessImage, positive, outsideAllowlist, agentsMdChecker } = config;
  const fixtures = [positive.inputs, outsideAllowlist];
  const out = await preflight("PATHS", async () => {
    for (const key of ["runnerClone", "workRoot", "secretsDir"]) {
      if (docker[key] !== undefined) docker[key] = await existingPath(docker[key]);
    }
    const dockerPaths = [docker.runnerClone, docker.workRoot, docker.secretsDir].filter(Boolean);
    const protectedPaths = [await existingPath(repoRoot), ...dockerPaths];
    const out = join(await existingPath(dirname(output)), basename(output));
    requireConfig(protectedPaths.every((path) => disjoint(path, out)));
    for (const fixture of fixtures) {
      fixture.hostPath = await existingPath(fixture.hostPath);
      requireConfig([...dockerPaths, out].every((path) => disjoint(path, fixture.hostPath)));
    }
    return out;
  });
  await preflight("FIXTURE_INPUTS", async () => {
    await Promise.all(fixtures.map(({ hostPath }) => fixtureDirectory(hostPath)));
  });
  await preflight("OUTPUT_DIR", () => checkOutput(out));
  await preflight("HOST_PLATFORM", () => requireConfig(isWsl2Host()));
  await preflight("CANDIDATE_CHECKOUT", async () => {
    const git = (args) => commandOutput("git", ["-C", repoRoot, ...args]);
    requireConfig((await git(["rev-parse", "HEAD^{commit}"])).trim() === config.candidateCommitSha);
    requireConfig((await git(["status", "--porcelain", "--untracked-files=no"])) === "");
  });
  await preflight("DOCKER_PREFLIGHT", () => preflightDocker(config, commandOutput));
  const validator = await preflight("CONTENT_VALIDATOR", async () => {
    const validator = await contentValidator(agentsMdChecker, repoRoot, runProcess);
    await validator.preflight();
    return validator;
  });
  await preflight("OUTPUT_DIR", () => checkOutput(out, true));
  const result = await runDryRun({
    mode: "wsl2-host",
    docker,
    harnessImage,
    profile,
    candidateCommitSha: config.candidateCommitSha,
    expectedCommitSha: config.expectedCommitSha,
    positive,
    outsideAllowlist,
    validator,
    observe: createOpenHandsDockerObserver({
      runnerClone: docker.runnerClone,
      proxyImage: docker.proxyImage,
      harnessImage,
      profile,
    }),
  });
  for (const file of result.files) {
    requireConfig(filePath(file.path));
    const destination = join(out, "diff", file.path);
    await mkdir(dirname(destination), { recursive: true, mode: 0o700 });
    await writeFile(destination, file.contents, { flag: "wx", mode: 0o600 });
  }
  const { receipt } = result;
  await writeFile(join(out, "receipt.json"), JSON.stringify(receipt, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  stdout(JSON.stringify({ verdict: receipt.verdict, checks: receipt.checks }));
  return receipt.verdict === "passed" ? 0 : 1;
}

export async function runQualificationCli(
  argv,
  {
    isWsl2Host = () => process.platform === "linux" && /wsl2/i.test(release()),
    runProcess,
    runDryRun = runOpenHandsQualificationDryRun,
    repoRoot = REPO,
    stdout = console.log,
    stderr = console.error,
  } = {},
) {
  try {
    return await main(argv, { isWsl2Host, runProcess, runDryRun, repoRoot, stdout });
  } catch (error) {
    stderr(
      error instanceof PreflightError
        ? `PREFLIGHT_FAILED:${error.message}`
        : "QUALIFICATION_FAILED:LOCAL_RESULT",
    );
    return 1;
  }
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isDirectRun()) {
  process.umask(0o077);
  process.exitCode = await runQualificationCli(process.argv.slice(2));
}
