import { env } from "cloudflare:workers";
import { abortAllDurableObjects, runInDurableObject } from "cloudflare:test";
import { beforeAll, expect, it } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { openEventLedger } from "@zs-home/event-ledger";
import { validateActivityEvent, type ActivityEvent } from "@zs-home/shared-contracts/workers";
import type { CuratorProfileInput } from "@zs-home/curator-runner/profiles";
import { handleRequest, type Env } from "../src/index.js";
import { buildProfileSwitchedEvent } from "../src/curator-profile-events.js";
import { handleCuratorProfiles, profileListing } from "../src/curator-profiles.js";

let privateKey: CryptoKey;
let key: JWTVerifyGetKey;
const config = {
  ACCESS_ISSUER: "https://synthetic.cloudflareaccess.com",
  ACCESS_READ_AUD: "synthetic-read",
  ACCESS_ADMIN_AUD: "synthetic-admin",
  CATALOG_NAME: "synthetic",
};
beforeAll(async () => {
  const keys = await generateKeyPair("RS256");
  privateKey = keys.privateKey;
  const publicKey = await exportJWK(keys.publicKey);
  publicKey.kid = "test";
  key = createLocalJWKSet({ keys: [publicKey] });
});
function token(audience = config.ACCESS_ADMIN_AUD) {
  return new SignJWT({
    type: "app",
    sub: "synthetic-principal",
    iss: config.ACCESS_ISSUER,
    aud: audience,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 300,
  })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .sign(privateKey);
}
function testEnv(): Env {
  return { ...env, ...config, CATALOG_NAME: crypto.randomUUID() };
}
const PROFILES = "/v1/admin/curator/profiles";
const ACTIVE = "/v1/admin/curator/profiles/active";
const VIEW = "/v1/admin/curator/profiles/view";
function request(
  jwt: string | null,
  options: { method?: string; path?: string; body?: string; headers?: Record<string, string> } = {},
) {
  return new Request(`https://homer.example${options.path ?? PROFILES}`, {
    method: options.method ?? "GET",
    headers: {
      ...(jwt ? { "Cf-Access-Jwt-Assertion": jwt } : {}),
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...(options.body !== undefined ? { body: options.body } : {}),
  });
}
const put = (jwt: string, body: unknown, revision: string, path = PROFILES) =>
  request(jwt, {
    method: "PUT",
    path,
    body: JSON.stringify(body),
    headers: { "If-Match": revision },
  });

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
const codex: CuratorProfileInput = {
  ...hermes,
  id: "codex-openai",
  harness: "codex",
  provider: "openai",
  model: "gpt-5",
};
const digest = "d".repeat(64);
const store = (e: Env) => e.CURATOR_PROFILES.get(e.CURATOR_PROFILES.idFromName(e.CATALOG_NAME));
/** What the Qualification dry run will do: there is no HTTP route for it. */
async function qualify(e: Env, id: string, expected: number) {
  const result = await store(e).recordQualification(
    expected,
    { profileId: id, revision: 1, harnessVersion: "0.15.2", passedOn: "2026-11-30" },
    digest,
  );
  expect(result.ok).toBe(true);
}

it("starts empty and requires the admin audience on every path", async () => {
  const e = testEnv(),
    reader = await token(config.ACCESS_READ_AUD),
    admin = await token();
  for (const path of [PROFILES, ACTIVE, VIEW]) {
    expect((await handleRequest(request(null, { path }), e, key)).status).toBe(401);
    expect((await handleRequest(request(reader, { path }), e, key)).status).toBe(401);
  }
  expect((await handleRequest(put(reader, { profiles: [] }, '"0"'), e, key)).status).toBe(401);
  const empty = await handleRequest(request(admin), e, key);
  expect(empty.status).toBe(200);
  expect(empty.headers.get("ETag")).toBe('"0"');
  expect(await empty.json()).toEqual({ version: 1, revision: 0, active: null, profiles: [] });
  const active = await handleRequest(request(admin, { path: ACTIVE }), e, key);
  expect(await active.json()).toEqual({ revision: 0, profile: null });
});

it("replaces by compare-and-swap and refuses a stale writer", async () => {
  const e = testEnv(),
    admin = await token();
  const saved = await handleRequest(put(admin, { profiles: [hermes] }, '"0"'), e, key);
  expect(saved.status).toBe(200);
  expect(saved.headers.get("ETag")).toBe('"1"');
  expect(await saved.json()).toMatchObject({ revision: 1, profiles: [{ ...hermes, revision: 1 }] });
  const stale = await handleRequest(put(admin, { profiles: [] }, '"0"'), e, key);
  expect(stale.status).toBe(409);
  expect(await stale.json()).toEqual({ error: "revision_conflict" });
  const switchStale = await handleRequest(
    put(admin, { profileId: hermes.id }, '"0"', ACTIVE),
    e,
    key,
  );
  expect(switchStale.status).toBe(409);
});

it("refuses bad requests with the status and reason for each", async () => {
  const e = testEnv(),
    admin = await token();
  const cases: [Request, number, string?][] = [
    [request(admin, { method: "PUT", body: JSON.stringify({ profiles: [] }) }), 428],
    [put(admin, { profiles: [] }, "0"), 400, "invalid_precondition"],
    [
      request(admin, {
        method: "PUT",
        body: JSON.stringify({ profiles: [] }),
        headers: { "If-Match": '"0"', "Content-Type": "text/plain" },
      }),
      415,
    ],
    [put(admin, { profiles: [], pad: "x".repeat(70 * 1024) }, '"0"'), 413],
    [
      request(admin, { method: "PUT", body: "{", headers: { "If-Match": '"0"' } }),
      400,
      "invalid_json",
    ],
    [put(admin, { profiles: [{ ...hermes, id: "Bad" }] }, '"0"'), 400, "invalid_profiles"],
    [
      put(admin, { profiles: [{ ...hermes, harness: "claude-code", provider: "openai" }] }, '"0"'),
      400,
      "provider_unsupported",
    ],
    [put(admin, { profiles: [{ ...hermes, harness: "openclaw" }] }, '"0"'), 400, "harness_unknown"],
    [put(admin, { profileId: hermes.id, extra: 1 }, '"0"', ACTIVE), 400, "invalid_request"],
    [put(admin, { profileId: "missing" }, '"0"', ACTIVE), 400, "unknown_profile"],
    [request(admin, { method: "POST" }), 405],
    [request(admin, { method: "DELETE", path: ACTIVE }), 405],
    [request(admin, { method: "PUT", path: VIEW }), 405],
    [request(admin, { headers: { Origin: "https://elsewhere.example" } }), 403],
    [request(admin, { path: `${VIEW}?revision=9` }), 404, "revision_not_found"],
    [request(admin, { path: `${VIEW}?revision=01` }), 400, "invalid_revision"],
    [request(admin, { path: `${VIEW}?other=1` }), 400, "invalid_revision"],
  ];
  for (const [req, status, reason] of cases) {
    const response = await handleRequest(req, e, key);
    const label = `${req.method} ${new URL(req.url).pathname}${new URL(req.url).search}`;
    expect(response.status, label).toBe(status);
    if (reason) expect(await response.json(), label).toEqual({ error: reason });
  }
  expect(await (await handleRequest(request(admin), e, key)).json()).toMatchObject({ revision: 0 });
});

it("switches only to a qualified option, once the store has recorded its Qualification", async () => {
  const e = testEnv(),
    admin = await token();
  await handleRequest(put(admin, { profiles: [hermes, codex] }, '"0"'), e, key);
  const unqualified = await handleRequest(
    put(admin, { profileId: hermes.id }, '"1"', ACTIVE),
    e,
    key,
  );
  expect(unqualified.status).toBe(409);
  expect(await unqualified.json()).toEqual({ error: "profile_not_qualified" });
  await qualify(e, hermes.id, 1);
  const switched = await handleRequest(put(admin, { profileId: hermes.id }, '"2"', ACTIVE), e, key);
  expect(switched.status).toBe(200);
  expect(switched.headers.get("ETag")).toBe('"3"');
  expect(await switched.json()).toMatchObject({
    revision: 3,
    profile: { id: hermes.id, revision: 1, qualification: { passedOn: "2026-11-30" } },
  });
  const again = await handleRequest(put(admin, { profileId: hermes.id }, '"3"', ACTIVE), e, key);
  expect(await again.json()).toEqual({ error: "already_active" });
  const removed = await handleRequest(put(admin, { profiles: [codex] }, '"3"'), e, key);
  expect(removed.status).toBe(409);
  expect(await removed.json()).toEqual({ error: "active_profile_removed" });
  const redefined = await handleRequest(
    put(admin, { profiles: [{ ...hermes, host: "galadriel" }, codex] }, '"3"'),
    e,
    key,
  );
  expect(await redefined.json()).toEqual({ error: "active_profile_changed" });
});

it("escapes every stored value in the listing", () => {
  const markup = `<script>alert("x")</script>`;
  const html = profileListing({
    version: 1,
    revision: 1,
    active: null,
    profiles: [
      {
        ...hermes,
        id: "hermes-cloudflare",
        harness: markup,
        harnessVersion: `"><img src=x>`,
        model: markup,
        host: "a&b",
        schedule: { cron: `<b>`, timeZone: "America/Los_Angeles" },
        revision: 1,
        qualification: { revision: 1, harnessVersion: `"><img src=x>`, passedOn: "<i>" },
      },
    ],
  });
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<img");
  expect(html).not.toContain("<b>");
  expect(html).not.toContain("<i>");
  expect(html).toContain("&#60;script&#62;alert(&#34;x&#34;)");
  expect(html).toContain("a&#38;b");
});

it("lists options read-only, with Qualification and the active one, behind strict headers", async () => {
  const e = testEnv(),
    admin = await token();
  await handleRequest(put(admin, { profiles: [hermes, codex] }, '"0"'), e, key);
  await qualify(e, hermes.id, 1);
  await handleRequest(put(admin, { profileId: hermes.id }, '"2"', ACTIVE), e, key);
  const response = await handleRequest(request(admin, { path: VIEW }), e, key);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toContain("text/html");
  expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
  expect(response.headers.get("Content-Security-Policy")).not.toContain("script-src");
  expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  const html = await response.text();
  expect(html).not.toContain("<script");
  expect(html).not.toContain("<form");
  expect(html).toContain("Catalog revision 3.");
  expect(html).toMatch(/hermes-cloudflare.*Qualified on 2026-11-30<\/td><td>Active</s);
  expect(html).toMatch(/codex-openai.*Not qualified<\/td><td><\/td>/s);
  const before = await (
    await handleRequest(request(admin, { path: `${VIEW}?revision=1` }), e, key)
  ).text();
  expect(before).toContain("Catalog revision 1.");
  expect(before).not.toContain("Qualified on");
});

it("keeps one concurrent winner and immutable history across restart", async () => {
  const id = env.CURATOR_PROFILES.newUniqueId();
  const a = env.CURATOR_PROFILES.get(id),
    b = env.CURATOR_PROFILES.get(id);
  const results = await Promise.all([
    a.replace(0, { profiles: [hermes] }, "a".repeat(64)),
    b.replace(0, { profiles: [codex] }, "b".repeat(64)),
  ]);
  expect(results.filter((result) => result.ok)).toHaveLength(1);
  expect(results.filter((result) => !result.ok)).toEqual([
    { ok: false, reason: "revision_conflict" },
  ]);
  const saved = await a.read();
  await abortAllDurableObjects();
  const restored = env.CURATOR_PROFILES.get(id);
  expect(await restored.read()).toEqual(saved);
  await runInDurableObject(restored, (_object, state) => {
    expect(() => state.storage.sql.exec("DELETE FROM curator_profile_history")).toThrow();
    expect(() =>
      state.storage.sql.exec("UPDATE curator_profile_history SET snapshot='{}'"),
    ).toThrow();
    const row = state.storage.sql
      .exec<{ principal_digest: string; operation: string }>(
        "SELECT principal_digest, operation FROM curator_profile_history",
      )
      .one();
    expect(row.principal_digest).toMatch(/^[ab]{64}$/);
    expect(row.operation).toBe("replace");
  });
});

it("builds a valid switch event shaped like the contract fixture, and appends none without a port", async () => {
  const e = testEnv(),
    admin = await token();
  const ledger = openEventLedger(env.EVENT_LEDGER);
  const entries = (await ledger.readHistory()).length;
  await handleRequest(put(admin, { profiles: [hermes, codex] }, '"0"'), e, key);
  await qualify(e, hermes.id, 1);
  await handleRequest(put(admin, { profileId: hermes.id }, '"2"', ACTIVE), e, key);
  expect((await ledger.readHistory()).length).toBe(entries);

  expect(await store(e).recordedSwitch(2)).toBeNull();
  const recorded = await store(e).recordedSwitch(3);
  if (recorded === null) throw new Error("switch not recorded");
  expect(recorded).toMatchObject({ revision: 3, from: null, to: hermes.id });
  const event = buildProfileSwitchedEvent(recorded, { viewUrl: `https://homer.example${VIEW}` });
  expect(validateActivityEvent(event).ok).toBe(true);
  // activity-event-v3-homer-curator-profile-switched.json, with this switch's values.
  expect(event).toEqual({
    contract: "home.activity-event/v3",
    eventKey: "homer:curator.profile_switched:3",
    kind: "curator.profile_switched",
    occurredAt: recorded.recordedAt,
    actor: { sourceAccount: `access:${recorded.principalDigest}` },
    subject: "Curator Profile switched to revision 3",
    provenance: {
      sourceSystem: "homer",
      sourceObjectId: "curator-profile/3",
      sourceUrl: `https://homer.example${VIEW}?revision=3`,
      collector: "curator-profile-store",
      collectorVersion: expect.any(String) as string,
      collectedAt: recorded.recordedAt,
    },
    evidence: [
      { label: "before", url: `https://homer.example${VIEW}?revision=2` },
      { label: "after", url: `https://homer.example${VIEW}?revision=3` },
    ],
  });
  expect(buildProfileSwitchedEvent(recorded, { viewUrl: `https://homer.example${VIEW}` })).toEqual(
    event,
  );
  const bound = buildProfileSwitchedEvent(recorded, {
    viewUrl: `https://homer.example${VIEW}`,
    binding: { actorId: "actor:danny", actorKind: "human" },
  });
  expect(bound.actor).toEqual({
    sourceAccount: `access:${recorded.principalDigest}`,
    actorId: "actor:danny",
    actorKind: "human",
  });
  for (const viewUrl of [
    `http://homer.example${VIEW}`,
    `https://homer.example${VIEW}?revision=1`,
    `https://homer.example${VIEW}?`,
    `https://homer.example${VIEW}#top`,
    VIEW,
  ]) {
    expect(() => buildProfileSwitchedEvent(recorded, { viewUrl }), viewUrl).toThrow(
      "invalid_view_url",
    );
  }
});

it("appends exactly the recorded switch's event when given a port", async () => {
  const e = testEnv(),
    admin = await token();
  const appended: ActivityEvent[] = [];
  const port = {
    append: (event: ActivityEvent) => {
      appended.push(event);
      return Promise.resolve();
    },
  };
  await handleCuratorProfiles(put(admin, { profiles: [hermes] }, '"0"'), e, key, port);
  expect(appended).toEqual([]);
  await qualify(e, hermes.id, 1);
  const switched = await handleCuratorProfiles(
    put(admin, { profileId: hermes.id }, '"2"', ACTIVE),
    e,
    key,
    port,
  );
  expect(switched.status).toBe(200);
  expect(appended.map((event) => event.eventKey)).toEqual(["homer:curator.profile_switched:3"]);
  const failing = { append: () => Promise.reject(new Error("ledger down")) };
  await handleRequest(put(admin, { profiles: [hermes, codex] }, '"3"'), e, key);
  const codexRevision = 4;
  expect(
    (
      await store(e).recordQualification(
        4,
        {
          profileId: codex.id,
          revision: codexRevision,
          harnessVersion: "0.15.2",
          passedOn: "2026-12-01",
        },
        digest,
      )
    ).ok,
  ).toBe(true);
  const unrecorded = await handleCuratorProfiles(
    put(admin, { profileId: codex.id }, '"5"', ACTIVE),
    e,
    key,
    failing,
  );
  expect(unrecorded.status).toBe(503);
  expect(await unrecorded.json()).toEqual({ error: "event_append_failed", revision: 6 });
  expect(await store(e).recordedSwitch(6)).toMatchObject({ from: hermes.id, to: codex.id });
});
