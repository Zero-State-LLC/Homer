import { env } from "cloudflare:workers";
import { mapWorkflowJobWebhook, type GitHubJobObservation } from "@zs-home/github-sync";
import { beforeAll, expect, it, vi } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { verifyAccessIdentity } from "../src/access.js";
import { handleRequest, type Env } from "../src/index.js";
import type { JobEvidenceReader } from "../src/runner-evidence.js";

const path = "/v1/admin/runners/job-attempt";
const query = "repositoryId=123&workflowRunId=202&jobId=303";
const config = {
  ACCESS_ISSUER: "https://evidence-test.cloudflareaccess.com",
  ACCESS_ADMIN_AUD: "admin",
  ACCESS_READ_AUD: "read",
};
let key: JWTVerifyGetKey;
let admin: string;
let read: string;
let workload: string;

beforeAll(async () => {
  const keys = await generateKeyPair("RS256");
  key = createLocalJWKSet({ keys: [{ ...(await exportJWK(keys.publicKey)), kid: "test" }] });
  const token = (audience: string, sub: string) =>
    new SignJWT({ type: "app", sub, ...(sub ? {} : { common_name: "fixture.access" }) })
      .setIssuer(config.ACCESS_ISSUER)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime("5m")
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .sign(keys.privateKey);
  [admin, read, workload] = await Promise.all([
    token(config.ACCESS_ADMIN_AUD, "reviewer"),
    token(config.ACCESS_READ_AUD, "reviewer"),
    token(config.ACCESS_ADMIN_AUD, ""),
  ]);
});

function environment(): Env {
  return { ...env, ...config, CATALOG_NAME: crypto.randomUUID() };
}

function detail(search = query, init?: RequestInit) {
  return new Request("https://homer.example" + path + "?" + search, {
    headers: { "Cf-Access-Jwt-Assertion": admin },
    ...init,
  });
}

it("returns bounded unavailable evidence when an admin looks up a job without a reader", async () => {
  const response = await handleRequest(detail(), environment(), key);
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "job_evidence_unavailable" });
  expect(response.headers.get("Cache-Control")).toBe("no-store");
});

it("refuses callers outside the human admin audience before reading evidence", async () => {
  const e = environment();
  for (const token of [undefined, read, workload]) {
    const response = await handleRequest(
      detail(query, { headers: token ? { "Cf-Access-Jwt-Assertion": token } : {} }),
      e,
      key,
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  }
});

it("refuses cross-origin and mutation requests", async () => {
  for (const [init, status] of [
    [{ headers: { "Cf-Access-Jwt-Assertion": admin, Origin: "https://other.example" } }, 403],
    [{ headers: { "Cf-Access-Jwt-Assertion": admin, "Sec-Fetch-Site": "cross-site" } }, 403],
    [{ method: "PUT" }, 405],
    [{ method: "POST" }, 405],
  ] satisfies [RequestInit, number][]) {
    expect((await handleRequest(detail(query, init), environment(), key)).status).toBe(status);
  }
});

it.each([
  "",
  query + "&jobId=303",
  query + "&extra=1",
  query.replace("jobId=303", "jobId=0"),
  query.replace("jobId=303", "jobId=1e2"),
  query.replace("jobId=303", "jobId=9007199254740992"),
  query.replace("jobId=303", "jobId=%20"),
  query.replace("&jobId=303", ""),
])("refuses malformed or ambiguous lookup %s", async (search) => {
  const response = await handleRequest(detail(search), environment(), key);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "invalid_job_identity" });
});

const repository = "Zero-State-LLC/Homer";
const gitHubUrl = "https://github.com/Zero-State-LLC/Homer/actions/runs/202/job/303";
const controllerPrincipal = "b".repeat(64);
const operatorRequester = "c".repeat(64);
const machine = {
  id: "build-pc",
  alias: "Build Runner",
  kind: "pc",
  os: "linux",
  architecture: "x64",
  repository,
  runnerId: 555,
  labels: ["build"],
  desiredState: "enabled",
} as const;

