import {
  ROUTING_HARNESS_PROVIDERS,
  ROUTING_PROVIDERS,
  ROUTING_PERMISSION_POLICIES,
  WORK_ROUTER_REASON_CODES,
  type RoutingReason,
} from "@zs-home/shared-contracts/work-routing";
import {
  observations,
  validCapacity,
  validDescription,
  validQualification,
  type Profile,
  type Rule,
  type Policy,
} from "./inputs.js";

type CandidateCode = {
  [K in RoutingReason]: (typeof WORK_ROUTER_REASON_CODES)[K] extends { state: string } ? K : never;
}[RoutingReason];
type Evidence = {
  description: { observedAtMs: number | null } | null;
  qualification: {
    outcome: "passed" | "failed" | null;
    profileRevision: number | null;
    qualifiedAtMs: number | null;
  } | null;
  capacity: {
    inFlight: number | null;
    maxConcurrent: number | null;
    observedAtMs: number | null;
  } | null;
};
export function assignment({ revision, ...fields }: Profile) {
  return { ...fields, profileRevision: revision };
}
type Row = ReturnType<typeof assignment> & {
  state: "eligible" | "excluded" | "unknown";
  reasonCode: CandidateCode;
  rank: number | null;
  evidence: Evidence;
};
export const compareIds = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function evaluateCandidates(
  profiles: Profile[],
  rule: Rule,
  now: number,
  budget: Policy["maxAgeMs"],
  inputs: { descriptions: unknown[]; qualifications: unknown[]; capacity: unknown[] },
) {
  const descriptions = observations(inputs.descriptions, "hostId", validDescription);
  const qualifications = observations(inputs.qualifications, "profileId", validQualification);
  const capacities = observations(inputs.capacity, "hostId", validCapacity);
  const priorities = new Map(rule.grants.map((g) => [g.profileId, g.priority]));
  function evaluate(p: Profile): Row {
    const evidence: Evidence = { description: null, qualification: null, capacity: null };
    const row = (reasonCode: CandidateCode): Row => ({
      ...assignment(p),
      state: WORK_ROUTER_REASON_CODES[reasonCode].state,
      reasonCode,
      rank: null,
      evidence,
    });
    if (!priorities.has(p.profileId) || !rule.permissionPolicyIds.includes(p.permissionPolicyId))
      return row("policy_denied");
    const supported: Readonly<Record<string, readonly string[]>> = ROUTING_HARNESS_PROVIDERS;
    if (
      !Object.hasOwn(supported, p.harnessId) ||
      !supported[p.harnessId]?.includes(p.modelProviderId) ||
      !ROUTING_PERMISSION_POLICIES.includes(p.permissionPolicyId)
    )
      return row("capability_mismatch");
    const provider = ROUTING_PROVIDERS[p.modelProviderId as keyof typeof ROUTING_PROVIDERS];
    const d = descriptions.get(p.hostId);
    evidence.description = { observedAtMs: d?.observedAtMs ?? null };
    if (!d || d.observedAtMs > now) return row("description_unknown");
    if (now - d.observedAtMs > budget.description) return row("description_stale");
    const harness = d.harnesses.find((h) => h.harnessId === p.harnessId);
    const modelPresent = d.localModels.modelIds.includes(p.modelId);
    const providerFact =
      provider.kind === "local"
        ? modelPresent
          ? true
          : d.localModels.complete
            ? false
            : null
        : (d.credentials.find((c) => c.name === provider.credential)?.available ?? null);
    for (const fact of [
      d.containerRuntime,
      d.restrictsEgress,
      harness?.installed ?? null,
      harness?.version === p.harnessVersion,
      providerFact,
    ]) {
      if (fact === null) return row("description_unknown");
      if (!fact) return row("capability_mismatch");
    }
    const q = qualifications.get(p.profileId);
    evidence.qualification = {
      outcome: q?.outcome ?? null,
      profileRevision: q?.profileRevision ?? null,
      qualifiedAtMs: q?.qualifiedAtMs ?? null,
    };
    if (!q || q.qualifiedAtMs > now) return row("qualification_unknown");
    if (q.outcome !== "passed" || q.hostId !== p.hostId || q.profileRevision !== p.revision)
      return row("not_qualified");
    if (now - q.qualifiedAtMs > budget.qualification) return row("qualification_stale");
    const c = capacities.get(p.hostId);
    evidence.capacity = {
      inFlight: c?.inFlight ?? null,
      maxConcurrent: c?.maxConcurrent ?? null,
      observedAtMs: c?.observedAtMs ?? null,
    };
    if (!c || c.observedAtMs > now) return row("capacity_unknown");
    if (now - c.observedAtMs > budget.capacity) return row("capacity_stale");
    if (c.inFlight >= c.maxConcurrent) return row("at_capacity");
    return row("outranked");
  }
  const candidates = profiles.map(evaluate).sort((a, b) => compareIds(a.profileId, b.profileId));
  const headroom = (row: Row) => {
    const c = capacities.get(row.hostId)!;
    return c.maxConcurrent - c.inFlight;
  };
  const eligible = candidates
    .filter((c) => c.state === "eligible")
    .sort(
      (a, b) =>
        priorities.get(a.profileId)! - priorities.get(b.profileId)! ||
        headroom(b) - headroom(a) ||
        compareIds(a.hostId, b.hostId) ||
        compareIds(a.profileId, b.profileId),
    );
  eligible.forEach((row, i) => {
    row.rank = i + 1;
  });
  const winner = eligible[0];
  if (winner) winner.reasonCode = "selected";
  const chosen = winner && profiles.find((p) => p.profileId === winner.profileId);
  return { candidates, assignment: chosen ? assignment(chosen) : null };
}
