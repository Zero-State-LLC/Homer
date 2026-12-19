import { runInDurableObject } from "cloudflare:test";
import { env as bindings } from "cloudflare:workers";
import { openEventLedger } from "@zs-home/event-ledger";
import type { ProjectTimeline } from "@zs-home/projections";
import type { ActivityEvent } from "@zs-home/shared-contracts";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { event } from "../../event-ledger/test/fixture.js";
import { handleRequest, type Env } from "../src/index.js";
import { timelinePage } from "../src/timeline-ui.js";

const api = "/v1/timeline";
const workspace = "/v1/workspace/timeline";
const stylesheet = "/v1/workspace/timeline.css";
const projectId = "project:fixture";
const query = `?projectId=${projectId}`;

const config = {
  ACCESS_ISSUER: "https://synthetic.cloudflareaccess.com",
  ACCESS_READ_AUD: "synthetic-read",
  ACCESS_ADMIN_AUD: "synthetic-admin",
  CATALOG_NAME: "timeline-test",
};

let env: Env & Pick<typeof bindings, "EVENT_LEDGER">;
beforeEach(() => {
  const ledgerId = bindings.EVENT_LEDGER.newUniqueId();
  env = {
    ...bindings,
    ...config,
    EVENT_LEDGER: {
      get: (id, options) => bindings.EVENT_LEDGER.get(id, options),
      idFromName: () => ledgerId,
      newUniqueId: (options) => bindings.EVENT_LEDGER.newUniqueId(options),
      idFromString: (id) => bindings.EVENT_LEDGER.idFromString(id),
      getByName: () => bindings.EVENT_LEDGER.get(ledgerId),
      jurisdiction: (value) => bindings.EVENT_LEDGER.jurisdiction(value),
    },
  };
});

let key: JWTVerifyGetKey;
let read: string;
let admin: string;
let workload: string;
beforeAll(async () => {
  const keys = await generateKeyPair("RS256");
  key = createLocalJWKSet({ keys: [{ ...(await exportJWK(keys.publicKey)), kid: "timeline" }] });
  const token = (audience: string, claims: Record<string, string>) =>
    new SignJWT({ type: "app", ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "timeline" })
      .setIssuer(config.ACCESS_ISSUER)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(keys.privateKey);
  [read, admin, workload] = await Promise.all([
    token(config.ACCESS_READ_AUD, { sub: "synthetic-reader" }),
    token(config.ACCESS_ADMIN_AUD, { sub: "synthetic-admin" }),
    token(config.ACCESS_READ_AUD, { sub: "", common_name: "synthetic-host.access" }),
  ]);
});

function request(
  path: string,
  {
    token = read,
    method = "GET",
    origin,
    e = env,
  }: {
    token?: string | null;
    method?: string;
    origin?: string;
    e?: Env;
  } = {},
) {
  const headers = new Headers();
  if (token) headers.set("Cf-Access-Jwt-Assertion", token);
  if (origin) headers.set("Origin", origin);
  return handleRequest(new Request(`https://homer.example${path}`, { method, headers }), e, key);
}

function activity(
  id: string,
  kind: ActivityEvent["kind"],
  sourceSystem: ActivityEvent["provenance"]["sourceSystem"],
  data: ActivityEvent["data"] = {},
): ActivityEvent {
  const base = event(id);
  return {
    ...base,
    eventKey: `${sourceSystem}:${kind}:${id}`,
    kind,
    subject: id,
    data,
    provenance: {
      ...base.provenance,
      sourceSystem,
      sourceObjectId: id,
      sourceUrl: `https://example.test/${id}`,
    },
  };
}

async function append(...events: ActivityEvent[]) {
  const ledger = openEventLedger(env.EVENT_LEDGER);
  for (const observed of events)
    expect(await ledger.appendActivityEvent(observed)).toMatchObject({ outcome: "appended" });
}