function observation(runnerId: number | null = 555, name = "Build Runner"): GitHubJobObservation {
  const mapped = mapWorkflowJobWebhook(
    {
      action: "completed",
      repository: { id: 123, full_name: repository },
      workflow_job: {
        id: 303,
        run_id: 202,
        run_attempt: 2,
        status: "completed",
        name,
        labels: ["build"],
        conclusion: "success",
        runner_id: runnerId,
        completed_at: "2026-11-22T20:00:30Z",
        html_url: gitHubUrl,
      },
    },
    {
      repositoryId: 123,
      repository,
      deliveryId: "72d3162e-cc78-11e3-81ab-4c9367dc0958",
      collectedAt: "2026-11-22T20:01:00Z",
    },
  );
  if (mapped.outcome !== "mapped") throw new Error(mapped.reason);
  return {
    ...mapped.observation,
    originalActor: { id: 17, login: "workflow-owner" },
    triggeringActor: { id: 23, login: "rerun-initiator" },
  };
}

type JobHistory = Awaited<ReturnType<JobEvidenceReader["readJob"]>>;

function historyFor(job: GitHubJobObservation): JobHistory {
  const { deliveryId, collectedAt } = job.provenance;
  return {
    state: job.status,
    observation: job,
    receipts: [
      {
        sequence: 1,
        deliveryId,
        receivedAt: collectedAt,
        payloadSha256: "a".repeat(64),
        evidenceKey: `github:workflow_job:${job.repositoryId}/${job.workflowRunId}/${job.jobId}/${deliveryId}`,
      },
    ],
    conflicts: [],
    historyTruncated: false,
  };
}

function readerFor(job: GitHubJobObservation): JobEvidenceReader {
  return { readJob: () => Promise.resolve(historyFor(job)) };
}

function configure(e: Env, mapping = { repositoryId: 123, repository, enabled: true }) {
  return e.MAPPING_CATALOG.get(e.MAPPING_CATALOG.idFromName(e.CATALOG_NAME)).replace(
    0,
    { version: 1, revision: 1, repositories: [mapping] },
    operatorRequester,
  );
}

function fleet(e: Env) {
  return e.RUNNER_FLEET.get(e.RUNNER_FLEET.idFromName(e.CATALOG_NAME));
}

it("projects escaped GitHub evidence and the original receipt without writing", async () => {
  const job = {
    ...observation(555, '<img src=x onerror="alert(1)">'),
    originalActor: null,
    triggeringActor: null,
  };
  const history = historyFor(job);
  const before = structuredClone(history);
  const readJob = vi.fn<JobEvidenceReader["readJob"]>().mockResolvedValue(history);
  const e = { ...environment(), JOB_EVIDENCE_READER: { readJob } };
  const ledger = e.EVENT_LEDGER!.get(e.EVENT_LEDGER!.idFromName(e.CATALOG_NAME));
  const ledgerHead = await ledger.head();

  const response = await handleRequest(detail(), e, key);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
  const html = await response.text();
  expect(html).toContain(`<a href="${gitHubUrl}" rel="noreferrer">`);
  expect(html).toContain("Completed");
  expect(html).toContain("Reported attempt 2 (unconfirmed)");
  expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  expect(html).not.toContain("<img");
  expect(html).not.toContain("untrusted-sender");
  expect(html).not.toContain("private-test-token");
  for (const value of Object.values(history.receipts[0]!)) expect(html).toContain(String(value));
  expect(readJob).toHaveBeenCalledExactlyOnceWith(123, 202, 303);

  expect(await (await handleRequest(detail(), e, key)).text()).toBe(html);
  expect(history).toEqual(before);
  expect(await ledger.head()).toEqual(ledgerHead);
});

