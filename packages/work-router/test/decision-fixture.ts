import { projectHostDescription } from "../src/index.js";

export const limits = {
  maxCapacityAgeMs: 300000,
  maxDescriptionAgeMs: 3600000,
  maxPolicyAgeMs: 2592000000,
  maxQualificationAgeMs: 604800000,
};
export const ages = {
  capacity: 300000,
  description: 3600000,
  policy: 2592000000,
  qualification: 604800000,
};
export const now = 1796893200000;
const repository = "Zero-State-LLC/Homer";
export const first = {
  profileId: "curator-galadriel-codex",
  revision: 7,
  hostId: "galadriel",
  harnessId: "codex",
  harnessVersion: "0.42.0",
  modelProviderId: "openai",
  modelId: "gpt-5-codex",
  permissionPolicyId: "curator-default",
};
export const second = {
  ...first,
  profileId: "curator-galadriel-hermes-cf",
  revision: 2,
  harnessId: "hermes",
  harnessVersion: "0.15.2",
  modelProviderId: "cloudflare",
  modelId: "@cf/nvidia/nemotron-3-120b-a12b",
};
export const third = {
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
export function snapshot() {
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
