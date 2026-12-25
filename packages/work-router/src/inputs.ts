import {
  isRecord,
  ROUTING_TECHNICAL_ID,
  ROUTING_MODEL_ID,
  ROUTING_VERSION,
  ROUTING_CREDENTIAL_NAME,
  ROUTING_HARNESS_PROVIDERS,
  ROUTING_PROVIDERS,
} from "@zs-home/shared-contracts/work-routing";

export type LabelKind =
  "hostId" | "profileId" | "harnessId" | "harnessVersion" | "modelId" | "credential";
export type MapLabel = (kind: LabelKind, value: string) => string;
type Guard<T> = ((value: unknown) => value is T) & {
  project?: (value: unknown, label: MapLabel) => unknown;
};
// Validation and replay use the same field names, closed shapes and leaf grammars.
export function projectField<T>(guard: Guard<T>, value: unknown, label: MapLabel): unknown {
  if (guard.project) return guard.project(value, label);
  return guard(value) ? value : {};
}
function observed<T extends string | null>(guard: Guard<T>, kind: LabelKind): Guard<T> {
  return Object.assign((v: unknown): v is T => guard(v), {
    project: (v: unknown, label: MapLabel) =>
      guard(v) ? (typeof v === "string" ? label(kind, v) : v) : {},
  });
}
type Value<G> = G extends Guard<infer T> ? T : never;
type Fields = Record<string, Guard<unknown>>;

function shape<F extends Fields>(
  fields: F,
  closed: boolean,
): Guard<{ [K in keyof F]: Value<F[K]> }> {
  const entries = Object.entries(fields);
  const check = (v: unknown): v is { [K in keyof F]: Value<F[K]> } =>
    isRecord(v) &&
    (!closed || Object.keys(v).length === entries.length) &&
    entries.every(([k, valid]) => Object.hasOwn(v, k) && valid(v[k]));
  return Object.assign(check, {
    project(v: unknown, label: MapLabel) {
      if (!isRecord(v) || (closed && Object.keys(v).some((k) => !Object.hasOwn(fields, k))))
        return {};
      return Object.fromEntries(
        entries
          .filter(([k]) => Object.hasOwn(v, k))
          .map(([k, guard]) => [k, projectField(guard, v[k], label)]),
      );
    },
  });
}
function list<T>(valid: Guard<T>, min = 0, max = Infinity): Guard<T[]> {
  const check = (v: unknown): v is T[] =>
    Array.isArray(v) && v.length >= min && v.length <= max && v.every(valid);
  return Object.assign(check, {
    project: (v: unknown, label: MapLabel) =>
      Array.isArray(v) ? v.map((item) => projectField(valid, item, label)) : {},
  });
}
export function unique<T>(items: readonly T[], key: (v: T) => unknown) {
  return new Set(items.map(key)).size === items.length;
}
function pattern(re: RegExp): Guard<string> {
  return (v): v is string => typeof v === "string" && re.test(v);
}
function oneOf<const T extends readonly (string | boolean | null)[]>(
  ...allowed: T
): Guard<T[number]> {
  return (v): v is T[number] => allowed.some((x) => x === v);
}
export const natural = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const positive = (v: unknown): v is number => natural(v) && v > 0;
const id = pattern(ROUTING_TECHNICAL_ID);
const version = pattern(ROUTING_VERSION);
const model = pattern(ROUTING_MODEL_ID);
const tri = oneOf(true, false, null);
const repository = pattern(/^Zero-State-LLC\/[A-Za-z0-9._-]+$/);
const riskTier = oneOf("low", "medium", "high");