it("admits read and admin Access JWTs and rejects anonymous, workload, cross-origin and POST requests", async () => {
  for (const path of [`${api}${query}`, workspace, stylesheet]) {
    expect((await request(path, { token: null })).status, path).toBe(401);
    expect((await request(path, { token: workload })).status, path).toBe(401);
    expect((await request(path, { origin: "https://other.example" })).status, path).toBe(403);
    expect((await request(path, { method: "POST" })).status, path).toBe(405);
    for (const token of [read, admin])
      expect((await request(path, { token, origin: "https://homer.example" })).status, path).toBe(
        200,
      );
  }
  for (const token of [read, admin]) {
    expect((await request(api, { token })).status).toBe(400);
    expect((await request(`${workspace}?projectId=bad`, { token })).status).toBe(400);
  }
});

it("validates the exact query contract before opening the Event Ledger", async () => {
  const e: Env = { ...env };
  delete e.EVENT_LEDGER;
  for (const invalid of [
    "",
    "?projectId=",
    "?projectId=bad",
    "?projectId=project:Uppercase",
    `${query}&projectId=${projectId}`,
    `${query}&timeZone=`,
    `${query}&timeZone=Moon/Base`,
    `${query}&timeZone=UTC&timeZone=Asia/Tokyo`,
    `${query}&limit=10`,
    `${query}&verifiedCompletions=%5B%5D`,
    `${query}&checkpoints=%5B%5D`,
    `${query}&asOf=2026-12-15T00:00:00Z`,
  ]) {
    const response = await request(`${api}${invalid}`, { e });
    expect(response.status, invalid).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_timeline_filters" });
  }
  const invalid = await request(`${workspace}?projectId=bad`, { e });
  expect(invalid.status).toBe(400);
  expect(invalid.headers.get("Content-Type")).toContain("text/html");
  expect(await invalid.text()).toContain("<p>invalid_timeline_filters</p>");
  const prompt = await request(workspace, { e });
  expect(prompt.status).toBe(200);
  const html = await prompt.text();
  expect(html).toContain('role="status">Enter a Project ID');
  expect(html).toContain('name="projectId" type="text" placeholder="project:homer" value=""');
  expect(html).not.toContain("Verified Event Ledger prefix");
});

it("accepts a 128-character Project ID and rejects longer IDs before reading the Event Ledger", async () => {
  const atLimit = "project:".padEnd(128, "a");
  const accepted = await request(`${api}?projectId=${atLimit}`);
  expect(accepted.status).toBe(200);
  expect(await accepted.json()).toMatchObject({ filters: { projectId: atLimit } });

  const e: Env = { ...env };
  delete e.EVENT_LEDGER;
  const oversized = `?projectId=${atLimit}a`;
  const rejected = await request(api + oversized, { e });
  expect(rejected.status).toBe(400);
  expect(await rejected.json()).toEqual({ error: "invalid_timeline_filters" });
  const page = await request(workspace + oversized, { e });
  expect(page.status).toBe(400);
  expect(await page.text()).toContain("<p>invalid_timeline_filters</p>");
});

it("distinguishes empty verified history from an unavailable Event Ledger", async () => {
  const response = await request(`${api}${query}`);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toContain("application/json");
  const body = await response.json<{ timeline: ProjectTimeline }>();
  expect(body).toMatchObject({
    state: "empty",
    head: null,
    filters: { projectId, timeZone: "America/Los_Angeles" },
    timeline: { projectId, milestones: [], blockers: [], releaseGates: [], warnings: [] },
  });
  expect(body.timeline.sourceFreshness.length).toBeGreaterThan(0);
  for (const source of body.timeline.sourceFreshness) expect(source.status).toBe("unknown");
  expect(await (await request(`${workspace}${query}`)).text()).toContain(
    "Verified Event Ledger prefix: 0",
  );

  const e: Env = { ...env };
  delete e.EVENT_LEDGER;
  const unavailable = await request(`${api}${query}`, { e });
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toEqual({ error: "timeline_unavailable" });
  const page = await request(`${workspace}${query}`, { e });
  expect(page.status).toBe(503);
  expect(await page.text()).toContain('role="alert"');
});

