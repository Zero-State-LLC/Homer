import { expect, it } from "vitest";
import {
  deriveRunnerJobTiming,
  latestReceipt,
  parseRunnerJobSample,
  projectRunnerTimings,
  type RunnerJobSample,
  type RunnerTimingOptions,
} from "../src/runner-performance.js";

const sha = "a".repeat(40);
const env: NonNullable<RunnerJobSample["environment"]> = {
  os: "linux",
  architecture: "x64",
  cacheMode: "warm",
  workflowRevision: sha,
  toolchainRevision: "node-24",
  imageRevision: "image-digest-001",
};
const options: RunnerTimingOptions = {
  asOf: "2026-11-22T16:00:00Z",
  lastSuccessAt: "2026-11-22T15:01:00Z",
  maxAgeSeconds: 7200,
};
function sample(overrides: Partial<RunnerJobSample> = {}): RunnerJobSample {
  return {
    version: 1,
    repositoryId: 123,
    workflowRunId: 456,
    workflowId: 789,
    jobId: 101,
    runAttempt: 1,
    jobName: "build",
    headSha: sha,
    runnerId: 555,
    runnerGroupId: 1,
    status: "completed",
    conclusion: "success",
    createdAt: "2026-11-22T14:00:00Z",
    startedAt: "2026-11-22T14:00:10Z",
    completedAt: "2026-11-22T14:00:30Z",
    collectedAt: "2026-11-22T15:00:00Z",
    evidenceUrl: "https://github.com/Zero-State-LLC/Homer/actions/runs/456/job/101",
    environment: { ...env },
    provenance: {
      sourceSystem: "github",
      sourceObjectId: "101",
      sourceUrl: "https://github.com/Zero-State-LLC/Homer/actions/runs/456",
      collector: "fixture",
      collectorVersion: "1",
      deliveryId: "test-delivery-1",
    },
    ...overrides,
  };
}
function batch(count: number): RunnerJobSample[] {
  return Array.from({ length: count }, (_, i) =>
    sample({
      workflowRunId: 1000 + i,
      jobId: 2000 + i,
      evidenceUrl: "https://github.com/Zero-State-LLC/Homer/actions/runs/" + (1000 + i),
      provenance: {
        ...sample().provenance,
        sourceObjectId: String(2000 + i),
        deliveryId: String(i),
      },
      completedAt: "2026-11-22T14:00:" + String(20 + (i % 30)).padStart(2, "0") + "Z",
    }),
  );
}
it("derives creation-to-start proxy, execution and end-to-end separately", () => {
  expect(deriveRunnerJobTiming(sample())).toEqual({
    creationToStartMs: 10000,
    executionMs: 20000,
    endToEndMs: 30000,
    warnings: [],
  });
});
it("refuses reversed or future-inconsistent source timestamps", () => {
  const reversed = deriveRunnerJobTiming(sample({ completedAt: "2026-11-22T13:59:00Z" }));
  expect(reversed.executionMs).toBeNull();
  expect(reversed.endToEndMs).toBeNull();
  expect(reversed.warnings).toContain("reversed_execution");
  const future = deriveRunnerJobTiming(sample({ startedAt: "2026-11-22T15:01:00Z" }));
  expect(future.creationToStartMs).toBeNull();
  expect(future.executionMs).toBeNull();
  expect(future.warnings).toContain("future_started_at");
  expect(deriveRunnerJobTiming(sample({ startedAt: null })).executionMs).toBeNull();
});
it("validates strict source evidence and refuses unsafe identity and URL values", () => {
  expect(parseRunnerJobSample(sample())).toEqual(sample());
  for (const wrong of [
    { ...sample(), repositoryId: Number.MAX_SAFE_INTEGER + 1 },
    { ...sample(), headSha: "short" },
    { ...sample(), jobName: "a\nsecret" },
    { ...sample(), evidenceUrl: "https://github.com.evil.test/action" },
    { ...sample(), evidenceUrl: "http://github.com/org/repo" },
    { ...sample(), createdAt: "2026-02-30T14:00:00Z" },
    { ...sample(), extra: "unsupported" },
    { ...sample(), environment: { ...env, unexpected: 1 } },
    { ...sample(), provenance: { ...sample().provenance, sourceSystem: "untrusted" } },
  ])
    expect(() => parseRunnerJobSample(wrong)).toThrow("invalid_runner_measurement");
});
it("tracks distinct reruns but deduplicates identical observations", () => {
  const a = sample();
  const b = sample({ runAttempt: 2 });
  const report = projectRunnerTimings([a, a, b], options);
  expect(report).toHaveLength(1);
  expect(report[0]).toMatchObject({ distinctAttempts: 2, successfulTimings: 2 });
});
it("refuses to pick a winner from conflicting evidence for one attempt", () => {
  const a = sample();
  const b = sample({ completedAt: "2026-11-22T14:00:50Z" });
  const report = projectRunnerTimings([a, b], options);
  expect(report[0]).toMatchObject({ distinctAttempts: 0, successfulTimings: 0 });
  expect(report[0]!.warnings).toContain("conflicting_attempt_evidence");
});
it("counts redeliveries once and keeps the first 50 distinct evidence URLs in sorted order", () => {
  const evidenceBase = "https://github.com/example/ci/actions/runs/456";
  const original = sample({ evidenceUrl: evidenceBase + "/job/101" });
  const redeliveries = Array.from({ length: 51 }, (_, index) =>
    sample({
      headSha: sha.toUpperCase(),
      collectedAt: "2026-11-22T15:01:00Z",
      evidenceUrl: evidenceBase + "?receipt=" + index,
      provenance: {
        ...original.provenance,
        sourceUrl: evidenceBase,
        collectorVersion: "2",
        deliveryId: "redelivery-" + index,
      },
    }),
  );
  const input = [original, ...redeliveries, original, redeliveries[0]!];
  const sortedUrls = [original, ...redeliveries]
    .map((observation) => observation.evidenceUrl)
    .sort();
  const report = projectRunnerTimings(input, options);
  expect(report).toHaveLength(1);
  expect(report[0]).toMatchObject({
    headSha: sha,
    distinctAttempts: 1,
    successfulTimings: 1,
  });
  expect(report[0]?.evidenceUrls).toEqual(sortedUrls.slice(0, 50));
  expect(report[0]!.warnings).not.toContain("conflicting_attempt_evidence");
  expect(projectRunnerTimings([...input].reverse(), options)).toEqual(report);

  const rerun = sample({ runAttempt: 2, evidenceUrl: evidenceBase });
  expect(projectRunnerTimings([...input, rerun], options)[0]?.evidenceUrls).toEqual([
    rerun.evidenceUrl,
    ...sortedUrls.slice(0, 49),
  ]);
});

