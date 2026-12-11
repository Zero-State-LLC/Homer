import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createWorkRouter, projectHostDescription } from "../src/index.js";

const limits = {
  maxCapacityAgeMs: 300000,
  maxDescriptionAgeMs: 3600000,
  maxPolicyAgeMs: 2592000000,
  maxQualificationAgeMs: 604800000,
};
const ages = {
  capacity: 300000,
  description: 3600000,
  policy: 2592000000,
  qualification: 604800000,
};
const now = 1796893200000;
const repository = "Zero-State-LLC/Homer";
const first = {
  profileId: "curator-galadriel-codex",
  revision: 7,
  hostId: "galadriel",
  harnessId: "codex",
  harnessVersion: "0.42.0",
  modelProviderId: "openai",
  modelId: "gpt-5-codex",
  permissionPolicyId: "curator-default",
};
const second = {
  ...first,
  profileId: "curator-galadriel-hermes-cf",
  revision: 2,
  harnessId: "hermes",
  harnessVersion: "0.15.2",
  modelProviderId: "cloudflare",
  modelId: "@cf/nvidia/nemotron-3-120b-a12b",
};
const third = {
  ...first,
  profileId: "curator-wsl-claude",
  revision: 3,
  hostId: "wsl-main",
  harnessId: "claude-code",
  harnessVersion: "2.1.0",
  modelProviderId: "anthropic",
  modelId: "claude-opus-5-5",
};
function description(hostId: string, observedAtMs: number, enabled: boolean) {
  const result = projectHostDescription(
    {
      hostId,
      container: enabled ? { egressAllowlist: true } : null,
      harnesses: { codex: first.harnessVersion, hermes: second.harnessVersion },
      credentials: ["OPENAI_API_KEY", "CLOUDFLARE_AI_TOKEN"],
      localEndpoints: [],
    },
    {
      observedAtMs,
      credentialInventoryComplete: true,
      harnessInventoryComplete: true,
      localModelInventoryComplete: true,
    },
  );
  if (!result) throw Error("invalid test description");
  return result;
}
function snapshot() {
  const profiles = [{ ...first }, { ...second }, { ...third }];
  const rule = {
    repository,
    riskTier: "low",
    grants: profiles.map((p, i) => ({ profileId: p.profileId, priority: i === 1 ? 2 : 1 })),
    permissionPolicyIds: ["curator-default"],
  };
  return {
    request: {
      contract: "home.work-request/v1",
      requestId: "WR-2026-12-10-knowledge-flags",
      repository,
      riskTier: "low",
    },
    evaluatedAtMs: now,
    policy: {
      contract: "home.work-routing-policy/v1",
      policyId: "homer-routing",
      revision: 4,
      reviewedAtMs: 1796774400000,
      maxAgeMs: { ...ages },
      rules: [rule],
    },
    profiles,
    descriptions: [
      description("galadriel", 1796893140000, true),
      description("wsl-main", 1796893100000, false),
    ],
    qualifications: profiles.map((p, i) => ({
      profileId: p.profileId,
      profileRevision: p.revision,
      hostId: p.hostId,
      qualifiedAtMs: i === 1 ? 1796810400000 : 1796806800000,
      outcome: "passed",
    })),
    capacity: [{ hostId: "galadriel", maxConcurrent: 2, inFlight: 0, observedAtMs: 1796893180000 }],
  };
}
const bytes = (s: unknown) => createWorkRouter(limits).route(s);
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
