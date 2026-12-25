import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toWorkPacket, validateWorkRequest, type JevFetch } from "@zs-home/shared-contracts";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  asciiJson,
  judgePacket,
  runCli,
  type CliHost,
  type Runner,
  type RunResult,
} from "../src/index.js";
import { contractsFixture, repositoryRoot } from "./fixtures.js";

// Built at run time so no credential-shaped literal sits in the tree.
const LINEAR_KEY = ["linear", "test", "key"].join("-");
const CLOUDFLARE_TOKEN = ["cloudflare", "test", "token"].join("-");
const ACCOUNT_ID = "0123456789abcdef0123456789abcdef";

const linearIssue: unknown = JSON.parse(
  readFileSync(contractsFixture("work-requests/linear-issue.json"), "utf8"),
);
const githubIssue: unknown = JSON.parse(
  readFileSync(contractsFixture("work-requests/github-issue.json"), "utf8"),
);
const manualRequest = readFileSync(contractsFixture("work-requests/manual-request.json"), "utf8");
const homerPolicy = readFileSync(join(repositoryRoot, "docs/work-requests/policy.json"), "utf8");
const MANUAL = "docs/work-requests/nightly-flags.json";
const POLICY = "docs/work-requests/policy.json";
const jevOutput = {
  model: "jev-1.13.0",
  answers: {
    risk_tier: { type: "choice", choice: "low", confidence: 0.97, probabilities: { low: 0.97 } },
  },
  usage: { input_tokens: 400, output_tokens: 0 },
};

let store: string;
let calls: { url: string; authorization: string | undefined }[];
let linearStatus: number;
let linearPayload: unknown;
let ghResult: RunResult;
let opResult: RunResult;
let runs: string[][];
/** What `git show <ref>:<path>` answers, keyed by `<ref>:<path>`. */
let committed: Map<string, string>;

beforeEach(async () => {
  store = await mkdtemp(join(tmpdir(), "work-request-cli-"));
  calls = [];
  linearStatus = 200;
  linearPayload = { data: { issue: linearIssue } };
  ghResult = { code: 0, stdout: JSON.stringify(githubIssue), stderr: "" };
  opResult = { code: 0, stdout: `${LINEAR_KEY}\n`, stderr: "" };
  runs = [];
  committed = new Map([
    [`origin/main:${POLICY}`, homerPolicy],
    [`origin/main:${MANUAL}`, manualRequest],
  ]);
});

afterEach(async () => {
  await rm(store, { recursive: true, force: true });
});