it("shows the current Runner match beside separate GitHub, host and operator evidence", async () => {
  const e = {
    ...environment(),
    JOB_EVIDENCE_READER: readerFor(observation()),
    RUNNER_HEARTBEAT_BUDGET_SECONDS: "120",
  };
  await configure(e);
  const runners = fleet(e);
  expect(
    await runners.replace(0, { version: 1, revision: 1, machines: [machine] }, operatorRequester),
  ).toBe("saved");
  expect(
    await runners.enrollController(
      machine.id,
      0,
      { revision: 1, principalDigest: controllerPrincipal, evidenceRef: "fixture", enabled: true },
      operatorRequester,
    ),
  ).toBe("saved");
  await runners.transitionLifecycle(
    machine.id,
    { action: "drain", configRevision: 1, bindingRevision: 1, operationRevision: 0 },
    operatorRequester,
    120_000,
  );
  const report = await runners.controllerReport(machine.id, controllerPrincipal, {
    reportId: crypto.randomUUID(),
    operationId: "build-pc:2",
    revision: 2,
    observedAt: new Date().toISOString(),
    listener: "stopped",
    job: "idle",
    acceptingJobs: false,
  });
  if (typeof report === "string") throw new Error(report);

  const before = await runners.lifecycle(machine.id, 120_000);
  const response = await handleRequest(detail(), e, key);
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toContain("<dt>Current Runner configuration</dt><dd>Build Runner (build-pc)</dd>");
  expect(html).toContain("<dt>Runner configuration revision</dt><dd>2</dd>");
  expect(html).toContain("<dt>Machine that ran the job</dt><dd>Unknown</dd>");
  expect(html).toContain("<dt>Desired mode</dt><dd>maintenance</dd>");
  expect(html).toContain("<dt>Host report freshness</dt><dd>fresh</dd>");
  expect(html).toContain("<dt>Host-reported job</dt><dd>idle</dd>");
  expect(html).toContain(report.reportId);
  expect(html).toContain("<dt>GitHub Source Freshness</dt><dd>Unknown</dd>");
  expect(html).toContain("<dt>Original GitHub actor</dt><dd>workflow-owner (17)</dd>");
  expect(html).toContain("<dt>Triggering GitHub actor</dt><dd>rerun-initiator (23)</dd>");
  expect(html).toContain("<dt>Homer Attribution</dt><dd>Unattributed</dd>");
  expect(html).toContain(`<dt>Controller principal digest</dt><dd>${controllerPrincipal}</dd>`);
  expect(html).toContain(`<dt>Operator requester digest</dt><dd>${operatorRequester}</dd>`);
  const after = await runners.lifecycle(machine.id, 120_000);
  if (typeof before === "string" || typeof after === "string") throw new Error("Missing lifecycle");
  expect(after.history).toEqual(before.history);
  expect(after.observation.history).toEqual(before.observation.history);

  expect(
    await runners.replace(
      2,
      { version: 1, revision: 3, machines: [{ ...machine, runnerId: 556 }] },
      operatorRequester,
    ),
  ).toBe("saved");
  const changed = await (await handleRequest(detail(), e, key)).text();
  expect(changed).toContain("<dt>Current Runner configuration</dt><dd>Unknown</dd>");
  expect(changed).toContain("<dt>Machine that ran the job</dt><dd>Unknown</dd>");
  expect(changed).not.toContain("build-pc");
});

it.each([
  ["null Runner ID", null, 123, true, repository, repository],
  ["GitHub zero Runner ID", 0, 123, true, repository, repository],
  ["same alias and label with another Runner ID", 556, 123, true, repository, repository],
  ["same name under a different numeric Repository", 555, 999, true, repository, repository],
  ["disabled Repository", 555, 123, false, repository, repository],
  ["changed Repository name", 555, 123, true, "Zero-State-LLC/Other", repository],
  ["Runner configured for another Repository", 555, 123, true, repository, "Zero-State-LLC/Other"],
] as const)(
  "leaves the Machine Unknown for %s",
  async (_case, runnerId, repositoryId, enabled, mappingRepository, configuredRepository) => {
    const e = { ...environment(), JOB_EVIDENCE_READER: readerFor(observation(runnerId)) };
    await configure(e, { repositoryId, repository: mappingRepository, enabled });
    expect(
      await fleet(e).replace(
        0,
        { version: 1, revision: 1, machines: [{ ...machine, repository: configuredRepository }] },
        operatorRequester,
      ),
    ).toBe("saved");

    const response = await handleRequest(detail(), e, key);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<dt>Current Runner configuration</dt><dd>Unknown</dd>");
    expect(html).toContain("<dt>Machine that ran the job</dt><dd>Unknown</dd>");
    expect(html).not.toContain("build-pc");
  },
);

