/**
 * The Curator Profile catalog: reviewed Curator Profiles for Curator Runs, one of them active. Contract:
 * specs/knowledge-loop/spec.md, "Curator Profile" and "Harness catalog". Pure and synchronous, so
 * a store can run each change inside one transaction.
 *
 * Two revisions. The catalog revision rises on every write: it is the ETag, the compare-and-swap
 * precondition and the `curator.profile_switched` Event Key. A profile's revision is the catalog
 * revision at which its qualifying fields last changed; `runCurator` and a Qualification cite it.
 * A per-profile counter alone would repeat Event Keys when switching back and forth.
 */
import { HARNESS_PROVIDERS, PROVIDERS, type CuratorProfile, type ProviderId } from "./index.js";

export const CURATOR_TIME_ZONE = "America/Los_Angeles";
export const MAX_CURATOR_PROFILES = 50;
export const MAX_CURATOR_PROFILE_BYTES = 64 * 1024;

export interface CuratorSchedule {
  /** Five cron fields, each value in its field's range when saved. */
  readonly cron: string;
  readonly timeZone: typeof CURATOR_TIME_ZONE;
}

/** The last passing dry run, for the profile revision and harness version it ran. */
export interface CuratorQualification {
  readonly revision: number;
  readonly harnessVersion: string;
  /** `YYYY-MM-DD`. */
  readonly passedOn: string;
}

/** A `CuratorProfile`, so `runCurator` takes the active profile unchanged. */
export interface CuratorProfileEntry extends CuratorProfile {
  readonly id: string;
  readonly schedule: CuratorSchedule;
  readonly qualification?: CuratorQualification;
}

export interface CuratorProfileSnapshot {
  readonly version: 1;
  readonly revision: number;
  /** The active profile's id. Only a qualified profile can be active. */
  readonly active: string | null;
  readonly profiles: readonly CuratorProfileEntry[];
}

/** What an operator submits. The module sets the revision and keeps or drops Qualification. */
export type CuratorProfileInput = Omit<CuratorProfileEntry, "revision" | "qualification">;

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

export const EMPTY_CURATOR_PROFILES: CuratorProfileSnapshot = {
  version: 1,
  revision: 0,
  active: null,
  profiles: [],
};

/** A change to any of these clears Qualification; a schedule change does not. */
export const QUALIFYING_FIELDS = [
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
/**
 * Letters, digits and a few separators, so neither carries a space, a newline or an HTML special
 * character. A model id may start with `@`, as Workers AI ids (`@cf/...`) do.
 */
const HARNESS_VERSION = /^[A-Za-z0-9][A-Za-z0-9.+_-]{0,63}$/;
const MODEL = /^[A-Za-z0-9@][A-Za-z0-9._:/@+-]{0,199}$/;
/** One comma-separated cron item: `*`, `n` or `a-b`, optionally `/step`. */
const CRON_ITEM = /^(?:\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/;
/** Minute, hour, day of month, month and day of week (0 and 7 are both Sunday). */
const CRON_RANGES: readonly (readonly [number, number])[] = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 7],
];

/** Five fields whose every value is in range, so the schedule can fire. */
function validCron(cron: string): boolean {
  const fields = cron.split(" ");
  return (
    fields.length === CRON_RANGES.length &&
    fields.every((field, index) => {
      const [min, max] = CRON_RANGES[index] ?? [0, -1];
      return field.split(",").every((item) => {
        const match = CRON_ITEM.exec(item);
        if (!match) return false;
        const [, from, to, step] = match;
        if (step !== undefined && Number(step) < 1) return false;
        if (from === undefined) return true;
        const first = Number(from);
        const last = to === undefined ? first : Number(to);
        return first >= min && last <= max && first <= last;
      });
    })
  );
}
/** Length caps, which hold for stored data as well as operator input. */
const MAX_CHARS = { harness: 64, harnessVersion: 64, model: 200, host: 64, cron: 100 } as const;