it("uses the latest receipt to validate timing regardless of input order", () => {
  const early = sample({ collectedAt: "2026-11-22T14:00:29Z" });
  const later = sample();
  const report = projectRunnerTimings([early, later], { ...options, minP50: 1 });
  expect(report[0]).toMatchObject({
    distinctAttempts: 1,
    successfulTimings: 1,
    p50ExecutionMs: 20000,
    warnings: ["insufficient_p95_samples"],
  });
  expect(projectRunnerTimings([later, early], { ...options, minP50: 1 })).toEqual(report);
});

it.each(["2026-11-22T15:00:00.123001Z", "2026-11-22T15:00:00.123999Z"])(
  "breaks collection millisecond ties by canonical receipt order (%s)",
  (collectedAt) => {
    const a = parseRunnerJobSample(sample({ collectedAt: "2026-11-22T15:00:00.123001Z" }));
    const b = parseRunnerJobSample(
      reordered({
        ...a,
        collectedAt,
        evidenceUrl: a.evidenceUrl + "?receipt=2",
        provenance: reordered({ ...a.provenance, deliveryId: "test-delivery-2" }),
      }),
    );
    // The summary combines URLs and does not expose the selected receipt.
    expect(latestReceipt(a, b)).toBe(a);
    expect(latestReceipt(b, a)).toBe(a);
    const report = projectRunnerTimings([a, b], options);
    expect(report).toMatchObject([
      { distinctAttempts: 1, successfulTimings: 1, evidenceUrls: [a.evidenceUrl, b.evidenceUrl] },
    ]);
    expect(projectRunnerTimings([b, a], options)).toEqual(report);
  },
);