it.each(["conflicting_terminal_evidence", "conflicting_run_attempts", "history_limit"])(
  "shows Unknown with %s and keeps the receipt visible",
  async (conflict) => {
    const e = {
      ...environment(),
      JOB_EVIDENCE_READER: {
        readJob: () =>
          Promise.resolve({
            state: "unknown" as const,
            observation: observation(),
            receipts: [
              {
                sequence: 1,
                deliveryId: "72d3162e-cc78-11e3-81ab-4c9367dc0958",
                receivedAt: "2026-11-22T20:01:00Z",
                payloadSha256: "a".repeat(64),
                evidenceKey: "github:workflow_job:123/202/303/72d3162e-cc78-11e3-81ab-4c9367dc0958",
              },
            ],
            conflicts: [conflict],
            historyTruncated: conflict === "history_limit",
          }),
      },
    };
    const response = await handleRequest(detail(), e, key);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<dt>GitHub job state</dt><dd>Unknown</dd>");
    expect(html).toContain(conflict);
    expect(html).toContain("72d3162e-cc78-11e3-81ab-4c9367dc0958");
    expect(html).not.toContain(gitHubUrl);
    expect(html).not.toContain("<dd>Completed</dd>");
  },
);

it.each(["mapping read", "fleet read", "fleet lifecycle"] as const)(
  "retains the GitHub receipts when the current Runner %s fails",
  async (failure) => {
    const job = observation();
    const history = historyFor(job);
    const e = { ...environment(), JOB_EVIDENCE_READER: readerFor(job) };
    await configure(e);
    const runners = fleet(e);
    expect(
      await runners.replace(0, { version: 1, revision: 1, machines: [machine] }, operatorRequester),
    ).toBe("saved");
    const fail = () => {
      throw new Error("fixture backend details");
    };
    const { MAPPING_CATALOG, RUNNER_FLEET } = e;
    if (failure === "mapping read") {
      e.MAPPING_CATALOG = {
        idFromName: (name: string) => MAPPING_CATALOG.idFromName(name),
        get: () => ({ read: fail }),
      } as unknown as typeof MAPPING_CATALOG;
    } else {
      e.RUNNER_FLEET = {
        idFromName: (name: string) => RUNNER_FLEET.idFromName(name),
        get: () => ({
          read: failure === "fleet read" ? fail : () => runners.read(),
          lifecycle: fail,
        }),
      } as unknown as typeof RUNNER_FLEET;
    }

    const response = await handleRequest(detail(), e, key);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<dt>Current Runner configuration</dt><dd>Unknown</dd>");
    expect(html).toContain("<dt>GitHub job state</dt><dd>Completed</dd>");
    expect(html).toContain(history.receipts[0]!.deliveryId);
    expect(html).toContain(history.receipts[0]!.payloadSha256);
    expect(html).not.toContain("fixture backend details");
  },
);

it.each(["", "   "])("rejects a blank catalog name %j before catalog access", async (name) => {
  const e = { ...environment(), CATALOG_NAME: name };
  await expect(verifyAccessIdentity(read, e, false, key)).rejects.toThrow("access_not_configured");

  const request = new Request("https://homer.example/v1/catalog", {
    headers: { "Cf-Access-Jwt-Assertion": read },
  });
  const response = await handleRequest(request, e, key);
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "access_not_configured" });
});

