/**
 * The Curator Profile catalog: reviewed options for Curator Runs, one of them active. Contract:
 * specs/knowledge-loop/spec.md, "Curator Profile" and "Harness catalog". Pure and synchronous, so
 * a store can run each change inside one transaction.
 *
 * Two revisions. The catalog revision rises on every write: it is the ETag, the compare-and-swap
 * precondition and the `curator.profile_switched` Event Key. An option's revision is the catalog
 * revision at which its qualifying fields last changed; `runCurator` and a Qualification cite it.
 * A per-option counter alone would repeat Event Keys when switching back and forth.
 */
import { HARNESS_PROVIDERS, PROVIDERS, type CuratorProfile, type ProviderId } from "./index.js";

export const CURATOR_TIME_ZONE = "America/Los_Angeles";
export const MAX_CURATOR_PROFILES = 50;
export const MAX_CURATOR_PROFILE_BYTES = 64 * 1024;

export interface CuratorSchedule {
  /** Five cron fields, checked for shape only. */
  readonly cron: string;
  readonly timeZone: typeof CURATOR_TIME_ZONE;
}

/** The last passing dry run, for the option revision and harness version it ran. */
export interface CuratorQualification {
  readonly revision: number;
  readonly harnessVersion: string;
  /** `YYYY-MM-DD`. */
  readonly passedOn: string;
}

/** A `CuratorProfile`, so `runCurator` takes the active option unchanged. */
export interface CuratorProfileOption extends CuratorProfile {
  readonly id: string;
  readonly schedule: CuratorSchedule;
  readonly qualification?: CuratorQualification;
}

export interface CuratorProfileSnapshot {
  readonly version: 1;
  readonly revision: number;
  /** The active option's id. Only a qualified option can be active. */
  readonly active: string | null;
  readonly profiles: readonly CuratorProfileOption[];
}

/** What an operator submits. The module sets the revision and keeps or drops Qualification. */
export type CuratorProfileInput = Omit<CuratorProfileOption, "revision" | "qualification">;

export interface QualificationInput extends CuratorQualification {
  readonly profileId: string;
}

export type ProfileRefusal =
  | "revision_conflict"
  | "invalid_profiles"
  | "too_many_profiles"
  | "duplicate_profile"
  | "harness_unknown"
  | "provider_unsupported"
  | "catalog_too_large"
  | "active_profile_removed"
  | "active_profile_changed"
  | "unknown_profile"
  | "already_active"
  | "profile_not_qualified"
  | "invalid_qualification"
  | "stale_qualification";

export type ProfileChange =
  | { readonly ok: true; readonly snapshot: CuratorProfileSnapshot }
  | { readonly ok: false; readonly reason: ProfileRefusal };

/** The catalogs an option is checked against. A parameter only so tests can widen them. */
export interface ProfileRules {
  readonly harnessProviders: Readonly<Record<string, readonly ProviderId[]>>;
  readonly policies: readonly string[];
}

export const PROFILE_RULES: ProfileRules = {
  harnessProviders: HARNESS_PROVIDERS,
  policies: ["curator-default"],
};

export const EMPTY_CURATOR_PROFILES: CuratorProfileSnapshot = {
  version: 1,
  revision: 0,
  active: null,
  profiles: [],
};

/** A change to any of these clears Qualification; a schedule change does not. */
const QUALIFYING_FIELDS = [
  "harness",
  "harnessVersion",
  "provider",
  "model",
  "host",
  "permissionPolicy",
] as const;
const INPUT_KEYS = ["id", ...QUALIFYING_FIELDS, "schedule"];
const STORED_KEYS = [...INPUT_KEYS, "revision", "qualification"];

const PROFILE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** The fleet's `MACHINE_ID` shape (`@zs-home/shared-contracts`), which this package does not load. */
const MACHINE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const CRON_FIELD = /^[0-9*/,-]+$/;
const MAX_CRON_CHARS = 100;
/** Printable ASCII with no space, so a version or model id never carries markup or a newline. */
const TOKEN = /^[\x21-\x7e]+$/;

