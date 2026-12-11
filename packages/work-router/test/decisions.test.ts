import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createWorkRouter, projectReplaySnapshot } from "../src/index.js";

import { limits, ages, now, first, second, snapshot } from "./decision-fixture.js";
const bytes = (s: unknown) => {
  const router = createWorkRouter(limits);
  const original = router.route(s);
  expect(router.route(s)).toEqual(original);
  const projected = projectReplaySnapshot(s);
  expect(router.route(projected)).toEqual(original);
  // Every array in the replay snapshot is order-insensitive during evaluation (T25).
  const reversed: unknown = JSON.parse(JSON.stringify(projected), (_key: string, value: unknown) =>
    Array.isArray(value) ? value.reverse() : value,
  );
  expect(router.route(reversed)).toEqual(original);
  return original;
};
type Receipt = {
  candidates: {
    profileId: string;
    reasonCode: string;
    rank: number | null;
    evidence: Record<string, unknown>;
  }[];
  abstention: { reasonCode: string } | null;
  assignment: { profileId: string } | null;
};
const receipt = (s: unknown) => JSON.parse(new TextDecoder().decode(bytes(s))) as Receipt;

const sample = snapshot();
const d = sample.descriptions[0]!;
const q = sample.qualifications[0]!;
const c = sample.capacity[0]!;
const rule = sample.policy.rules[0]!;
const one = { ...sample, profiles: [first] };
const changeProfile = (overrides: Partial<typeof first>) => ({
  profiles: [{ ...first, ...overrides }],
});
const cases: [string, string, Record<string, unknown>][] = [
  ["ungranted profile", "policy_denied", changeProfile({ profileId: "other" })],
  [
    "permission denied before catalog",
    "policy_denied",
    changeProfile({ permissionPolicyId: "curator-strict" }),
  ],
  [
    "unsupported permission policy",
    "capability_mismatch",
    {
      ...changeProfile({ permissionPolicyId: "curator-strict" }),
      policy: { ...sample.policy, rules: [{ ...rule, permissionPolicyIds: ["curator-strict"] }] },
    },
  ],
  [
    "unsupported harness and provider pair",
    "capability_mismatch",
    changeProfile({ harnessId: "claude-code" }),
  ],
  [
    "inherited catalog property",
    "capability_mismatch",
    changeProfile({ harnessId: "constructor" }),
  ],
  ["missing host", "description_unknown", { descriptions: [] }],
  [
    "malformed and valid rows sharing a key",
    "description_unknown",
    { descriptions: [d, { hostId: d.hostId }] },
  ],
  [
    "oversized observed list",
    "description_unknown",
    { descriptions: [d, ...Array.from({ length: 256 }, () => ({}))] },
  ],
  [
    "malformed unused harness row",
    "description_unknown",
    {
      descriptions: [
        {
          ...d,
          harnesses: [...d.harnesses, { harnessId: "unused", installed: false, version: "bogus" }],
        },
      ],
    },
  ],
  ["missing catalog entry", "description_unknown", { descriptions: [{ ...d, credentials: [] }] }],
  [
    "future host report",
    "description_unknown",
    { descriptions: [{ ...d, observedAtMs: now + 1 }] },
  ],
  [
    "stale host report",
    "description_stale",
    { descriptions: [{ ...d, observedAtMs: now - ages.description - 1 }] },
  ],
  [
    "unknown runtime before false egress",
    "description_unknown",
    { descriptions: [{ ...d, containerRuntime: null, restrictsEgress: false }] },
  ],
  ["egress denied", "capability_mismatch", { descriptions: [{ ...d, restrictsEgress: false }] }],
  [
    "installed version mismatch",
    "capability_mismatch",
    changeProfile({ harnessVersion: "0.42.1" }),
  ],
  [
    "unknown credential",
    "description_unknown",
    {
      descriptions: [{ ...d, credentials: d.credentials.map((k) => ({ ...k, available: null })) }],
    },
  ],
  [
    "missing credential",
    "capability_mismatch",
    {
      descriptions: [{ ...d, credentials: d.credentials.map((k) => ({ ...k, available: false })) }],
    },
  ],
  [
    "unknown local model",
    "description_unknown",
    {
      ...changeProfile({ modelProviderId: "local" }),
      descriptions: [{ ...d, localModels: { complete: false, modelIds: [] } }],
    },
  ],
  [
    "provably missing local model",
    "capability_mismatch",
    changeProfile({ modelProviderId: "local" }),
  ],
  ["no qualification", "qualification_unknown", { qualifications: [] }],
  ["duplicate qualification", "qualification_unknown", { qualifications: [q, q] }],
  [
    "future qualification before mismatch",
    "qualification_unknown",
    { qualifications: [{ ...q, qualifiedAtMs: now + 1, hostId: "other" }] },
  ],
  [
    "old wrong-host qualification",
    "not_qualified",
    { qualifications: [{ ...q, hostId: "private-other-host", qualifiedAtMs: 0 }] },
  ],
  [
    "wrong revision",
    "not_qualified",
    { qualifications: [{ ...q, profileRevision: q.profileRevision + 1 }] },
  ],
  ["failed qualification", "not_qualified", { qualifications: [{ ...q, outcome: "failed" }] }],
  [
    "stale qualification",
    "qualification_stale",
    { qualifications: [{ ...q, qualifiedAtMs: now - ages.qualification - 1 }] },
  ],
  ["missing capacity", "capacity_unknown", { capacity: [] }],
  ["duplicate capacity", "capacity_unknown", { capacity: [c, c] }],
  ["future capacity", "capacity_unknown", { capacity: [{ ...c, observedAtMs: now + 1 }] }],
  [
    "stale capacity before saturation",
    "capacity_stale",
    { capacity: [{ ...c, observedAtMs: now - ages.capacity - 1, inFlight: 10 }] },
  ],
  ["saturated capacity", "at_capacity", { capacity: [{ ...c, inFlight: c.maxConcurrent }] }],
];
it.each(cases)("%s", (_name, reasonCode, changes) => {
  const result = receipt({ ...one, ...changes });
  expect(result).toMatchObject({
    assignment: null,
    abstention: { reasonCode: "no_eligible_candidates" },
    candidates: [{ rank: null, reasonCode }],
  });
  expect(JSON.stringify(result)).not.toContain("private-other-host");
});
it("preserves each earlier gate's evidence when capacity is missing", () => {
  const result = receipt({
    ...sample,
    capacity: [],
    qualifications: [{ ...q, outcome: "failed" }, sample.qualifications[1]],
  });
  expect(result.candidates.map((c) => c.reasonCode)).toEqual([
    "not_qualified",
    "capacity_unknown",
    "description_unknown",
  ]);
  expect(result.candidates[0]?.evidence.capacity).toBeNull();
  expect(result.candidates[1]?.evidence.capacity).toEqual({
    observedAtMs: null,
    maxConcurrent: null,
    inFlight: null,
  });
  expect(result.candidates[2]?.evidence.qualification).toBeNull();
});
it("ranks by priority, descending headroom, host ID and profile ID under permutations", () => {
  for (const [priority, headroom, host, winner] of [
    [2, 9, "aaa", first],
    [1, 3, "zzz", second],
    [1, 2, "aaa", second],
    [1, 2, "galadriel", first],
  ] as const) {
    const s = snapshot();
    s.profiles = [first, { ...second, hostId: host }];
    s.policy.rules = [
      {
        ...rule,
        grants: [
          { profileId: first.profileId, priority: 1 },
          { profileId: second.profileId, priority },
        ],
      },
    ];
    s.qualifications = s.qualifications
      .slice(0, 2)
      .map((item, i) => ({ ...item, hostId: i ? host : first.hostId }));
    s.descriptions = [d];
    s.capacity = [c];
    if (host !== first.hostId) {
      s.descriptions.push({ ...d, hostId: host });
      s.capacity.push({ ...c, hostId: host, maxConcurrent: headroom });
    }
    const before = bytes(s);
    expect(receipt(s).assignment?.profileId).toBe(winner.profileId);
    expect(
      receipt(s)
        .candidates.map((x) => x.rank)
        .sort(),
    ).toEqual([1, 2]);
    s.profiles.reverse();
    s.descriptions.reverse();
    s.qualifications.reverse();
    s.capacity.reverse();
    s.policy.rules[0]!.grants.reverse();
    expect(bytes(s)).toEqual(before);
  }
});
it("caps policy budgets and accepts evidence at the exact limit", () => {
  const s = snapshot();
  s.policy.reviewedAtMs = now - limits.maxPolicyAgeMs;
  s.policy.maxAgeMs.policy = limits.maxPolicyAgeMs * 2;
  expect(receipt(s).assignment).toBeTruthy();
  s.policy.reviewedAtMs--;
  expect(receipt(s).abstention?.reasonCode).toBe("policy_stale");
});
it("rejects malformed reviewed sets before considering any profile", () => {
  for (const rules of [
    [],
    [rule, rule],
    [{ ...rule, permissionPolicyIds: [] }],
    [{ ...rule, grants: [...rule.grants, ...rule.grants] }],
    [{ ...rule, extra: true }],
  ]) {
    expect(receipt({ ...one, policy: { ...one.policy, rules } }).abstention?.reasonCode).toBe(
      "policy_unknown",
    );
  }
});
it("matches the published advisory receipt byte for byte", () => {
  const golden = readFileSync(new URL("./fixtures/assigned.golden", import.meta.url), "utf8");
  expect(new TextDecoder().decode(bytes(snapshot()))).toBe(golden);
});
it("uses the first failing decision gate and omits candidate rows", () => {
  const s = snapshot();
  for (const [input, code] of [
    [null, "snapshot_unknown"],
    [{ ...s, evaluatedAtMs: -1 }, "snapshot_unknown"],
    [{ ...s, request: {}, policy: {} }, "request_unknown"],
    [{ ...s, policy: {} }, "policy_unknown"],
    [{ ...s, policy: { ...s.policy, reviewedAtMs: 0 } }, "policy_stale"],
    [{ ...s, request: { ...s.request, riskTier: "high" } }, "policy_denied"],
    [{ ...s, profiles: [first, first] }, "inventory_unknown"],
    [{ ...s, profiles: [] }, "no_candidates"],
  ] as const) {
    expect(receipt(input)).toMatchObject({
      abstention: { reasonCode: code },
      candidates: [],
      assignment: null,
    });
  }
});
it("ignores observed identity data, rejects cycles and accessors without invoking them", () => {
  const s = snapshot();
  expect(bytes({ ...s, request: { ...s.request, who: "private" } })).toEqual(bytes(s));
  let calls = 0;
  const bad = {
    ...s,
    request: {
      get who() {
        calls++;
        throw Error("must never run");
      },
    },
  };
  expect(receipt(bad).abstention?.reasonCode).toBe("snapshot_unknown");
  expect(calls).toBe(0);
  const cycle: unknown[] = [];
  cycle.push(cycle);
  expect(receipt({ ...s, capacity: cycle }).abstention?.reasonCode).toBe("snapshot_unknown");
});
it("validates limits once and retains the reviewed values", () => {
  for (const invalid of [0, -1, 1.1, 2 ** 53])
    expect(() => createWorkRouter({ ...limits, maxCapacityAgeMs: invalid })).toThrow(RangeError);
  const config = { ...limits };
  const router = createWorkRouter(config);
  config.maxPolicyAgeMs = 1;
  expect(router.route(snapshot())).toEqual(bytes(snapshot()));
});
