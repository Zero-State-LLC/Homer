import { describe, expect, it } from "vitest";
import { HARNESS_PROVIDERS, type CuratorProfile } from "../src/index.js";
import {
  EMPTY_CURATOR_PROFILES,
  MAX_CURATOR_PROFILES,
  QUALIFYING_FIELDS,
  parseCuratorProfileSnapshot,
  recordQualification,
  replaceProfiles,
  switchActiveProfile,
  type CuratorProfileInput,
  type CuratorProfileSnapshot,
  type ProfileChange,
} from "../src/profiles.js";

const hermes: CuratorProfileInput = {
  id: "hermes-cloudflare",
  harness: "hermes",
  harnessVersion: "0.15.2",
  provider: "cloudflare",
  model: "@cf/nvidia/nemotron-3-120b-a12b",
  host: "curator-1",
  permissionPolicy: "curator-default",
  schedule: { cron: "0 2 * * *", timeZone: "America/Los_Angeles" },
};
const claude: CuratorProfileInput = {
  ...hermes,
  id: "claude-anthropic",
  harness: "claude-code",
  harnessVersion: "1.4.0",
  provider: "anthropic",
  model: "claude-sonnet",
};

function snapshotOf(change: ProfileChange): CuratorProfileSnapshot {
  if (!change.ok) throw new Error(`refused: ${change.reason}`);
  return change.snapshot;
}
const refusal = (change: ProfileChange) => (change.ok ? "accepted" : change.reason);
const entry = (snapshot: CuratorProfileSnapshot, id: string) => {
  const found = snapshot.profiles.find((profile) => profile.id === id);
  if (!found) throw new Error(`no profile ${id}`);
  return found;
};

/** Two profiles at catalog revision 1. */
const saved = () =>
  snapshotOf(replaceProfiles(EMPTY_CURATOR_PROFILES, 0, { profiles: [hermes, claude] }));
const qualify = (snapshot: CuratorProfileSnapshot, id: string) => {
  const target = entry(snapshot, id);
  return snapshotOf(
    recordQualification(snapshot, snapshot.revision, {
      profileId: id,
      revision: target.revision,
      harnessVersion: target.harnessVersion,
      passedOn: "2026-11-30",
    }),
  );
};
/** `hermes-cloudflare` qualified and active, at catalog revision 3. */
const activeHermes = () => {
  const qualified = qualify(saved(), hermes.id);
  return snapshotOf(switchActiveProfile(qualified, qualified.revision, hermes.id));
};

describe("compare-and-swap", () => {
  it("raises the catalog revision by one on every write", () => {
    const first = saved();
    expect(first.revision).toBe(1);
    expect(first.active).toBeNull();
    const qualified = qualify(first, hermes.id);
    expect(qualified.revision).toBe(2);
    const switched = snapshotOf(switchActiveProfile(qualified, 2, hermes.id));
    expect(switched).toMatchObject({ revision: 3, active: hermes.id });
  });

  it("gives a stale writer a conflict, whatever the write", () => {
    const current = saved();
    expect(refusal(replaceProfiles(current, 0, { profiles: [] }))).toBe("revision_conflict");
    expect(refusal(switchActiveProfile(current, 0, hermes.id))).toBe("revision_conflict");
    expect(
      refusal(
        recordQualification(current, 2, {
          profileId: hermes.id,
          revision: 1,
          harnessVersion: hermes.harnessVersion,
          passedOn: "2026-11-30",
        }),
      ),
    ).toBe("revision_conflict");
  });

  it("returns a profile that runCurator takes unchanged", () => {
    const profile: CuratorProfile = entry(activeHermes(), hermes.id);
    expect(profile).toMatchObject({ revision: 1, harness: "hermes", provider: "cloudflare" });
  });
});

describe("only a qualified profile can become active", () => {
  it("refuses an unqualified, unknown or already active profile", () => {
    const current = saved();
    expect(refusal(switchActiveProfile(current, 1, hermes.id))).toBe("profile_not_qualified");
    expect(refusal(switchActiveProfile(current, 1, "missing"))).toBe("unknown_profile");
    const active = activeHermes();
    expect(refusal(switchActiveProfile(active, 3, hermes.id))).toBe("already_active");
  });

  it("refuses a stored snapshot whose active profile is unqualified", () => {
    expect(() => parseCuratorProfileSnapshot({ ...saved(), active: hermes.id })).toThrow();
    expect(parseCuratorProfileSnapshot(activeHermes())).toEqual(activeHermes());
  });

  it("refuses removing or redefining the active profile, but lets it be rescheduled", () => {
    const active = activeHermes();
    expect(refusal(replaceProfiles(active, 3, { profiles: [claude] }))).toBe(
      "active_profile_removed",
    );
    expect(
      refusal(replaceProfiles(active, 3, { profiles: [{ ...hermes, model: "@cf/other" }] })),
    ).toBe("active_profile_changed");
    const rescheduled = snapshotOf(
      replaceProfiles(active, 3, {
        profiles: [{ ...hermes, schedule: { ...hermes.schedule, cron: "30 3 * * 1-5" } }],
      }),
    );
    expect(rescheduled.active).toBe(hermes.id);
    expect(entry(rescheduled, hermes.id).qualification?.passedOn).toBe("2026-11-30");
  });
});