it("groups distinct attempts whose commit SHA differs only in case", () => {
  const upper = sample({ headSha: sha.toUpperCase(), runAttempt: 2 });
  expect(parseRunnerJobSample(upper).headSha).toBe(sha);
  expect(projectRunnerTimings([upper, sample()], options)).toMatchObject([
    { headSha: sha, distinctAttempts: 2, successfulTimings: 2 },
  ]);
});

it.each<Partial<RunnerJobSample>>([
  { conclusion: "failure" },
  { runnerGroupId: 2 },
  { headSha: "b".repeat(40) },
])("still flags a conflicting Job Attempt with changed fields %j", (changed) => {
  const original = sample();
  const conflict = sample({ ...changed, collectedAt: "2026-11-22T15:01:00Z" });
  const report = projectRunnerTimings([original, conflict], options);
  expect(report).toHaveLength(changed.headSha ? 2 : 1);
  for (const summary of report) {
    expect(summary).toMatchObject({ distinctAttempts: 0, successfulTimings: 0 });
    expect(summary.warnings).toContain("conflicting_attempt_evidence");
  }
});

it("truncates fractional UTC instants to milliseconds for timing and freshness", () => {
  const fractional = sample({
    createdAt: "2026-11-22T14:00:00.5Z",
    startedAt: "2026-11-22T14:00:10.123456Z",
    completedAt: "2026-11-22T14:00:30.987654321Z",
    collectedAt: "2026-11-22T15:00:00.5Z",
  });
  expect(deriveRunnerJobTiming(fractional)).toEqual({
    creationToStartMs: 9623,
    executionMs: 20864,
    endToEndMs: 30487,
    warnings: [],
  });
  const freshnessOptions = {
    ...options,
    asOf: "2026-11-22T16:00:00.5Z",
    lastSuccessAt: "2026-11-22T15:00:00.500999Z",
    maxAgeSeconds: 3600,
    minP50: 1,
  };
  expect(projectRunnerTimings([fractional], freshnessOptions)).toMatchObject([
    { freshness: "fresh", status: "ready", p50ExecutionMs: 20864 },
  ]);
  expect(
    projectRunnerTimings([fractional], {
      ...freshnessOptions,
      asOf: "2026-11-22T16:00:00.501Z",
    }),
  ).toMatchObject([{ freshness: "stale", p50ExecutionMs: null }]);
});

it.each(["2026-02-30T14:00:00.5Z", "2026-11-22T14:00:00.1234567890Z"])(
  "rejects invalid fractional UTC instants %s",
  (completedAt) => {
    expect(() => parseRunnerJobSample(sample({ completedAt }))).toThrow(
      "invalid_runner_measurement",
    );
  },
);

it.each([
  "\r\n",
  "\t",
  "\u001b",
  "\u007f",
  "\u0085",
  " ",
  "\u00a0",
  "\u200b",
  "\u200f",
  "\u202e",
  "\u2066",
  "\u2069",
  "\u{e0001}",
  "a".repeat(1024),
])("rejects unsafe evidence and Provenance URLs (case %#)", (unsafe) => {
  const url = "https://github.com/example/ci/" + unsafe + "actions";
  const original = sample();
  expect(() => parseRunnerJobSample({ ...original, evidenceUrl: url })).toThrow(
    "invalid_runner_measurement",
  );
  expect(() =>
    parseRunnerJobSample({ ...original, provenance: { ...original.provenance, sourceUrl: url } }),
  ).toThrow("invalid_runner_measurement");
});

