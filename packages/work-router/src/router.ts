import {
  canonicalJsonBytes,
  ROUTING_CATALOG_VERSION,
  WORK_ROUTER_REGISTRY_VERSION,
  WORK_ROUTER_REASON_CODES,
  type RoutingReason,
} from "@zs-home/shared-contracts/work-routing";
import { compareIds, evaluateCandidates } from "./candidates.js";
import {
  copyJson,
  envelope,
  validLimits,
  validPolicy,
  validProfiles,
  validRequest,
  type Policy,
  type Rule,
  type RouterLimits,
} from "./inputs.js";

export type { RouterLimits };
export interface WorkRouter {
  route(snapshot: unknown): Uint8Array;
}
type DecisionCode = {
  [K in RoutingReason]: (typeof WORK_ROUTER_REASON_CODES)[K]["scope"] extends "decision" | "both"
    ? K
    : never;
}[RoutingReason];

export function createWorkRouter(limits: RouterLimits): WorkRouter {
  let checked: unknown;
  try {
    checked = copyJson(limits);
  } catch {
    throw new RangeError("Invalid router limits");
  }
  if (!validLimits(checked)) throw new RangeError("Invalid router limits");
  const base = {
    contract: "home.work-assignment-receipt/v1",
    advisory: true,
    trustRoot: "profile-qualification-v1",
    catalogVersion: ROUTING_CATALOG_VERSION,
    registryVersion: WORK_ROUTER_REGISTRY_VERSION,
    limits: checked,
  };
  const ceilings = checked;
  return {
    route(snapshot) {
      let input: unknown;
      try {
        input = copyJson(snapshot);
      } catch {
        input = undefined;
      }
      let evaluatedAtMs: number | null = null;
      let request: { repository: string; requestId: string; riskTier: string } | null = null;
      let policy: {
        policyId: string;
        revision: number;
        reviewedAtMs: number;
        declaredMaxAgeMs: Policy["maxAgeMs"];
        effectiveMaxAgeMs: Policy["maxAgeMs"];
        matchedRule: Rule | null;
      } | null = null;
      const abstain = (reasonCode: DecisionCode) =>
        canonicalJsonBytes({
          ...base,
          evaluatedAtMs,
          request,
          policy,
          assignment: null,
          candidates: [],
          outcome: "abstained",
          abstention: { reasonCode },
        });
      if (!envelope(input)) return abstain("snapshot_unknown");
      evaluatedAtMs = input.evaluatedAtMs;
      if (!validRequest(input.request)) return abstain("request_unknown");
      const { requestId, repository, riskTier } = input.request;
      request = { requestId, repository, riskTier };
      const p = input.policy;
      if (!validPolicy(p, evaluatedAtMs)) return abstain("policy_unknown");
      const budget = {
        policy: Math.min(p.maxAgeMs.policy, ceilings.maxPolicyAgeMs),
        description: Math.min(p.maxAgeMs.description, ceilings.maxDescriptionAgeMs),
        qualification: Math.min(p.maxAgeMs.qualification, ceilings.maxQualificationAgeMs),
        capacity: Math.min(p.maxAgeMs.capacity, ceilings.maxCapacityAgeMs),
      };
      policy = {
        policyId: p.policyId,
        revision: p.revision,
        reviewedAtMs: p.reviewedAtMs,
        declaredMaxAgeMs: p.maxAgeMs,
        effectiveMaxAgeMs: budget,
        matchedRule: null,
      };
      if (evaluatedAtMs - p.reviewedAtMs > budget.policy) return abstain("policy_stale");
      const rule = p.rules.find((r) => r.repository === repository && r.riskTier === riskTier);
      if (!rule) return abstain("policy_denied");
      policy.matchedRule = {
        ...rule,
        grants: [...rule.grants].sort((a, b) => compareIds(a.profileId, b.profileId)),
        permissionPolicyIds: [...rule.permissionPolicyIds].sort(),
      };
      if (!validProfiles(input.profiles)) return abstain("inventory_unknown");
      if (!input.profiles.length) return abstain("no_candidates");
      const result = evaluateCandidates(input.profiles, rule, evaluatedAtMs, budget, input);
      return canonicalJsonBytes({
        ...base,
        evaluatedAtMs,
        request,
        policy,
        ...result,
        outcome: result.assignment ? "assigned" : "abstained",
        abstention: result.assignment
          ? null
          : { reasonCode: "no_eligible_candidates" satisfies DecisionCode },
      });
    },
  };
}