describe("qualification clearing", () => {
  const changes: [string, Partial<CuratorProfileInput>][] = [
    ["harness", { harness: "codex" }],
    ["harness version", { harnessVersion: "0.16.0" }],
    ["provider", { provider: "openai" }],
    ["model", { model: "@cf/meta/llama-4" }],
    ["host", { host: "galadriel" }],
  ];

  // `curator-default` is the only policy an operator can save, so a policy change cannot be
  // made through replaceProfiles; this pins that the policy is still a qualifying field.
  it("treats all six fields, the permission policy included, as qualifying", () => {
    expect([...QUALIFYING_FIELDS].sort()).toEqual(
      ["harness", "harnessVersion", "host", "model", "permissionPolicy", "provider"].sort(),
    );
  });

  it.each(changes)("a %s change clears it and sets a new profile revision", (_field, change) => {
    const qualified = qualify(saved(), hermes.id);
    const next = snapshotOf(
      replaceProfiles(qualified, 2, { profiles: [{ ...hermes, ...change }, claude] }),
    );
    expect(entry(next, hermes.id).revision).toBe(3);
    expect(entry(next, hermes.id).qualification).toBeUndefined();
    expect(entry(next, claude.id).revision).toBe(1);
  });

  it("keeps it, and the profile revision, through a schedule change", () => {
    const qualified = qualify(saved(), hermes.id);
    const next = snapshotOf(
      replaceProfiles(qualified, 2, {
        profiles: [{ ...hermes, schedule: { ...hermes.schedule, cron: "15 1 * * *" } }, claude],
      }),
    );
    expect(entry(next, hermes.id)).toMatchObject({
      revision: 1,
      schedule: { cron: "15 1 * * *" },
      qualification: { revision: 1, harnessVersion: "0.15.2", passedOn: "2026-11-30" },
    });
  });

  it("refuses a Qualification in the operator's input", () => {
    const input = { ...hermes, qualification: { revision: 1, harnessVersion: "0.15.2" } };
    expect(refusal(replaceProfiles(EMPTY_CURATOR_PROFILES, 0, { profiles: [input] }))).toBe(
      "invalid_profiles",
    );
  });

  it("refuses to record a stale Qualification", () => {
    const current = snapshotOf(
      replaceProfiles(saved(), 1, { profiles: [{ ...hermes, harnessVersion: "0.16.0" }, claude] }),
    );
    const stale = { profileId: hermes.id, passedOn: "2026-11-30" };
    expect(
      refusal(recordQualification(current, 2, { ...stale, revision: 1, harnessVersion: "0.16.0" })),
    ).toBe("stale_qualification");
    expect(
      refusal(recordQualification(current, 2, { ...stale, revision: 2, harnessVersion: "0.15.2" })),
    ).toBe("stale_qualification");
    expect(
      refusal(recordQualification(current, 2, { ...stale, revision: 2, harnessVersion: "0.16.0" })),
    ).toBe("accepted");
    expect(
      refusal(
        recordQualification(current, 2, {
          ...stale,
          revision: 2,
          harnessVersion: "0.16.0",
          passedOn: "2026-02-30",
        }),
      ),
    ).toBe("invalid_qualification");
  });
});

describe("harness and provider", () => {
  it("refuses a provider the harness does not list, and an unknown harness", () => {
    const replace = (change: Partial<CuratorProfileInput>) =>
      refusal(replaceProfiles(EMPTY_CURATOR_PROFILES, 0, { profiles: [{ ...claude, ...change }] }));
    expect(replace({ provider: "openai" })).toBe("provider_unsupported");
    expect(replace({ harness: "openclaw" })).toBe("harness_unknown");
    expect(replace({ harness: "toString" })).toBe("harness_unknown");
    expect(replace({ harness: "grok-build", provider: "xai" })).toBe("accepted");
    expect(replace({ harness: "codex", provider: "bedrock" as "openai" })).toBe(
      "provider_unsupported",
    );
    expect(HARNESS_PROVIDERS["claude-code"]).toEqual(["anthropic"]);
  });
});