it("replays a Correction without changing the original Activity Event or shifting the Planned Date", async () => {
  const original = activity("plan", "milestone.planned", "linear", {
    milestoneId: "launch",
    plannedDate: "2026-12-15",
  });
  await append(original);
  const ledger = openEventLedger(env.EVENT_LEDGER);
  const prefix = await ledger.readHistory();
  const timeZones = ["America/Los_Angeles", "Asia/Tokyo"];
  for (const timeZone of timeZones) {
    const html = await (await request(`${workspace}${query}&timeZone=${timeZone}`)).text();
    expect(html).toContain("Planned Date: 2026-12-15");
  }
  const outcome = await ledger.appendCorrection({
    contract: "home.correction/v1",
    correctionId: "correct-plan",
    targetEventKey: original.eventKey,
    action: "supersede",
    reason: "Linear corrected the plan",
    replacement: {
      ...original,
      subject: "Corrected launch",
      data: { ...original.data, plannedDate: "2026-12-16" },
    },
    provenance: original.provenance,
  });
  expect(outcome).toMatchObject({ outcome: "appended", receipt: { sequence: 2 } });
  await append({
    ...activity("other-plan", "milestone.planned", "linear", { milestoneId: "other" }),
    projectId: "project:other",
  });
  const head = await ledger.head();
  expect(await ledger.readHistory({ throughSequence: 1 })).toEqual(prefix);
  expect(prefix[0]).toMatchObject({ payload: original });

  for (const timeZone of timeZones) {
    const viewQuery = `${query}&timeZone=${timeZone}`;
    const response = await request(`${api}${viewQuery}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      state: "ready",
      head,
      filters: { projectId, timeZone },
      timeline: {
        milestones: [
          {
            id: "launch",
            subject: "Corrected launch",
            plannedDate: "2026-12-16",
            actualDate: null,
            ownerActorId: null,
          },
        ],
      },
    });
    const html = await (await request(`${workspace}${viewQuery}`)).text();
    expect(html).toContain("Corrected launch");
    expect(html).toContain("Planned Date: 2026-12-16");
    expect(html).toContain("Owner: Unattributed");
    expect(html).toContain(`Verified Event Ledger prefix: 3 · ${head?.entryDigest}`);
  }
});

it("keeps missing Planned Dates and status-only Actual Dates unknown even with an evidence link", async () => {
  const completion = {
    ...activity("status", "milestone.completed", "linear", { milestoneId: "launch" }),
    evidence: [{ label: "Attached source", url: "https://example.test/attachment" }],
  };
  await append(
    activity("plan", "milestone.planned", "linear", { milestoneId: "launch" }),
    completion,
  );
  const warning = `${completion.eventKey}: completion requires verified evidence`;
  expect(await (await request(`${api}${query}`)).json()).toMatchObject({
    state: "ready",
    timeline: {
      milestones: [{ id: "launch", plannedDate: null, actualDate: null, evidence: [] }],
      warnings: [warning],
    },
  });
  const html = await (await request(`${workspace}${query}`)).text();
  expect(html).toContain("Planned Date: Unknown Date");
  expect(html).toContain("Actual Date: Unknown Date");
  expect(html).toContain("No verified completion evidence");
  expect(html).toContain(`<li>${warning}</li>`);
  expect(html).toContain(
    "Source Freshness: Unknown. Collection checkpoints are not available in this view.",
  );
});

it("scopes active Blockers by Source System and renders Release Gate evidence with Attribution", async () => {
  const blocker = {
    ...activity("review", "blocker.raised", "linear", {
      blockerId: "review",
      milestoneId: "launch",
    }),
    subject: "Awaiting review",
  };
  const ci = {
    ...activity("CI", "ci.completed", "github"),
    actor: { sourceAccount: "actor:looks-bound" },
    evidence: [{ label: "CI evidence", url: "https://example.test/ci-proof" }],
  };
  const verdict = {
    ...activity("Verdict", "factory.verdict_recorded", "software-factory"),
    actor: {
      sourceAccount: "synthetic-judge",
      actorId: "actor:judge",
      actorKind: "agent" as const,
    },
  };
  await append(
    blocker,
    activity("github-review", "blocker.raised", "github", { blockerId: "review" }),
    activity("github-clear", "blocker.cleared", "github", { blockerId: "review" }),
    ci,
    verdict,
  );

  expect(await (await request(`${api}${query}`)).json()).toMatchObject({
    state: "ready",
    timeline: {
      blockers: [
        { id: "linear:review", milestoneId: "launch", sourceUrl: blocker.provenance.sourceUrl },
      ],
      releaseGates: [ci, verdict],
    },
  });
  const html = await (await request(`${workspace}${query}&timeZone=UTC`)).text();
  for (const value of [
    "Blocker ID: linear:review",
    "Milestone: launch",
    'href="https://example.test/review"',
    "Source System: linear",
    "Source System: github",
    "Source System: software-factory",
    "Kind: ci.completed",
    "Kind: factory.verdict_recorded",
    "Actor: Unattributed · Source account: actor:looks-bound",
    "Actor: actor:judge · agent",
    `datetime="${ci.occurredAt}"`,
    "Nov 18, 2026, 11:01:02 PM UTC",
    `UTC: ${ci.occurredAt}`,
    `Event Key: ${ci.eventKey}`,
    "<summary>Evidence and Provenance</summary>",
    'href="https://example.test/ci-proof"',
    "Release Gate evidence preserves its Source System and does not automatically authorize a release.",
  ])
    expect(html).toContain(value);
});

it("renders every Projection warning, including dependency cycles and unexpected Milestone Authority", async () => {
  const unexpected = activity("unexpected", "milestone.planned", "github", {
    milestoneId: "ignored",
  });
  await append(unexpected);
  const authorityWarning = `${unexpected.eventKey}: unexpected Milestone Authority`;
  expect(await (await request(`${api}${query}`)).json()).toMatchObject({
    state: "ready",
    timeline: { milestones: [], warnings: [authorityWarning] },
  });
  await append(
    activity("alpha", "milestone.planned", "linear", {
      milestoneId: "alpha",
      dependencies: ["beta", "missing"],
    }),
    activity("beta", "milestone.planned", "linear", {
      milestoneId: "beta",
      dependencies: ["alpha"],
    }),
  );
  const warnings = [
    authorityWarning,
    "Milestone alpha: dependency cycle",
    "Milestone alpha: unknown dependency missing",
  ];
  expect(await (await request(`${api}${query}`)).json()).toMatchObject({ timeline: { warnings } });
  const html = await (await request(`${workspace}${query}`)).text();
  expect(html).toContain("<h2>Warnings</h2>");
  for (const warning of warnings) expect(html).toContain(`<li>${warning}</li>`);
  expect(html).toContain("Dependencies: beta, missing");
});

it("applies a Correction at entry 2,000 and refuses the entire prefix at 2,001", async () => {
  const stub = env.EVENT_LEDGER.get(env.EVENT_LEDGER.idFromName("event-ledger"));
  const plan = activity("plan", "milestone.planned", "linear", { milestoneId: "launch" });
  await runInDurableObject(stub, (ledger) => {
    expect(ledger.appendActivityEvent(plan).outcome).toBe("appended");
    for (let sequence = 2; sequence < 2_000; sequence++) {
      const outcome = ledger.appendActivityEvent(event(`timeline-boundary-${sequence}`));
      if (outcome.outcome !== "appended") throw new Error(`Append failed at ${sequence}`);
    }
    expect(
      ledger.appendCorrection({
        contract: "home.correction/v1",
        correctionId: "boundary-plan",
        targetEventKey: plan.eventKey,
        action: "supersede",
        reason: "Linear corrected the plan",
        replacement: { ...plan, subject: "Corrected launch" },
        provenance: plan.provenance,
      }),
    ).toMatchObject({ outcome: "appended", receipt: { sequence: 2_000 } });
  });
  const atLimit = await request(`${api}${query}`);
  expect(atLimit.status).toBe(200);
  expect(await atLimit.json()).toMatchObject({
    state: "ready",
    head: { sequence: 2_000 },
    timeline: { milestones: [{ id: "launch", subject: "Corrected launch" }] },
  });

  await append({ ...event("over-limit"), projectId: "project:other" });
  expect((await stub.head())?.sequence).toBe(2_001);
  const response = await request(`${api}${query}`);
  expect(response.status).toBe(413);
  expect(await response.json()).toEqual({ error: "timeline_history_too_large" });
  const page = await request(`${workspace}${query}`);
  expect(page.status).toBe(413);
  expect(await page.text()).toContain("timeline_history_too_large");
});

it("refuses corrupt Event Ledger history", async () => {
  await append(activity("plan", "milestone.planned", "linear", { milestoneId: "launch" }));
  const stub = env.EVENT_LEDGER.get(env.EVENT_LEDGER.idFromName("event-ledger"));
  await runInDurableObject(stub, (_ledger, state) => {
    state.storage.sql.exec("DROP TRIGGER entries_no_update");
    state.storage.sql.exec(
      "UPDATE entries SET entry_digest = ? WHERE sequence = 1",
      "a".repeat(64),
    );
  });
  const response = await request(`${api}${query}`);
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "timeline_unavailable" });
});

it("escapes Activity Event subjects and evidence labels, refuses javascript URLs, and serves CSS with CSP", async () => {
  const unsafeUrl = "javascript:alert(1)";
  const ledger = openEventLedger(env.EVENT_LEDGER);
  const events = [
    activity("plan", "milestone.planned", "linear", { milestoneId: "launch" }),
    activity("blocker", "blocker.raised", "linear", { blockerId: "review" }),
    activity("gate", "ci.completed", "github"),
  ];
  for (const observed of events) {
    expect(
      await ledger.appendActivityEvent({
        ...observed,
        provenance: { ...observed.provenance, sourceUrl: unsafeUrl },
      }),
    ).toMatchObject({ outcome: "refused" });
    expect(
      await ledger.appendActivityEvent({
        ...observed,
        evidence: [{ label: "Unsafe evidence", url: unsafeUrl }],
      }),
    ).toMatchObject({ outcome: "refused" });
  }
  await append(
    ...events.map((observed) => ({
      ...observed,
      subject: `<script>"${observed.subject}"</script>`,
      evidence: [{ label: "<Evidence>", url: "https://example.test/proof?a=1&b=2" }],
    })),
  );
  const response = await request(`${workspace}${query}`);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Security-Policy")).toContain("form-action 'self'");
  const html = await response.text();
  for (const { subject } of events)
    expect(html).toContain(`&lt;script&gt;&quot;${subject}&quot;&lt;/script&gt;`);
  expect(html).not.toContain("<script>");
  expect(html).not.toContain('href="javascript:');
  expect(html).toContain('href="https://example.test/proof?a=1&amp;b=2"');
  expect(html).toContain("&lt;Evidence&gt;");
  expect(html).toContain('<nav aria-label="Workspace">');
  expect(html).toContain('<form method="get" action="/v1/workspace/timeline">');
  const css = await request(stylesheet);
  expect(css.status).toBe(200);
  expect(css.headers.get("Content-Type")).toContain("text/css");
});

it("renders unsafe and invalid URLs as escaped text at the view boundary", async () => {
  const unsafeUrl = "javascript:alert('<tag>')";
  const invalidUrl = "invalid<url>";
  const gate = activity("gate", "ci.completed", "github");
  const html = await timelinePage(
    { projectId, timeZone: "UTC" },
    {
      head: null,
      timeline: {
        projectId,
        milestones: [
          {
            id: "launch",
            subject: "Launch",
            plannedDate: "2026-12-15",
            actualDate: gate.occurredAt,
            ownerActorId: null,
            dependencies: [],
            evidence: [unsafeUrl, invalidUrl],
          },
        ],
        blockers: [
          { id: "linear:review", milestoneId: null, subject: "Review", sourceUrl: unsafeUrl },
        ],
        releaseGates: [
          {
            ...gate,
            provenance: { ...gate.provenance, sourceUrl: unsafeUrl },
            evidence: [{ label: "<Evidence>", url: invalidUrl }],
          },
        ],
        sourceFreshness: [],
        warnings: ["Unknown dependency <tag>"],
      },
    },
  ).text();
  expect(html).toContain(`Actual Date: <time datetime="${gate.occurredAt}"`);
  expect(html).toContain("Milestone: Unlinked");
  expect(html).toContain("javascript:alert(&#39;&lt;tag&gt;&#39;)");
  expect(html).toContain("invalid&lt;url&gt;");
  expect(html).toContain("<li>Unknown dependency &lt;tag&gt;</li>");
  expect(html).toContain("<p>&lt;Evidence&gt;</p>");
  expect(html).not.toContain('href="javascript:');
  expect(html).not.toContain('href="invalid');
});