export const validLimits = shape(
  {
    maxPolicyAgeMs: positive,
    maxDescriptionAgeMs: positive,
    maxQualificationAgeMs: positive,
    maxCapacityAgeMs: positive,
  },
  true,
);
export type RouterLimits = Readonly<Value<typeof validLimits>>;
export const validRequest = shape(
  {
    contract: oneOf("home.work-request/v1"),
    requestId: pattern(/^WR-\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,48}$/),
    repository,
    riskTier,
  },
  false,
);
const budgets = shape(
  { policy: positive, description: positive, qualification: positive, capacity: positive },
  true,
);
const grant = shape({ profileId: id, priority: positive }, true);
const rule = shape(
  { repository, riskTier, grants: list(grant, 1, 256), permissionPolicyIds: list(id, 1, 256) },
  true,
);
export type Rule = Value<typeof rule>;
export const policy = shape(
  {
    contract: oneOf("home.work-routing-policy/v1"),
    policyId: id,
    revision: positive,
    reviewedAtMs: natural,
    maxAgeMs: budgets,
    rules: list(rule, 1, 1024),
  },
  true,
);
export type Policy = Value<typeof policy>;
export function validPolicy(v: unknown, now: number): v is Policy {
  return (
    policy(v) &&
    v.reviewedAtMs <= now &&
    unique(v.rules, (r) => r.repository + "/" + r.riskTier) &&
    v.rules.every(
      (r) => unique(r.grants, (g) => g.profileId) && unique(r.permissionPolicyIds, (x) => x),
    )
  );
}
const profile = shape(
  {
    profileId: id,
    revision: positive,
    hostId: id,
    harnessId: id,
    harnessVersion: version,
    modelProviderId: id,
    modelId: model,
    permissionPolicyId: id,
  },
  true,
);
export type Profile = Value<typeof profile>;
const profiles = list(profile, 0, 256);
export function validProfiles(v: unknown): v is Profile[] {
  return profiles(v) && unique(v, (p) => p.profileId);
}
const harness = shape(
  {
    harnessId: observed(id, "harnessId"),
    installed: tri,
    version: observed(
      (v: unknown): v is string | null => v === null || version(v),
      "harnessVersion",
    ),
  },
  false,
);
const credential = shape(
  { name: observed(pattern(ROUTING_CREDENTIAL_NAME), "credential"), available: tri },
  false,
);
export const description = shape(
  {
    hostId: observed(id, "hostId"),
    observedAtMs: natural,
    containerRuntime: tri,
    restrictsEgress: tri,
    harnesses: list(harness),
    credentials: list(credential),
    localModels: shape(
      { complete: oneOf(true, false), modelIds: list(observed(model, "modelId")) },
      false,
    ),
  },
  false,
);
export function validDescription(v: unknown): v is Value<typeof description> {
  if (!description(v)) return false;
  const harnessIds = new Set(v.harnesses.map((h) => h.harnessId));
  const credentialNames = new Set(v.credentials.map((c) => c.name));
  return (
    harnessIds.size === v.harnesses.length &&
    Object.keys(ROUTING_HARNESS_PROVIDERS).every((id) => harnessIds.has(id)) &&
    v.harnesses.every((h) => (h.installed === true) === (h.version !== null)) &&
    credentialNames.size === v.credentials.length &&
    Object.values(ROUTING_PROVIDERS).every(
      (p) => p.credential === null || credentialNames.has(p.credential),
    ) &&
    unique(v.localModels.modelIds, (x) => x)
  );
}
export const validQualification = shape(
  {
    profileId: observed(id, "profileId"),
    profileRevision: positive,
    hostId: observed(id, "hostId"),
    qualifiedAtMs: natural,
    outcome: oneOf("passed", "failed"),
  },
  false,
);
export const validCapacity = shape(
  {
    hostId: observed(id, "hostId"),
    observedAtMs: natural,
    maxConcurrent: positive,
    inFlight: natural,
  },
  false,
);
const array = (v: unknown): v is unknown[] => Array.isArray(v);
export const envelope = shape(
  {
    request: isRecord,
    policy: isRecord,
    evaluatedAtMs: natural,
    profiles: array,
    descriptions: array,
    qualifications: array,
    capacity: array,
  },
  true,
);

// Snapshot own enumerable data once. An iterative walk also handles deeply nested ignored metadata.
export function copyJson(input: unknown): unknown {
  const result: Record<string, unknown> = {};
  type Frame =
    | { value: unknown; parent: Record<string, unknown> | unknown[]; key: string }
    | { leave: object };
  const stack: Frame[] = [{ value: input, parent: result, key: "root" }];
  const active = new Set<object>();
  const copies = new WeakMap<object, object>();
  while (stack.length) {
    const frame = stack.pop()!;
    if ("leave" in frame) {
      active.delete(frame.leave);
      continue;
    }
    const { value, parent, key } = frame;
    let copy: unknown = value;
    if (value !== null && typeof value === "object") {
      if (active.has(value)) return undefined;
      if (copies.has(value)) {
        Object.defineProperty(parent, key, {
          value: copies.get(value),
          enumerable: true,
          writable: true,
          configurable: true,
        });
        continue;
      }
      const arr = Array.isArray(value);
      const proto: unknown = Object.getPrototypeOf(value);
      if (arr ? proto !== Array.prototype : proto !== Object.prototype && proto !== null)
        return undefined;
      const target: Record<string, unknown> | unknown[] = arr
        ? []
        : (Object.create(null) as Record<string, unknown>);
      const keys = Reflect.ownKeys(value);
      copies.set(value, target);
      if (arr && keys.length !== value.length + 1) return undefined;
      active.add(value);
      stack.push({ leave: value });
      for (const k of keys) {
        if (arr && k === "length") continue;
        if (
          typeof k !== "string" ||
          (arr && (!/^(0|[1-9]\d*)$/.test(k) || Number(k) >= value.length))
        )
          return undefined;
        const d = Object.getOwnPropertyDescriptor(value, k);
        if (!d?.enumerable || !("value" in d)) return undefined;
        stack.push({ value: d.value, parent: target, key: k });
      }
      copy = target;
    } else if (
      value !== null &&
      typeof value !== "string" &&
      typeof value !== "boolean" &&
      !(typeof value === "number" && Number.isFinite(value))
    )
      return undefined;
    Object.defineProperty(parent, key, {
      value: copy,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return result.root;
}

// A second row with the same key invalidates that key, even if one of the rows is malformed.
export function observations<T>(
  rows: readonly unknown[],
  key: string,
  valid: Guard<T>,
): Map<string, T | null> {
  const records = new Map<string, T | null>();
  if (rows.length <= 256)
    for (const row of rows) {
      if (!isRecord(row)) continue;
      const name = row[key];
      if (id(name)) records.set(name, !records.has(name) && valid(row) ? row : null);
    }
  return records;
}