class Refused extends Error {
  readonly reason: ProfileRefusal;
  constructor(reason: ProfileRefusal) {
    super(reason);
    this.reason = reason;
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function keysWithin(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function token(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max && TOKEN.test(value);
}

function revisionNumber(value: unknown, min: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min;
}

function calendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseSchedule(value: unknown): CuratorSchedule {
  const schedule = record(value);
  const cron = schedule?.cron;
  const fields = typeof cron === "string" && cron.length <= MAX_CRON_CHARS ? cron.split(" ") : [];
  if (
    !schedule ||
    !keysWithin(schedule, ["cron", "timeZone"]) ||
    fields.length !== 5 ||
    !fields.every((field) => CRON_FIELD.test(field)) ||
    schedule.timeZone !== CURATOR_TIME_ZONE
  ) {
    throw new Refused("invalid_profiles");
  }
  return { cron: fields.join(" "), timeZone: CURATOR_TIME_ZONE };
}

/** The operator-supplied fields of one option, in a fixed key order. */
function parseInput(item: unknown, keys: readonly string[], rules: ProfileRules) {
  const value = record(item);
  if (
    !value ||
    !keysWithin(value, keys) ||
    typeof value.id !== "string" ||
    !PROFILE_ID.test(value.id) ||
    typeof value.harness !== "string" ||
    !token(value.harnessVersion, 64) ||
    typeof value.provider !== "string" ||
    !token(value.model, 200) ||
    typeof value.host !== "string" ||
    !MACHINE_ID.test(value.host) ||
    typeof value.permissionPolicy !== "string" ||
    !rules.policies.includes(value.permissionPolicy)
  ) {
    throw new Refused("invalid_profiles");
  }
  const supported = Object.hasOwn(rules.harnessProviders, value.harness)
    ? rules.harnessProviders[value.harness]
    : undefined;
  if (supported === undefined) throw new Refused("harness_unknown");
  if (
    !Object.hasOwn(PROVIDERS, value.provider) ||
    !supported.includes(value.provider as ProviderId)
  ) {
    throw new Refused("provider_unsupported");
  }
  return {
    id: value.id,
    harness: value.harness,
    harnessVersion: value.harnessVersion,
    provider: value.provider as ProviderId,
    model: value.model,
    host: value.host,
    // Only `curator-default` unless a test widens `rules.policies`; runCurator refuses others.
    permissionPolicy: value.permissionPolicy as CuratorProfile["permissionPolicy"],
    schedule: parseSchedule(value.schedule),
  };
}

function parseQualification(value: unknown): CuratorQualification {
  const qualification = record(value);
  if (
    !qualification ||
    !keysWithin(qualification, ["revision", "harnessVersion", "passedOn"]) ||
    !revisionNumber(qualification.revision, 1) ||
    !token(qualification.harnessVersion, 64) ||
    !calendarDate(qualification.passedOn)
  ) {
    throw new Refused("invalid_qualification");
  }
  return {
    revision: qualification.revision,
    harnessVersion: qualification.harnessVersion,
    passedOn: qualification.passedOn,
  };
}

function uniqueIds(profiles: readonly { readonly id: string }[]): void {
  if (new Set(profiles.map((profile) => profile.id)).size !== profiles.length) {
    throw new Refused("duplicate_profile");
  }
}

/** The snapshot as checked; refuses one whose encoding exceeds the size limit. */
function sized(snapshot: CuratorProfileSnapshot): CuratorProfileSnapshot {
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > MAX_CURATOR_PROFILE_BYTES) {
    throw new Refused("catalog_too_large");
  }
  return snapshot;
}

/**
 * A stored snapshot, checked in full. Throws on anything invalid, including an option whose
 * Qualification no longer matches it and an active option that is not qualified.
 */
export function parseCuratorProfileSnapshot(
  input: unknown,
  rules: ProfileRules = PROFILE_RULES,
): CuratorProfileSnapshot {
  const value = record(input);
  if (
    !value ||
    !keysWithin(value, ["version", "revision", "active", "profiles"]) ||
    value.version !== 1 ||
    !revisionNumber(value.revision, 0) ||
    !(value.active === null || typeof value.active === "string") ||
    !Array.isArray(value.profiles) ||
    value.profiles.length > MAX_CURATOR_PROFILES
  ) {
    throw new Refused("invalid_profiles");
  }
  const revision = value.revision;
  const profiles = (value.profiles as unknown[]).map((item): CuratorProfileOption => {
    const option = record(item);
    const fields = parseInput(item, STORED_KEYS, rules);
    if (!option || !revisionNumber(option.revision, 1) || option.revision > revision) {
      throw new Refused("invalid_profiles");
    }
    if (option.qualification === undefined) return { ...fields, revision: option.revision };
    const qualification = parseQualification(option.qualification);
    if (
      qualification.revision !== option.revision ||
      qualification.harnessVersion !== fields.harnessVersion
    ) {
      throw new Refused("invalid_qualification");
    }
    return { ...fields, revision: option.revision, qualification };
  });
  uniqueIds(profiles);
  const active = profiles.find((profile) => profile.id === value.active);
  if (value.active !== null && active?.qualification === undefined) {
    throw new Refused("invalid_profiles");
  }
  return sized({ version: 1, revision, active: active?.id ?? null, profiles });
}

/** Runs one change; a refusal becomes a result, anything else stays an exception. */
function attempt(
  current: CuratorProfileSnapshot,
  expectedRevision: number,
  change: () => CuratorProfileSnapshot,
): ProfileChange {
  if (expectedRevision !== current.revision) return { ok: false, reason: "revision_conflict" };
  try {
    return { ok: true, snapshot: change() };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.reason };
    throw error;
  }
}

const sameQualifyingFields = (a: CuratorProfileInput, b: CuratorProfileInput) =>
  QUALIFYING_FIELDS.every((field) => a[field] === b[field]);

/**
 * Replaces every option, given as `{ "profiles": [...] }`. An option whose qualifying fields are
 * unchanged keeps its revision and Qualification; any other gets the new catalog revision and no
 * Qualification. The active option can be rescheduled but neither removed nor redefined.
 */
export function replaceProfiles(
  current: CuratorProfileSnapshot,
  expectedRevision: number,
  input: unknown,
  rules: ProfileRules = PROFILE_RULES,
): ProfileChange {
  return attempt(current, expectedRevision, () => {
    const body = record(input);
    if (!body || !keysWithin(body, ["profiles"]) || !Array.isArray(body.profiles)) {
      throw new Refused("invalid_profiles");
    }
    if (body.profiles.length > MAX_CURATOR_PROFILES) throw new Refused("too_many_profiles");
    const inputs = (body.profiles as unknown[]).map((item) => parseInput(item, INPUT_KEYS, rules));
    uniqueIds(inputs);
    const revision = current.revision + 1;
    const profiles = inputs.map((next): CuratorProfileOption => {
      const previous = current.profiles.find((profile) => profile.id === next.id);
      if (previous === undefined || !sameQualifyingFields(previous, next)) {
        return { ...next, revision };
      }
      return previous.qualification === undefined
        ? { ...next, revision: previous.revision }
        : { ...next, revision: previous.revision, qualification: previous.qualification };
    });
    if (current.active !== null) {
      const active = profiles.find((profile) => profile.id === current.active);
      if (active === undefined) throw new Refused("active_profile_removed");
      if (active.qualification === undefined) throw new Refused("active_profile_changed");
    }
    return sized({ version: 1, revision, active: current.active, profiles });
  });
}

/** Makes a qualified option active. It takes effect at the next Curator Run. */
export function switchActiveProfile(
  current: CuratorProfileSnapshot,
  expectedRevision: number,
  profileId: string,
): ProfileChange {
  return attempt(current, expectedRevision, () => {
    const target = current.profiles.find((profile) => profile.id === profileId);
    if (target === undefined) throw new Refused("unknown_profile");
    if (current.active === target.id) throw new Refused("already_active");
    if (target.qualification === undefined) throw new Refused("profile_not_qualified");
    return { ...current, revision: current.revision + 1, active: target.id };
  });
}

/**
 * Records a passing dry run. Refused as stale unless the option's revision and harness version
 * are still the ones the dry run tested.
 */
export function recordQualification(
  current: CuratorProfileSnapshot,
  expectedRevision: number,
  input: unknown,
): ProfileChange {
  return attempt(current, expectedRevision, () => {
    const value = record(input);
    if (!value || !keysWithin(value, ["profileId", "revision", "harnessVersion", "passedOn"])) {
      throw new Refused("invalid_qualification");
    }
    const { profileId, ...fields } = value;
    const qualification = parseQualification(fields);
    const target = current.profiles.find((profile) => profile.id === profileId);
    if (target === undefined) throw new Refused("unknown_profile");
    if (
      target.revision !== qualification.revision ||
      target.harnessVersion !== qualification.harnessVersion
    ) {
      throw new Refused("stale_qualification");
    }
    const profiles = current.profiles.map((profile) =>
      profile === target ? { ...profile, qualification } : profile,
    );
    return sized({ ...current, revision: current.revision + 1, profiles });
  });
}
