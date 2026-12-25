import {
  ROUTING_HARNESS_PROVIDERS,
  ROUTING_PROVIDERS,
} from "@zs-home/shared-contracts/work-routing";
import {
  copyJson,
  envelope,
  validRequest,
  policy,
  validProfiles,
  description,
  validQualification,
  validCapacity,
  projectField,
  type LabelKind,
  type MapLabel,
} from "./inputs.js";

function labelCategory(reviewedValues: Iterable<string>, prefix: string) {
  const reviewed = new Set(reviewedValues);
  const reserved = new Set(reviewed);
  const replacements = new Map<string, string>();
  let next = 1;
  return {
    reserve(value: string) {
      reserved.add(value);
    },
    replace(value: string) {
      if (reviewed.has(value)) return value;
      const existing = replacements.get(value);
      if (existing !== undefined) return existing;
      let sentinel: string;
      do {
        sentinel = prefix + next++;
      } while (reserved.has(sentinel));
      replacements.set(value, sentinel);
      return sentinel;
    },
  };
}

/** Build the allowlisted snapshot to store beside the original receipt and caller limits. */
export function projectReplaySnapshot(snapshot: unknown): unknown {
  let input: unknown;
  try {
    input = copyJson(snapshot);
  } catch {
    return {};
  }
  if (!envelope(input)) return {};
  const profiles = validProfiles(input.profiles) ? input.profiles : null;
  const reviewed = profiles ?? [];
  const labels = {
    hostId: labelCategory(
      reviewed.map((p) => p.hostId),
      "unreviewed-host.",
    ),
    profileId: labelCategory(
      reviewed.map((p) => p.profileId),
      "unreviewed-profile.",
    ),
    harnessId: labelCategory(
      [...Object.keys(ROUTING_HARNESS_PROVIDERS), ...reviewed.map((p) => p.harnessId)],
      "unreviewed-harness.",
    ),
    harnessVersion: labelCategory(
      reviewed.map((p) => p.harnessVersion),
      "0.unreviewed.",
    ),
    modelId: labelCategory(
      reviewed.map((p) => p.modelId),
      "unreviewed-model.",
    ),
    credential: labelCategory(
      Object.values(ROUTING_PROVIDERS).flatMap((p) =>
        p.credential === null ? [] : [p.credential],
      ),
      "UNREVIEWED_CRED_",
    ),
  } satisfies Record<LabelKind, ReturnType<typeof labelCategory>>;
  const { descriptions, qualifications, capacity } = input;
  const observed = (map: MapLabel) => ({
    descriptions: descriptions.map((row) => projectField(description, row, map)),
    qualifications: qualifications.map((row) => projectField(validQualification, row, map)),
    capacity: capacity.map((row) => projectField(validCapacity, row, map)),
  });
  // A later row may already use the next sentinel. Reserve all source values before allocation.
  observed((kind, value) => {
    labels[kind].reserve(value);
    return value;
  });
  const reviewedValue: MapLabel = (_kind, value) => value;
  return {
    request: projectField(validRequest, input.request, reviewedValue),
    evaluatedAtMs: input.evaluatedAtMs,
    policy: projectField(policy, input.policy, reviewedValue),
    profiles: profiles ?? [{}],
    ...observed((kind, value) => labels[kind].replace(value)),
  };
}