it.each(["build\u0085job", "CI\u009fchecks"])(
  "accepts C1 characters in job names %j",
  (jobName) => {
    const input = sample({ jobName });
    expect(parseRunnerJobSample(input)).toEqual(input);
  },
);

it("reports p50 only after 20 comparable samples and p95 only after 100", () => {
  for (const count of [0, 19, 20, 99, 100]) {
    const report = projectRunnerTimings(batch(count), options);
    if (count === 0) {
      expect(report).toEqual([]);
      continue;
    }
    expect(report[0]!.successfulTimings).toBe(count);
    expect(report[0]!.p50ExecutionMs === null).toBe(count < 20);
    expect(report[0]!.p95ExecutionMs === null).toBe(count < 100);
    expect(report[0]!.status).toBe(count >= 20 ? "ready" : "insufficient_samples");
  }
});
it("uses deterministic nearest-rank percentiles with ties", () => {
  const input = batch(5);
  const out = projectRunnerTimings(input, { ...options, minP50: 1, minP95: 1 })[0]!;
  // completion seconds: 20,21,22,23,24; start at 10 seconds
  expect(out.p50ExecutionMs).toBe(12000);
  expect(out.p95ExecutionMs).toBe(14000);
});
it("keeps failures, cancellations and queued jobs out of successful timing percentiles", () => {
  const xs = [
    sample({ jobId: 1, workflowRunId: 1 }),
    sample({ jobId: 2, workflowRunId: 2, conclusion: "failure" }),
    sample({ jobId: 3, workflowRunId: 3, conclusion: "cancelled" }),
    sample({
      jobId: 4,
      workflowRunId: 4,
      status: "queued",
      conclusion: null,
      startedAt: null,
      completedAt: null,
    }),
    sample({ jobId: 5, workflowRunId: 5, startedAt: null }),
  ];
  const out = projectRunnerTimings(xs, { ...options, minP50: 1, minP95: 1 })[0]!;
  expect(out).toMatchObject({
    distinctAttempts: 5,
    successfulTimings: 1,
    failedAttempts: 1,
    cancelledAttempts: 1,
    pendingAttempts: 1,
    missingTiming: 1,
    p50ExecutionMs: 20000,
  });
});
it("abstains when freshness is stale or missing instead of displaying percentiles", () => {
  const xs = batch(100);
  const stale = projectRunnerTimings(xs, { ...options, maxAgeSeconds: 1 })[0]!;
  expect(stale).toMatchObject({
    status: "stale",
    freshness: "stale",
    p50ExecutionMs: null,
    p95ExecutionMs: null,
  });
  const unknown = projectRunnerTimings(xs, { ...options, lastSuccessAt: null })[0]!;
  expect(unknown.freshness).toBe("unknown");
  expect(unknown.p50ExecutionMs).toBeNull();
});
it("does not compare unknown OS, toolchain, cache or runner IDs", () => {
  for (const override of [
    { environment: null },
    { runnerId: null },
    { environment: { ...env, cacheMode: "unknown" as const } },
    { environment: { ...env, workflowRevision: null } },
    { headSha: null },
  ]) {
    const xs = batch(100).map((x) => ({ ...x, ...override }));
    const report = projectRunnerTimings(xs, options)[0]!;
    expect(report.status).toBe("incomparable");
    expect(report.p50ExecutionMs).toBeNull();
    expect(report.p95ExecutionMs).toBeNull();
  }
});
it("separates cache modes and revisions and never modifies caller-owned evidence", () => {
  const a = sample({ workflowRunId: 1, jobId: 1 });
  const b = sample({ workflowRunId: 2, jobId: 2, environment: { ...env, cacheMode: "cold" } });
  const c = sample({
    workflowRunId: 3,
    jobId: 3,
    environment: { ...env, toolchainRevision: "node-26" },
  });
  const input = [a, b, c];
  const before = structuredClone(input);
  const result = projectRunnerTimings(input, { ...options, minP50: 1, minP95: 1 });
  expect(result).toHaveLength(3);
  expect(new Set(result.map((x) => x.key)).size).toBe(3);
  result[0]!.evidenceUrls.push("https://github.com/changed");
  expect(input).toEqual(before);
});
it("rejects unbounded batch sizes and invalid configured thresholds", () => {
  expect(() => projectRunnerTimings(batch(1), { ...options, minP50: 0 })).toThrow();
  expect(() => projectRunnerTimings(batch(1), { ...options, asOf: "bad" })).toThrow();
  expect(() => projectRunnerTimings(Array(10001).fill(sample()), options)).toThrow(
    "too_many_runner_samples",
  );
});
function reordered<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).reverse()) as T;
}
it("treats equal evidence in another property order as one attempt in one group", () => {
  const a = sample();
  const b = reordered({
    ...sample(),
    environment: reordered({ ...env }),
    provenance: reordered(sample().provenance),
  });
  const same = projectRunnerTimings([a, b], { ...options, minP50: 1, minP95: 1 });
  expect(same).toHaveLength(1);
  expect(same[0]).toMatchObject({ distinctAttempts: 1, successfulTimings: 1 });
  expect(same[0]!.warnings).not.toContain("conflicting_attempt_evidence");
  const rerun = reordered({
    ...sample({ workflowRunId: 457, jobId: 102 }),
    environment: reordered({ ...env }),
  });
  const grouped = projectRunnerTimings([a, rerun], { ...options, minP50: 1, minP95: 1 });
  expect(grouped).toHaveLength(1);
  expect(grouped[0]!.distinctAttempts).toBe(2);
  expect(JSON.stringify(parseRunnerJobSample(b))).toBe(JSON.stringify(parseRunnerJobSample(a)));
});
it("keeps creation-time warnings when the execution time is valid", () => {
  const late = projectRunnerTimings([sample({ createdAt: "2026-11-22T14:01:00Z" })], {
    ...options,
    minP50: 1,
    minP95: 1,
  })[0]!;
  expect(late).toMatchObject({ status: "ready", successfulTimings: 1, p50ExecutionMs: 20000 });
  expect(late.warnings).toContain("reversed_creation_to_start");
  expect(late.warnings).toContain("reversed_end_to_end");
  const missing = projectRunnerTimings([sample({ createdAt: null })], {
    ...options,
    minP50: 1,
    minP95: 1,
  })[0]!;
  expect(missing.successfulTimings).toBe(1);
  expect(missing.warnings).toContain("missing_created_at");
});
it("does not count skipped, neutral or unknown outcomes as failures", () => {
  const xs = [
    sample({ jobId: 1, workflowRunId: 1, conclusion: "skipped" }),
    sample({ jobId: 2, workflowRunId: 2, conclusion: "neutral" }),
    sample({ jobId: 3, workflowRunId: 3, conclusion: "action_required" }),
    sample({ jobId: 4, workflowRunId: 4, conclusion: null }),
    sample({ jobId: 5, workflowRunId: 5, conclusion: "failure" }),
  ];
  const out = projectRunnerTimings(xs, { ...options, minP50: 1, minP95: 1 })[0]!;
  expect(out).toMatchObject({
    distinctAttempts: 5,
    successfulTimings: 0,
    failedAttempts: 1,
    skippedOrNeutralAttempts: 2,
    unknownOutcomeAttempts: 2,
  });
});
it("flags a conflicting attempt in every bucket it touches, whatever the input order", () => {
  const a = sample({ runnerId: 5 });
  const b = sample({ runnerId: 6 });
  const forward = projectRunnerTimings([a, b], { ...options, minP50: 1, minP95: 1 });
  const backward = projectRunnerTimings([b, a], { ...options, minP50: 1, minP95: 1 });
  expect(forward).toEqual(backward);
  expect(forward.map((summary) => summary.runnerId).sort()).toEqual([5, 6]);
  for (const summary of forward) {
    expect(summary).toMatchObject({ distinctAttempts: 0, successfulTimings: 0 });
    expect(summary.warnings).toContain("conflicting_attempt_evidence");
  }
});