describe("work-request CLI", () => {
  it.each(["linear:ZER-62", "github:zero-state-llc/homer#59", "manual:nightly-flags"])(
    "maps the emitted %s to the judge's Work Packet at intake",
    async (source) => {
      const result = await cli([source]);
      expect(result.code).toBe(0);
      const request = validateWorkRequest(JSON.parse(result.stdout));
      if (!request.ok) throw new Error(request.errors.join(", "));
      const now = new Date("2026-11-25T06:00:00Z");
      const packet = toWorkPacket(request.value, now);
      expect(packet).toMatchObject({
        stage: "intake",
        source,
        done_when: request.value.doneWhen,
        test_command: request.value.testCommand,
      });
      const model = "anthropic/claude-opus-5.5";
      const json = asciiJson(judgePacket(request.value, model, now));
      expect(JSON.parse(json)).toEqual({ ...packet, author_model: model });
    },
  );

  it("emits a Linear Task, then prints the same bytes on a retry without asking Jev", async () => {
    const first = await cli(["linear:ZER-62"]);
    expect(first.code).toBe(0);
    expect(first.stderr).toContain("emitted WR-2026-11-23-zer-62");
    expect(JSON.parse(first.stdout)).toMatchObject({
      requestId: "WR-2026-11-23-zer-62",
      riskTier: "low",
    });
    expect(calls.filter((call) => call.url.includes("cloudflare"))).toHaveLength(1);

    const retry = await cli(["linear:ZER-62"]);
    expect(retry.code).toBe(0);
    expect(retry.stdout).toBe(first.stdout);
    expect(retry.stderr).toContain("duplicate WR-2026-11-23-zer-62");
    expect(calls.filter((call) => call.url.includes("cloudflare"))).toHaveLength(1);
  });

  it("emits a GitHub issue read through gh", async () => {
    const result = await cli(["github:Zero-State-LLC/Homer#59"]);
    expect(result.code).toBe(0);
    expect(runs).toContainEqual(["gh", "api", "repos/Zero-State-LLC/Homer/issues/59"]);
    expect(JSON.parse(result.stdout)).toMatchObject({ source: "github:zero-state-llc/homer#59" });
  });

  it.each([
    ["gh: Not Found (HTTP 404)", 1, "source_not_found"],
    ["gh: authentication failed (HTTP 401)", 2, "GitHub could not be read"],
    ["gh: authentication failed (HTTP 401): Not Found", 2, "GitHub could not be read"],
  ] as const)("classifies %s", async (stderr, code, message) => {
    ghResult = { code: 1, stdout: "", stderr: `${stderr} ${LINEAR_KEY}` };
    const result = await cli(["github:Zero-State-LLC/Homer#59"]);
    expect(result.code).toBe(code);
    expect(result.stderr).toContain(message);
    expectNoCredential(result);
    expect(await readdir(store)).toEqual([]);
  });

  it.each([
    "linear:ZER-0",
    "linear:ZER-062",
    "github:org/repo#0",
    "github:org/repo#059",
    "github:org/.#1",
    "github:org/..#1",
  ])("refuses %s before reading the source", async (source) => {
    const result = await cli([source]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("source_malformed");
    expect(calls).toEqual([]);
    expect(runs.some(([command]) => command === "gh")).toBe(false);
  });

  it("refuses a redirect from ZER-999 to ZER-62 before asking Jev", async () => {
    const result = await cli(["linear:ZER-999"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("source_not_found");
    expect(result.stdout).toBe("");
    expect(calls).toHaveLength(1);
    expect(await readdir(store)).toEqual([]);
  });

  it("refuses a redirect to a malformed Task as source_not_found before parsing its fields", async () => {
    linearPayload = { data: { issue: { identifier: "ZER-62" } } };
    const result = await cli(["linear:ZER-999"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("refused: source_not_found at identifier");
    expect(result.stdout).toBe("");
    expect(calls).toHaveLength(1);
    expect(await readdir(store)).toEqual([]);
  });

  it("reads credentials by 1Password reference and never prints them", async () => {
    const result = await cli(["linear:ZER-62"], {
      HOMER_LINEAR_API_KEY: undefined,
      HOMER_LINEAR_API_KEY_REF: "op://homer/linear/credential",
    });
    expect(result.code).toBe(0);
    expect(runs).toContainEqual(["op", "read", "op://homer/linear/credential"]);
    expect(calls.find((call) => call.url.includes("linear"))?.authorization).toBe(LINEAR_KEY);
    expectNoCredential(result);
  });

  it("keeps the quoted 1Password item and command output out of diagnostics", async () => {
    const reference = "op://example/private item/credential";
    opResult = {
      code: 1,
      stdout: LINEAR_KEY,
      stderr: `failed to read "private item" ${reference} ${LINEAR_KEY}`,
    };
    const result = await cli(["linear:ZER-62"], { HOMER_LINEAR_API_KEY_REF: reference });
    expect(result.code).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("HOMER_LINEAR_API_KEY is not configured");
    expect(result.stderr).not.toContain("private item");
    expectNoCredential(result);
    expect(calls).toEqual([]);
  });

  it.each([
    "file:///example",
    "op://",
    "op://vault/item",
    "op://vault//field",
    "op:// / / ",
    "op://vault/item/field\nother",
  ])("refuses invalid reference %j before running op", async (reference) => {
    const result = await cli(["linear:ZER-62"], { HOMER_LINEAR_API_KEY_REF: reference });
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("HOMER_LINEAR_API_KEY is not configured");
    expect(result.stderr).not.toContain(reference);
    expect(runs.some(([command]) => command === "op")).toBe(false);
    expect(calls).toEqual([]);
  });

  it.each([
    ["environment", `${LINEAR_KEY}\r\n${CLOUDFLARE_TOKEN}`],
    ["1Password", `${LINEAR_KEY}\r\n${CLOUDFLARE_TOKEN}`],
    ["environment", `${LINEAR_KEY}\0${CLOUDFLARE_TOKEN}`],
    ["1Password", `${LINEAR_KEY}\0${CLOUDFLARE_TOKEN}`],
  ])("refuses a multiline or NUL key from %s", async (origin, badKey) => {
    opResult.stdout = badKey;
    const result = await cli(
      ["linear:ZER-62"],
      origin === "environment"
        ? { HOMER_LINEAR_API_KEY: badKey }
        : { HOMER_LINEAR_API_KEY_REF: "op://vault/item/field" },
    );
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("HOMER_LINEAR_API_KEY is not configured");
    expectNoCredential(result);
    expect(calls).toEqual([]);
  });

  it("stops with exit 2 before reading anything when the store is missing", async () => {
    const result = await cli(["linear:ZER-62"], {
      HOMER_WORK_REQUEST_STORE: join(store, "missing"),
    });
    expect(result.code).toBe(2);
    expect(result.stderr).toMatch(/store is unavailable/);
    expect(calls).toEqual([]);
  });

  it.each([
    { flags: ["--store", ""], env: {} },
    { flags: ["--store", "   "], env: {} },
    { flags: ["--store="], env: {} },
    { flags: [], env: { HOMER_WORK_REQUEST_STORE: "" } },
    { flags: [], env: { HOMER_WORK_REQUEST_STORE: "   " } },
    { flags: [], env: { HOMER_WORK_REQUEST_STORE: undefined, HOME: "" } },
    { flags: [], env: { HOMER_WORK_REQUEST_STORE: undefined, HOME: "relative" } },
  ])("refuses invalid store settings %o without using cwd", async ({ flags, env }) => {
    // Make the unintended default writable so a missing directory cannot mask the bug.
    const fallback = join(store, env.HOME ?? "", ".local/state/homer/work-requests");
    await mkdir(fallback, { recursive: true });
    const before = await readdir(store, { recursive: true });
    const result = await cli(["linear:ZER-62", ...flags], env, store);
    expect(result.code).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatch(/set HOMER_WORK_REQUEST_STORE or --store\.|^usage:/);
    expect(runs).toEqual([]);
    expect(calls).toEqual([]);
    expect(await readdir(store, { recursive: true })).toEqual(before);
  });

  it("uses the default store under an absolute HOME", async () => {
    const directory = join(store, ".local/state/homer/work-requests");
    await mkdir(directory, { recursive: true });
    const result = await cli(["linear:ZER-62"], { HOMER_WORK_REQUEST_STORE: undefined });
    expect(result.code).toBe(0);
    expect(await readdir(directory)).toContain("WR-2026-11-23-zer-62.json");
  });

  it("names a failing Linear read without the key", async () => {
    linearStatus = 401;
    const result = await cli(["linear:ZER-62"]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("Linear could not be read: HTTP 401.");
    expectNoCredential(result);
    expect(await readdir(store)).toEqual([]);
  });

  it.each(["RATELIMITED", "AUTHENTICATION_ERROR", "FORBIDDEN", "INTERNAL_SERVER_ERROR", "UNKNOWN"])(
    "reports Linear %s over HTTP 200 without quoting the error",
    async (code) => {
      linearPayload = {
        data: { issue: null },
        errors: [{ path: ["issue"], message: `not found: ${LINEAR_KEY}`, extensions: { code } }],
      };
      const result = await cli(["linear:ZER-62"]);
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("Linear could not be read");
      expectNoCredential(result);
      expect(await readdir(store)).toEqual([]);
    },
  );

  it.each([
    [null],
    [42],
    [[]],
    [{}],
    [{ data: null }],
    [{ data: null, errors: [] }],
    [{ errors: [{ path: ["issue"], extensions: { code: "ENTITY_NOT_FOUND" } }] }],
    [
      {
        data: null,
        errors: [
          {
            path: ["issue"],
            message: `Entity not found: Issue ${LINEAR_KEY}`,
            extensions: { code: "FORBIDDEN" },
          },
        ],
      },
    ],
    [
      {
        data: null,
        errors: [
          { path: ["issue"], extensions: { code: "ENTITY_NOT_FOUND" } },
          { message: "denied" },
        ],
      },
    ],
    [{ data: [] }],
    [{ data: {} }],
    [{ data: { issue: [] } }],
    [{ data: { issue: null }, errors: {} }],
    [
      {
        data: { issue: null },
        errors: [{ path: ["issue", "project"], extensions: { code: "ENTITY_NOT_FOUND" } }],
      },
    ],
    [
      {
        data: { issue: null },
        errors: [
          {
            path: ["issue"],
            message: "Entity not found: Issue",
            extensions: { code: "FORBIDDEN" },
          },
        ],
      },
    ],
    [{ data: { issue: linearIssue }, errors: [{ message: "partial failure" }] }],
    [
      {
        data: { issue: null },
        errors: [
          { path: ["issue"], extensions: { code: "ENTITY_NOT_FOUND" } },
          { message: "denied" },
        ],
      },
    ],
  ])("stops on a malformed or partial Linear response (#%#)", async (payload) => {
    linearPayload = payload;
    const result = await cli(["linear:ZER-62"]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("Linear could not be read");
    expect(result.stdout).toBe("");
    expect(calls).toHaveLength(1);
    expect(await readdir(store)).toEqual([]);
  });

  it.each([
    { data: { issue: null } },
    {
      data: { issue: null },
      errors: [{ path: ["issue"], extensions: { code: "ENTITY_NOT_FOUND" } }],
    },
    {
      data: { issue: null },
      errors: [
        {
          path: ["issue"],
          message: "Entity not found: Issue",
          extensions: { code: "INVALID_INPUT" },
        },
      ],
    },
    {
      data: null,
      errors: [{ path: ["issue"], extensions: { code: "ENTITY_NOT_FOUND" } }],
    },
    {
      data: null,
      errors: [
        {
          path: ["issue"],
          message: "Entity not found: Issue",
          extensions: { code: "INVALID_INPUT" },
        },
      ],
    },
    {
      data: null,
      errors: [{ path: ["issue"], message: "Entity not found: Issue" }],
    },
  ])("refuses a missing Linear Task with exit 1 (#%#)", async (payload) => {
    linearPayload = payload;
    const result = await cli(["linear:ZER-62"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("source_not_found");
    expect(await readdir(store)).toEqual([]);
  });

  it("records nothing when Jev's credentials are missing", async () => {
    const result = await cli(["linear:ZER-62"], { HOMER_CLOUDFLARE_API_TOKEN: undefined });
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("HOMER_CLOUDFLARE_API_TOKEN is not configured");
    expect(await readdir(store)).toEqual([]);
  });

  it("refuses with exit 1 and the reason code", async () => {
    const result = await cli(["manual:no-such-request"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("refused: source_not_found");
    expect(result.stderr).toContain(
      "docs/work-requests/no-such-request.json is not on origin/main",
    );
  });

  it("reads a manual request from origin/main, not the working tree", async () => {
    const result = await cli(["manual:nightly-flags"]);
    expect(result.code).toBe(0);
    expect(runs).toContainEqual(["git", "-C", repositoryRoot, "show", `origin/main:${MANUAL}`]);
    expect(JSON.parse(result.stdout)).toMatchObject({
      requestId: "WR-2026-11-24-manual-nightly-flags",
      source: "manual:nightly-flags",
    });
  });

  it("refuses a manual file that exists only in the working tree", async () => {
    committed.delete(`origin/main:${MANUAL}`);
    const checkout = join(store, "checkout");
    await mkdir(join(checkout, "docs", "work-requests"), { recursive: true });
    await writeFile(join(checkout, MANUAL), manualRequest);
    const result = await cli(["manual:nightly-flags", "--repo", checkout]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("refused: source_not_found");
    expect(runs).toContainEqual(["git", "-C", checkout, "show", `origin/main:${MANUAL}`]);
    expect((await readdir(store)).filter((name) => name.startsWith("WR-"))).toEqual([]);
  });

  it("reads the policy and the manual request from the ref --ref names", async () => {
    committed = new Map([
      [`upstream/main:${POLICY}`, homerPolicy],
      [`upstream/main:${MANUAL}`, manualRequest],
    ]);
    const result = await cli(["manual:nightly-flags", "--ref", "upstream/main"]);
    expect(result.code).toBe(0);
    expect(runs.filter(([command]) => command === "git").map((run) => run.at(-1))).toEqual([
      `upstream/main:${POLICY}`,
      `upstream/main:${MANUAL}`,
    ]);
  });

  it("uses the committed policy, not the working tree's", async () => {
    const committedPolicy = JSON.parse(homerPolicy) as {
      repositories: Record<string, { budgetUsd: number }>;
    };
    const homer = committedPolicy.repositories["Zero-State-LLC/Homer"];
    if (homer === undefined) throw new Error("Homer's policy names no Homer entry");
    homer.budgetUsd = 7;
    committed.set(`origin/main:${POLICY}`, JSON.stringify(committedPolicy));
    const result = await cli(["linear:ZER-62"]);
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ budgetUsd: 7 });
  });

  it("refuses every source when the ref has no policy", async () => {
    committed.delete(`origin/main:${POLICY}`);
    const result = await cli(["linear:ZER-62"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("refused: policy_invalid");
    expect(calls).toEqual([]);
  });

  it.each(["-c", "main..topic", "main@{1}", "HEAD:docs"])(
    "refuses %s as the reviewed ref without running git",
    async (ref) => {
      const result = await cli(["manual:nightly-flags", "--ref", ref]);
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("is not a plain branch name");
      expect(runs.filter(([command]) => command === "git")).toEqual([]);
    },
  );

  it("stops with exit 2 and a fetch hint when the checkout lacks the ref", async () => {
    const result = await cli(["manual:nightly-flags", "--ref", "upstream/main"]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("fetch upstream/main first");
  });

  it("names npm --silent in its usage, so stdout stays JSON", async () => {
    const result = await cli([]);
    expect(result.stderr).toMatch(/^usage: npm --silent run work-request -- /);
  });

  it.each([
    [[]],
    [["linear:ZER-62", "linear:ZER-63"]],
    [["linear:ZER-62", "--store"]],
    [["linear:ZER-62", "--repo", ""]],
    [["--unknown", "x", "linear:ZER-62"]],
  ])("prints usage for %o", async (argv) => {
    const result = await cli(argv);
    expect(result.code).toBe(2);
    expect(result.stderr).toMatch(/^usage:/);
  });

  it("needs the requester to be an Agent", async () => {
    const result = await cli(["linear:ZER-62"], { HOMER_WORK_REQUEST_REQUESTER: "danny" });
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("agent:<name>");
  });
});

async function cli(
  argv: readonly string[],
  env: Record<string, string | undefined> = {},
  cwd = repositoryRoot,
): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const host: CliHost = {
    env: {
      HOME: store,
      HOMER_WORK_REQUEST_STORE: store,
      HOMER_WORK_REQUEST_REQUESTER: "agent:claude",
      HOMER_LINEAR_API_KEY: LINEAR_KEY,
      HOMER_CLOUDFLARE_API_TOKEN: CLOUDFLARE_TOKEN,
      HOMER_CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID,
      ...env,
    },
    fetch: stubFetch,
    run: stubRun,
    now: () => new Date("2026-11-24T16:00:00Z"),
    cwd,
  };
  const code = await runCli(argv, host, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

const stubFetch: JevFetch = (url, init) => {
  calls.push({ url, authorization: init.headers["Authorization"] });
  if (url.startsWith("https://api.linear.app/")) {
    return Promise.resolve(reply(linearStatus, linearPayload));
  }
  return Promise.resolve(reply(200, { success: true, result: jevOutput }));
};

const stubRun: Runner = (command, args) => {
  runs.push([command, ...args]);
  if (command === "op") {
    return Promise.resolve(opResult);
  }
  if (command === "gh") {
    return Promise.resolve(ghResult);
  }
  if (command === "git") {
    // git -C <root> show <ref>:<path>, answered the way git words its errors.
    const spec = args.at(-1) ?? "";
    const [ref = "", path = ""] = spec.split(/:(.*)/s);
    const file = committed.get(spec);
    if (file !== undefined) return Promise.resolve({ code: 0, stdout: file, stderr: "" });
    const known =
      [...committed.keys()].some((key) => key.startsWith(`${ref}:`)) || ref === "origin/main";
    return Promise.resolve({
      code: 128,
      stdout: "",
      stderr: known
        ? `fatal: path '${path}' does not exist in '${ref}'\n`
        : `fatal: invalid object name '${ref}'.\n`,
    });
  }
  return Promise.resolve({ code: 127, stdout: "", stderr: "not found" });
};

function reply(status: number, body: unknown): Awaited<ReturnType<JevFetch>> {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) };
}

function expectNoCredential(result: { stdout: string; stderr: string }): void {
  for (const secret of [LINEAR_KEY, CLOUDFLARE_TOKEN, ACCOUNT_ID]) {
    expect(result.stdout).not.toContain(secret);
    expect(result.stderr).not.toContain(secret);
  }
}