describe("limits", () => {
  const replace = (profiles: unknown[]) =>
    refusal(replaceProfiles(EMPTY_CURATOR_PROFILES, 0, { profiles }));

  it("refuses malformed profiles", () => {
    const bad: Partial<Record<keyof CuratorProfileInput, unknown>>[] = [
      { id: "Hermes" },
      { id: "a".repeat(41) },
      { host: "Curator_1" },
      { permissionPolicy: "anything" },
      { model: "has space" },
      { model: `<script>alert("x")</script>` },
      { model: "-starts-with-dash" },
      { harnessVersion: "" },
      { harnessVersion: "@1.0" },
      { harnessVersion: "1.0/beta" },
      { schedule: { cron: "0 2 * *", timeZone: "America/Los_Angeles" } },
      { schedule: { cron: "0 2 * * MON", timeZone: "America/Los_Angeles" } },
      { schedule: { cron: "0 2 * * *", timeZone: "UTC" } },
    ];
    for (const change of bad)
      expect(replace([{ ...hermes, ...change }]), JSON.stringify(change)).toBe("invalid_profiles");
    expect(replace([{ ...hermes, extra: true }])).toBe("invalid_profiles");
    expect(replace([{ ...hermes, revision: 9 }])).toBe("invalid_profiles");
    expect(replace([hermes, hermes])).toBe("duplicate_profile");
    expect(refusal(replaceProfiles(EMPTY_CURATOR_PROFILES, 0, [hermes]))).toBe("invalid_profiles");
  });

  it("accepts only schedules that can fire", () => {
    const cron = (expression: string) =>
      replace([{ ...hermes, schedule: { ...hermes.schedule, cron: expression } }]);
    for (const expression of [
      "60 2 * * *",
      "0 24 * * *",
      "0 2 0 * *",
      "0 2 32 * *",
      "0 2 * 0 *",
      "0 2 * 13 *",
      "0 2 * * 8",
      "5-1 * * * *",
      "*/0 * * * *",
      "1,,2 * * * *",
      "0  2 * * *",
      "*-5 * * * *",
    ]) {
      expect(cron(expression), expression).toBe("invalid_profiles");
    }
    for (const expression of ["*/15 0-6 1,15 */2 7", "59 23 31 12 0", "0 2 * * 1-5/2"]) {
      expect(cron(expression), expression).toBe("accepted");
    }
  });

  it("accepts the model and version ids providers use", () => {
    for (const model of ["@cf/nvidia/nemotron-3-120b-a12b", "qwen2.5-coder:32b", "gpt-5.1"]) {
      expect(replace([{ ...hermes, model }]), model).toBe("accepted");
    }
    for (const harnessVersion of ["0.15.2", "1.0.0-beta.1+build_7"]) {
      expect(replace([{ ...hermes, harnessVersion }]), harnessVersion).toBe("accepted");
    }
  });

  it("holds at most 50 profiles, which fit in 64 KiB at every field's longest", () => {
    const longest = {
      ...hermes,
      harnessVersion: "v".repeat(64),
      model: "m".repeat(200),
      host: "h".repeat(64),
      schedule: { ...hermes.schedule, cron: `${"1,".repeat(45)}1 * * * *` },
    };
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        ...longest,
        id: `profile-${index}`.padEnd(40, "x"),
      }));
    const full = replaceProfiles(EMPTY_CURATOR_PROFILES, 0, { profiles: many(50) });
    expect(refusal(full)).toBe("accepted");
    expect(new TextEncoder().encode(JSON.stringify(snapshotOf(full))).length).toBeLessThan(
      64 * 1024,
    );
    expect(replace(many(MAX_CURATOR_PROFILES + 1))).toBe("too_many_profiles");
    expect(replace([{ ...longest, model: "m".repeat(201) }])).toBe("invalid_profiles");
    expect(
      replace([
        { ...hermes, schedule: { ...hermes.schedule, cron: `${"1,".repeat(46)}1 * * * *` } },
      ]),
    ).toBe("invalid_profiles");
  });

  it("refuses a stored snapshot that breaks a rule", () => {
    const qualified = qualify(saved(), hermes.id);
    const [first, second] = qualified.profiles;
    expect(() => parseCuratorProfileSnapshot({ ...qualified, version: 2 })).toThrow();
    expect(() =>
      parseCuratorProfileSnapshot({ ...qualified, profiles: [{ ...first, revision: 3 }, second] }),
    ).toThrow();
    expect(() =>
      parseCuratorProfileSnapshot({
        ...qualified,
        profiles: [{ ...first, harnessVersion: "0.16.0" }, second],
      }),
    ).toThrow();
    expect(() =>
      parseCuratorProfileSnapshot({ ...qualified, profiles: [{ ...first, provider: "bedrock" }] }),
    ).toThrow();
  });

  it("still reads a stored profile whose harness the catalog no longer lists", () => {
    const qualified = qualify(saved(), hermes.id);
    const [first, second] = qualified.profiles;
    const retired = { ...qualified, profiles: [first, { ...second, harness: "retired-harness" }] };
    const stored = parseCuratorProfileSnapshot(retired);
    expect(stored).toEqual(retired);
    expect(
      refusal(
        replaceProfiles(stored, 2, {
          profiles: [hermes, { ...claude, harness: "retired-harness" }],
        }),
      ),
    ).toBe("harness_unknown");
  });
});