it("shows verified receipts with no catalog name after authenticating the admin", async () => {
  const job = observation();
  const e = { ...environment(), CATALOG_NAME: "", JOB_EVIDENCE_READER: readerFor(job) };
  const idFromName = vi.fn();
  e.MAPPING_CATALOG = { idFromName } as unknown as Env["MAPPING_CATALOG"];
  const response = await handleRequest(detail(), e, key);
  expect(response.status).toBe(200);
  expect(idFromName).not.toHaveBeenCalled();
  const html = await response.text();
  expect(html).toContain("<dt>Current Runner configuration</dt><dd>Unknown</dd>");
  expect(html).toContain(job.provenance.deliveryId);
  expect((await handleRequest(detail(query, { headers: {} }), e, key)).status).toBe(401);

  const configRequest = new Request("https://homer.example/v1/admin/runners/config", {
    headers: { "Cf-Access-Jwt-Assertion": admin },
  });
  const configResponse = await handleRequest(configRequest, e, key);
  expect(configResponse.status).toBe(503);
  expect(await configResponse.json()).toEqual({ error: "access_not_configured" });
});

it("leaves the current Runner Unknown when more than one Machine matches", async () => {
  const e = { ...environment(), JOB_EVIDENCE_READER: readerFor(observation()) };
  await configure(e);
  const { RUNNER_FLEET } = e;
  const lifecycle = vi.fn();
  const machines = [machine, { ...machine, id: "build-pc-two" }];
  e.RUNNER_FLEET = {
    idFromName: (name: string) => RUNNER_FLEET.idFromName(name),
    get: () => ({
      read: () => Promise.resolve({ config: { version: 1, revision: 1, machines } }),
      lifecycle,
    }),
  } as unknown as typeof RUNNER_FLEET;

  const response = await handleRequest(detail(), e, key);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("<dt>Current Runner configuration</dt><dd>Unknown</dd>");
  expect(lifecycle).not.toHaveBeenCalled();
});

it.each(["completed", "conflicting", "truncated"] as const)(
  "rejects mismatched receipts in a %s history",
  async (kind) => {
    const history = historyFor(observation());
    const receipt = history.receipts[0]!;
    const deliveryId = "82d3162e-cc78-11e3-81ab-4c9367dc0958";
    const historyTruncated = kind === "truncated";
    const e = environment();
    for (const identity of ["124/202/303", "123/203/303", "123/202/304"]) {
      const JOB_EVIDENCE_READER: JobEvidenceReader = {
        readJob: () =>
          Promise.resolve({
            state: kind === "completed" ? "completed" : "unknown",
            observation: kind === "completed" ? history.observation : null,
            conflicts:
              kind === "conflicting"
                ? ["conflicting_terminal_evidence"]
                : historyTruncated
                  ? ["history_limit"]
                  : [],
            historyTruncated,
            receipts: [
              receipt,
              {
                ...receipt,
                sequence: 2,
                deliveryId,
                evidenceKey: `github:workflow_job:${identity}/${deliveryId}`,
              },
            ],
          }),
      };
      const response = await handleRequest(detail(), { ...e, JOB_EVIDENCE_READER }, key);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "job_evidence_unavailable" });
    }
  },
);

it.each(["Zero-State-LLC/.", "Zero-State-LLC/.."])(
  "rejects a dot-segment Repository %s",
  async (repository) => {
    const job = {
      ...observation(),
      repository,
      evidenceUrl: `https://github.com/${repository}/actions/runs/202/job/303`,
    };
    const e = { ...environment(), JOB_EVIDENCE_READER: readerFor(job) };
    const response = await handleRequest(detail(), e, key);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "job_evidence_unavailable" });
  },
);

it("lets an unexpected render error propagate", async () => {
  const job = {
    ...observation(),
    get jobName(): string {
      throw new Error("fixture render failure");
    },
  };
  const e = { ...environment(), JOB_EVIDENCE_READER: readerFor(job) };
  await expect(handleRequest(detail(), e, key)).rejects.toThrow("fixture render failure");
});

it("returns a bounded error for inaccessible or mismatched evidence", async () => {
  const job = observation();
  const readers = [
    { readJob: () => Promise.reject(new Error("fixture backend details")) },
    readerFor({ ...job, jobId: 304 }),
    readerFor({ ...job, repositoryId: 999 }),
    readerFor({ ...job, evidenceUrl: "javascript:alert(1)" }),
  ];
  for (const JOB_EVIDENCE_READER of readers) {
    const response = await handleRequest(detail(), { ...environment(), JOB_EVIDENCE_READER }, key);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "job_evidence_unavailable" });
  }
});
