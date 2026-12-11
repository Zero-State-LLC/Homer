import { expect, it } from "vitest";
import { canonicalJsonBytes } from "@zs-home/shared-contracts/work-routing";
import {
  createWorkRouter,
  orderBatchReceipts,
  projectReplaySnapshot,
  projectWorkRequest,
} from "../src/index.js";
import { limits, snapshot, first } from "./decision-fixture.js";

const router = createWorkRouter(limits);
const decoder = new TextDecoder();
function replay(input: unknown) {
  const projected = projectReplaySnapshot(input);
  const stored = decoder.decode(canonicalJsonBytes(projected));
  const reloaded: unknown = JSON.parse(stored);
  const original = router.route(input);
  expect(router.route(reloaded)).toEqual(original);
  return { projected, stored, receipt: decoder.decode(original) };
}
it("redacts observed labels across the three lists while preserving equality and freshness", () => {
  const s = snapshot();
  const d = s.descriptions[0]!;
  const h = d.harnesses.find((h) => h.harnessId === "codex")!;
  const unused = "private-host",
    collision = "unreviewed-host.1",
    wrong = "private-wrong-host",
    unreviewedModel = "private-model",
    version = "https://example.invalid/private";
  const notes = { owner: "private-owner", login: "private-login" };
  const input = {
    ...s,
    request: {
      ...s.request,
      who: "private-who",
      requestedBy: { sourceAccount: "private-account", actorId: "private-actor" },
      pain: "private-prose",
    },
    descriptions: [
      {
        ...d,
        ...notes,
        harnesses: d.harnesses.map((x) => (x === h ? { ...x, version } : x)),
        localModels: { complete: true, modelIds: [first.modelId, unreviewedModel] },
      },
      {
        ...d,
        hostId: unused,
        harnesses: [{ harnessId: "private-harness", version, installed: true }],
        credentials: [{ name: "PRIVATE_CREDENTIAL", available: true }],
        restrictsEgress: "private-invalid-egress",
      },
      { ...d, hostId: unused },
    ],
    qualifications: [
      { ...s.qualifications[0], hostId: wrong, extra: "private-q" },
      { profileId: "private-profile", hostId: collision, outcome: "private-outcome" },
    ],
    capacity: [{ ...s.capacity[0], hostId: unused, extra: "private-c" }],
  };
  const { projected, stored, receipt } = replay(input);
  for (const canary of [
    unused,
    collision,
    wrong,
    unreviewedModel,
    version,
    "private-harness",
    "PRIVATE_CREDENTIAL",
    "private-profile",
    "private-invalid-egress",
    "private-outcome",
    "private-owner",
    "private-login",
    "private-who",
    "private-account",
    "private-actor",
    "private-prose",
    "private-q",
    "private-c",
  ]) {
    expect(JSON.stringify(input)).toContain(canary);
    expect(stored).not.toContain(canary);
    expect(receipt).not.toContain(canary);
  }
  expect(projected).toMatchObject({
    descriptions: [
      { localModels: { modelIds: [first.modelId, "unreviewed-model.1"] } },
      { hostId: "unreviewed-host.2" },
      { hostId: "unreviewed-host.2" },
    ],
    capacity: [{ hostId: "unreviewed-host.2" }],
  });
  const mismatch = replay({ ...s, qualifications: [{ ...s.qualifications[0], hostId: wrong }] });
  expect(mismatch.receipt).toContain("not_qualified");
  expect(mismatch.stored).not.toContain(wrong);
});
it("allocates distinct sentinels around reviewed and observed values and preserves duplicate models", () => {
  const s = snapshot(),
    d = s.descriptions[0]!;
  const result = replay({
    ...s,
    profiles: [{ ...first, modelId: "unreviewed-model.1" }],
    descriptions: [
      {
        ...d,
        localModels: {
          complete: true,
          modelIds: ["private", "unreviewed-model.2", "private", "unreviewed-model.1"],
        },
      },
    ],
  });
  expect(result.projected).toMatchObject({
    descriptions: [
      {
        localModels: {
          modelIds: [
            "unreviewed-model.3",
            "unreviewed-model.4",
            "unreviewed-model.3",
            "unreviewed-model.1",
          ],
        },
      },
    ],
  });
  expect(result.receipt).toContain("description_unknown");
});
it("derives no replay trust from any invalid profile inventory", () => {
  const s = snapshot(),
    hostId = "private-laptop";
  const profile = { ...first, hostId };
  for (const profiles of [
    [{ ...profile, owner: "private-owner" }],
    [{ hostId }],
    [profile, profile],
    Array.from({ length: 257 }, (_, i) => ({ ...profile, profileId: "p" + i })),
  ]) {
    const input = { ...s, profiles, capacity: [{ ...s.capacity[0], hostId }] };
    const result = replay(input);
    expect(result.projected).toMatchObject({ profiles: [{}] });
    expect(result.receipt).toContain("inventory_unknown");
    expect(result.stored).not.toContain(hostId);
  }
  expect(replay({ ...s, profiles: [] }).projected).toMatchObject({ profiles: [] });
});
it("preserves invalid reviewed shapes, observed leaf failures, and array cardinality", () => {
  const s = snapshot(),
    rule = s.policy.rules[0]!;
  for (const [policy, expected] of [
    [{ ...s.policy, extra: "private" }, {}],
    [{ ...s.policy, maxAgeMs: { ...s.policy.maxAgeMs, extra: "private" } }, { maxAgeMs: {} }],
    [{ ...s.policy, rules: [{ ...rule, extra: "private" }] }, { rules: [{}] }],
    [
      {
        ...s.policy,
        rules: [
          {
            ...rule,
            grants: [{ ...rule.grants[0], extra: "private" }],
            permissionPolicyIds: ["valid", "private!"],
          },
        ],
      },
      { rules: [{ grants: [{}], permissionPolicyIds: ["valid", {}] }] },
    ],
  ] as const) {
    const result = replay({ ...s, policy, capacity: [false, { hostId: "invalid!" }] });
    expect(result.projected).toMatchObject({ policy: expected, capacity: [{}, { hostId: {} }] });
    expect(result.stored).not.toContain("private");
  }
});
it("reproduces every per-request receipt in a single deterministic batch order", () => {
  const s = snapshot(),
    go = (request: unknown) => router.route({ ...s, request: projectWorkRequest(request) });
  const a = { ...s.request, requestId: "WR-2026-12-10-a" },
    z = { ...a, requestId: "WR-2026-12-10-z" };
  const assigned = go(a),
    denied = go({ ...a, riskTier: "high" }),
    lastId = go(z),
    missing = go(null),
    incomplete = go({ requestId: a.requestId });
  // At equal IDs, the assigned receipt starts with {"abstention":null} and the denied
  // receipt with {"abstention":{...}}. ASCII 'n' precedes '{'.
  const expected = [assigned, denied, lastId, missing, incomplete];
  for (const input of [
    [incomplete, lastId, denied, missing, assigned],
    expected,
    [...expected].reverse(),
  ]) {
    const before = [...input];
    expect(orderBatchReceipts(input)).toEqual(expected);
    expect(input).toEqual(before);
  }
  expect(missing).toEqual(incomplete);
  expect(orderBatchReceipts([])).toEqual([]);
});
it("orders distinct null-request receipts by canonical bytes and keeps equal receipts", () => {
  const unknown = router.route({}),
    unreadable = router.route({ ...snapshot(), request: {} });
  // The first unequal bytes are in request_unknown and snapshot_unknown.
  const expected = [unreadable, unknown, unknown];
  expect(unknown).not.toEqual(unreadable);
  expect(orderBatchReceipts([...expected].reverse())).toEqual(expected);
});
it("keeps decisions invariant under permutations of all reviewed sets and observed facts", () => {
  const s = snapshot(),
    rule = s.policy.rules[0]!,
    d = s.descriptions[0]!;
  const input = {
    ...s,
    policy: {
      ...s.policy,
      rules: [
        { ...rule, riskTier: "medium" },
        { ...rule, permissionPolicyIds: ["curator-other", "curator-default"] },
      ],
    },
    descriptions: [
      { ...d, localModels: { complete: true, modelIds: ["unreviewed", first.modelId] } },
      ...s.descriptions.slice(1),
    ],
  };
  const permuted: unknown = JSON.parse(JSON.stringify(input), (_k: string, v: unknown) =>
    Array.isArray(v) ? v.reverse() : v,
  );
  expect(replay(input).receipt).toBe(replay(permuted).receipt);
  expect(replay(input).projected).toMatchObject({
    policy: { rules: [{}, { permissionPolicyIds: ["curator-other", "curator-default"] }] },
  });
});