class Refused extends Error {
  readonly reason: ProfileRefusal;
  constructor(reason: ProfileRefusal) {
    super(reason);
    this.reason = reason;
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function keysWithin(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max;
}

function revisionNumber(value: unknown, min: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min;
}

function calendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const isProviderId = (value: string): value is ProviderId => Object.hasOwn(PROVIDERS, value);

/**
 * The shape every profile has, stored or submitted: its types, the id pattern and the length caps.
 * It never consults the harness catalog, so a harness retired later still reads back.
 */
function parseShape(item: unknown, keys: readonly string[]) {
  const value = asRecord(item);
  const schedule = asRecord(value?.schedule);
  if (
    !value ||
    !keysWithin(value, keys) ||
    typeof value.id !== "string" ||
    !PROFILE_ID.test(value.id) ||
    !text(value.harness, MAX_CHARS.harness) ||
    !text(value.harnessVersion, MAX_CHARS.harnessVersion) ||
    typeof value.provider !== "string" ||
    !text(value.model, MAX_CHARS.model) ||
    !text(value.host, MAX_CHARS.host) ||
    value.permissionPolicy !== "curator-default" ||
    !schedule ||
    !keysWithin(schedule, ["cron", "timeZone"]) ||
    !text(schedule.cron, MAX_CHARS.cron) ||
    schedule.timeZone !== CURATOR_TIME_ZONE
  ) {
    throw new Refused("invalid_profiles");
  }
  const parsedSchedule: CuratorSchedule = { cron: schedule.cron, timeZone: CURATOR_TIME_ZONE };
  return {
    id: value.id,
    harness: value.harness,
    harnessVersion: value.harnessVersion,
    provider: value.provider,
    model: value.model,
    host: value.host,
    permissionPolicy: "curator-default" as const,
    schedule: parsedSchedule,
  };
}

/** What an operator may save now: the harness catalog, the host shape and the value shapes. */
function parseInput(item: unknown): CuratorProfileInput {
  const fields = parseShape(item, INPUT_KEYS);
  if (
    !HARNESS_VERSION.test(fields.harnessVersion) ||
    !MODEL.test(fields.model) ||
    !MACHINE_ID.test(fields.host) ||
    !validCron(fields.schedule.cron)
  ) {
    throw new Refused("invalid_profiles");
  }
  const supported = Object.hasOwn(HARNESS_PROVIDERS, fields.harness)
    ? HARNESS_PROVIDERS[fields.harness]
    : undefined;
  if (supported === undefined) throw new Refused("harness_unknown");
  const provider = fields.provider;
  if (!isProviderId(provider) || !supported.includes(provider)) {
    throw new Refused("provider_unsupported");
  }
  return { ...fields, provider };
}

function parseQualification(value: unknown): CuratorQualification {
  const qualification = asRecord(value);
  if (
    !qualification ||
    !keysWithin(qualification, ["revision", "harnessVersion", "passedOn"]) ||
    !revisionNumber(qualification.revision, 1) ||
    !text(qualification.harnessVersion, MAX_CHARS.harnessVersion) ||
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
 * A stored snapshot, checked for its shape and invariants only: types, the id pattern, length
 * caps, revision bounds, each Qualification matching its profile, a qualified active profile, unique
 * ids and the size. The harness catalog and the value rules are not re-applied, so narrowing them
 * later never makes the history unreadable. `provider` and `permissionPolicy` must still hold
 * values their types allow.
 */
export function parseCuratorProfileSnapshot(input: unknown): CuratorProfileSnapshot {
  const value = asRecord(input);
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
  const profiles = (value.profiles as unknown[]).map((item): CuratorProfileEntry => {
    const fields = parseShape(item, STORED_KEYS);
    const stored = asRecord(item);
    const provider = fields.provider;
    if (
      !stored ||
      !isProviderId(provider) ||
      !revisionNumber(stored.revision, 1) ||
      stored.revision > revision
    ) {
      throw new Refused("invalid_profiles");
    }
    if (stored.qualification === undefined) {
      return { ...fields, provider, revision: stored.revision };
    }
    const qualification = parseQualification(stored.qualification);
    if (
      qualification.revision !== stored.revision ||
      qualification.harnessVersion !== fields.harnessVersion
    ) {
      throw new Refused("invalid_qualification");
    }
    return { ...fields, provider, revision: stored.revision, qualification };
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
 * Replaces every profile, given as `{ "profiles": [...] }`. A profile whose qualifying fields are
 * unchanged keeps its revision and Qualification; any other gets the new catalog revision and no
 * Qualification. The active profile can be rescheduled but neither removed nor redefined.
 */
export function replaceProfiles(
  current: CuratorProfileSnapshot,
  expectedRevision: number,
  input: unknown,
): ProfileChange {
  return attempt(current, expectedRevision, () => {
    const body = asRecord(input);
    if (!body || !keysWithin(body, ["profiles"]) || !Array.isArray(body.profiles)) {
      throw new Refused("invalid_profiles");
    }
    if (body.profiles.length > MAX_CURATOR_PROFILES) throw new Refused("too_many_profiles");
    const inputs = (body.profiles as unknown[]).map(parseInput);
    uniqueIds(inputs);
    const revision = current.revision + 1;
    const profiles = inputs.map((next): CuratorProfileEntry => {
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

/** Makes a qualified profile active. It takes effect at the next Curator Run. */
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
 * Records a passing dry run. Refused as stale unless the profile's revision and harness version
 * are still the ones the dry run tested.
 *
 * The dry run handles the two refusals differently. `revision_conflict` means another write moved
 * the catalog on: re-read it and retry with the new catalog revision, since the profile itself may
 * be unchanged. `stale_qualification` is final: the profile changed, so this result proves nothing
 * about it and the dry run must run again.
 */
export function recordQualification(
  current: CuratorProfileSnapshot,
  expectedRevision: number,
  input: unknown,
): ProfileChange {
  return attempt(current, expectedRevision, () => {
    const value = asRecord(input);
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
