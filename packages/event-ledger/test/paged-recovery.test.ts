import { env, type WorkflowStep } from "cloudflare:workers";
import { abortAllDurableObjects, runInDurableObject } from "cloudflare:test";
import { beforeEach, expect, it } from "vitest";
import { projectActivityCalendar } from "@zs-home/projections";
import { LedgerRecoveryWorkflow, runPagedRecovery } from "../src/recovery-workflow.js";
import type { PagedParams } from "../src/paged-recovery.js";
import { ledgerArchiveBytes, MAX_LEDGER_ARCHIVE_BYTES } from "../src/archive.js";
import {
  checkManifest,
  MANIFEST_BYTES,
  manifestKey,
  MAX_PAGES,
  pageKey,
  PAGE_BYTES,
  PAGE_ENTRIES,
  type Manifest,
} from "../src/paged-archive.js";
import { canonicalJson, digest, entryBody } from "../src/canonical.js";
import { ledgerRpcData } from "../src/rpc-data.js";
import { openEventLedger, type LedgerRpc } from "../src/client.js";
import { replayEffectiveHistory, verifyHistory } from "../src/history.js";
import type { LedgerEntry } from "../src/types.js";
import { event } from "./fixture.js";
import { describePagedRecoveryContract } from "./paged-recovery-contract.js";

let drillId: string;
beforeEach(() => {
  drillId = crypto.randomUUID();
});
const source = () => env.EVENT_LEDGER.getByName(drillId);
const target = () => env.RECOVERY_LEDGER.getByName(drillId);
const bucket = env.ARCHIVE_BUCKET;

// Only step scheduling is local. All pages cross the actual Workers RPC and R2 bindings.
function steps(after?: (name: string) => Promise<void>) {
  return {
    async do(name: string, run: () => Promise<unknown>) {
      const result = await run();
      await after?.(name);
      return result;
    },
  } as unknown as WorkflowStep;
}
function workflow(payload: PagedParams, step = steps(), restoreEnabled = true) {
  return runPagedRecovery(
    {
      RECOVERY_ENABLED: "true",
      RESTORE_ENABLED: String(restoreEnabled),
      ARCHIVE_BUCKET: bucket,
      RECOVERY_LEDGER: env.RECOVERY_LEDGER,
      ...(payload.mode === "backup"
        ? { SOURCE_LEDGER: env.EVENT_LEDGER, SOURCE_LEDGER_NAME: drillId }
        : {}),
    },
    payload,
    step,
  );
}
async function backup(checkpoint?: NonNullable<PagedParams["expectedHead"]>) {
  const expectedHead = checkpoint ?? ledgerRpcData(await source().head());
  const saved = await workflow({ version: 2, mode: "backup", expectedHead });
  if (saved.outcome !== "backed_up") throw new Error("expected a backup receipt");
  const params = {
    version: 2 as const,
    mode: "restore" as const,
    drillId,
    expectedHead,
    expectedDigest: saved.digest,
    backupId: saved.backupId,
  };
  const key = manifestKey(params.backupId);
  const manifest = await (await bucket.get(key))!.json<Manifest>();
  expect(digest(manifest)).toBe(saved.digest);
  return { params, key, manifest };
}

function client(get: typeof source) {
  return openEventLedger({ get, idFromName: () => get().id } as unknown as typeof env.EVENT_LEDGER);
}
const live = client(source);
const isolated = client(target);
async function seed(count: number) {
  const store = source();
  for (let i = 0; i < count; i++) await store.appendActivityEvent(event(String(i)));
}

function invoke(payload: unknown, enabled = true, withSource = true) {
  const bindings = {
    RECOVERY_ENABLED: String(enabled),
    RESTORE_ENABLED: "true",
    RECOVERY_LEDGER: env.RECOVERY_LEDGER,
    ARCHIVE_BUCKET: bucket,
    ...(withSource ? { SOURCE_LEDGER: env.EVENT_LEDGER, SOURCE_LEDGER_NAME: drillId } : {}),
  };
  // The local ExecutionContext shim cannot construct a native WorkflowEntrypoint.
  return LedgerRecoveryWorkflow.prototype.run.call(
    { env: bindings },
    {
      payload: payload as PagedParams,
      timestamp: new Date(),
      instanceId: drillId,
      workflowName: "recovery",
    },
    steps(),
  );
}

it("checks the recovery gate before dispatch and the v1 source before parsing", async () => {
  for (const payload of [null, undefined, false, 1, "backup"]) {
    await expect(invoke(payload, false)).rejects.toThrow("recovery_disabled");
    await expect(invoke(payload)).rejects.toThrow("invalid_ledger_recovery_parameters");
  }
  await expect(invoke({}, true, false)).rejects.toThrow("recovery_disabled");
});

it("rejects unknown keys and malformed paged parameters with one public error", async () => {
  const request = { version: 2, mode: "backup", expectedHead: null };
  const hash = "0".repeat(64);
  const restore = { ...request, mode: "restore", drillId, backupId: hash, expectedDigest: hash };
  for (const payload of [
    { ...request, version: 3 },
    { ...request, extra: true },
    { ...request, expectedHead: {} },
    { ...request, expectedHead: { sequence: 0, entryDigest: hash } },
    { ...restore, extra: true },
    { ...restore, mode: "verify", extra: true },
    { ...restore, expectedHead: { sequence: 1, entryDigest: hash, extra: true } },
    { ...restore, backupId: 42 },
    { ...restore, mode: "unknown" },
  ]) {
    await expect(invoke(payload)).rejects.toThrow("invalid_ledger_recovery_parameters");
  }
});

it("rejects a wrong or missing checkpoint before writing the first R2 page", async () => {
  await seed(PAGE_ENTRIES + 1);
  const head = ledgerRpcData(await source().head())!;
  for (const expectedHead of [
    { ...head, entryDigest: "0".repeat(64) },
    { ...head, sequence: head.sequence + 1 },
  ]) {
    await expect(invoke({ version: 2, mode: "backup", expectedHead })).rejects.toThrow(
      "trusted_head_mismatch",
    );
    const id = digest({ version: 2, source: source().id.toString(), head: expectedHead });
    expect((await bucket.list({ prefix: `event-ledger/v2/${id}/` })).objects).toHaveLength(0);
  }
});

it("accepts 1,000 full page descriptors within Workflow limits and refuses one more", () => {
  const backupId = "0".repeat(64);
  function manifest(count: number): Manifest {
    const entries = count * PAGE_ENTRIES;
    const pages = Array.from({ length: count }, (_, index) => {
      const first = index * PAGE_ENTRIES + 1;
      return {
        key: pageKey(backupId, first),
        first,
        last: first + PAGE_ENTRIES - 1,
        bytes: PAGE_BYTES,
        sha256: "f".repeat(64),
      };
    });
    return {
      version: 2,
      backupId,
      head: { sequence: entries, entryDigest: backupId },
      entries,
      pages,
    };
  }
  expect(MAX_PAGES).toBe(1000);
  expect(MAX_PAGES + 2).toBeLessThanOrEqual(1024);
  const full = manifest(MAX_PAGES);
  expect(ledgerArchiveBytes(full)).toBeLessThanOrEqual(MANIFEST_BYTES);
  expect(MANIFEST_BYTES).toBeLessThanOrEqual(512 * 1024);
  expect(() => checkManifest(full, backupId, full.head)).not.toThrow();
  const oversized = manifest(MAX_PAGES + 1);
  expect(() => checkManifest(oversized, backupId, oversized.head)).toThrow(
    "ledger_manifest_mismatch",
  );
});

it.each(["entries", "bytes"])(
  "backs up and restores beyond just the v1 %s ceiling",
  async (limit) => {
    if (limit === "entries") await seed(1001);
    else {
      // Include a maximum-size payload and multi-byte UTF-8.
      for (let i = 0; i < 5; i++) {
        const large = { ...event(String(i)), data: { text: "é" } };
        large.data.text += "x".repeat((i === 0 ? 1024 * 1024 : 850000) - ledgerArchiveBytes(large));
        expect((await live.appendActivityEvent(large)).outcome).toBe("appended");
      }
    }
    const history = await live.readHistory();
    expect(history.length).toBe(limit === "entries" ? 1001 : 5);
    expect(ledgerArchiveBytes(history) > MAX_LEDGER_ARCHIVE_BYTES).toBe(limit === "bytes");
    const { params, manifest } = await backup();
    expect(manifest.pages.length).toBeGreaterThan(1);
    for (const page of manifest.pages) {
      expect(page.bytes).toBeLessThanOrEqual(PAGE_BYTES);
      expect(page.last - page.first + 1).toBeLessThanOrEqual(PAGE_ENTRIES);
    }
    expect(await workflow(params)).toMatchObject({ outcome: "verified", entries: history.length });
    await abortAllDurableObjects();
    expect(await workflow({ ...params, mode: "verify" }, steps(), false)).toMatchObject({
      head: params.expectedHead,
    });
    expect(await isolated.readHistory()).toEqual(history);
  },
);

const original = event();
const retract = {
  contract: "home.correction/v1",
  correctionId: "withdraw",
  action: "retract",
  targetEventKey: original.eventKey,
  reason: "Synthetic evidence",
  provenance: original.provenance,
};
function supersede(subject: string) {
  return {
    ...retract,
    correctionId: subject,
    action: "supersede",
    replacement: { ...original, subject },
  };
}

it("reconciles orphan pages and racing manifest commits at a fixed head during later appends", async () => {
  await live.appendActivityEvent(original);
  await seed(2 * PAGE_ENTRIES);
  const expectedHead = ledgerRpcData(await source().head())!;
  const input = { version: 2 as const, mode: "backup" as const, expectedHead };
  const interrupt = steps(async (name) => {
    if (name.endsWith("from 1")) {
      await live.appendActivityEvent(event("later"));
      await live.appendCorrection(retract);
    } else throw new Error("lost page acknowledgement");
  });
  await expect(workflow(input, interrupt)).rejects.toThrow("lost page acknowledgement");
  const backupId = digest({ version: 2, source: source().id.toString(), head: expectedHead });
  const objects = (await bucket.list({ prefix: `event-ledger/v2/${backupId}/` })).objects;
  expect(objects).toHaveLength(2);
  expect(await bucket.get(manifestKey(backupId))).toBeNull();
  await expect(
    workflow({
      version: 2,
      mode: "restore",
      drillId,
      backupId,
      expectedHead,
      expectedDigest: "0".repeat(64),
    }),
  ).rejects.toThrow("ledger_recovery_backup_missing");
  const [first, second] = await Promise.all([backup(expectedHead), backup(expectedHead)]);
  expect(second).toEqual(first);
  expect(first.manifest.pages.map((p) => [p.first, p.last])).toEqual([
    [1, PAGE_ENTRIES],
    [PAGE_ENTRIES + 1, 2 * PAGE_ENTRIES],
    [2 * PAGE_ENTRIES + 1, 2 * PAGE_ENTRIES + 1],
  ]);
  for (const object of objects) {
    const stored = await bucket.get(object.key);
    expect(stored!.version).toBe(object.version);
  }
  const prefix = await live.readHistory({ throughSequence: expectedHead.sequence });
  for (const p of first.manifest.pages) {
    const entries = prefix.slice(p.first - 1, p.last);
    expect(await (await bucket.get(p.key))!.text()).toBe(canonicalJson(entries));
    expect(p.sha256).toBe(digest(entries));
  }
  expect((await backup()).params.backupId).not.toBe(backupId);
  await workflow(first.params);
  expect(await isolated.readHistory()).toEqual(prefix);
});

it("keeps a partial import private and resumes through lost page and final acknowledgements", async () => {
  const first = await live.appendActivityEvent(original);
  await seed(PAGE_ENTRIES - 1);
  const correction = await live.appendCorrection(supersede("Revised"));
  await live.appendCorrection(retract);
  await live.appendCorrection(supersede("Restored"));
  const history = await live.readHistory();
  const calendar = { timeZone: "UTC", bucket: "day" as const };
  const projection = projectActivityCalendar(replayEffectiveHistory(history), calendar);
  const { params, manifest } = await backup();
  for (const page of manifest.pages) {
    const interrupt = steps((name) => {
      if (name === `restore Event Ledger from ${page.first}`)
        throw new Error("lost acknowledgement");
      return Promise.resolve();
    });
    await expect(workflow(params, interrupt)).rejects.toThrow("lost acknowledgement");
    await abortAllDurableObjects();
    if (page.first === 1) {
      await expect(workflow({ ...params, mode: "verify" })).rejects.toThrow(
        "ledger_restore_incomplete",
      );
      const rpc = target() as unknown as LedgerRpc;
      await expect(async () => rpc.readHistory()).rejects.toThrow("ledger_restore_incomplete");
      await expect(async () => rpc.appendActivityEvent(event("during"))).rejects.toThrow(
        "ledger_restore_incomplete",
      );
    }
  }
  const receipt = await workflow(params);
  expect(receipt).toEqual({
    outcome: "verified",
    mode: "restore",
    head: params.expectedHead,
    entries: history.length,
    digest: params.expectedDigest,
    backupId: params.backupId,
  });
  await abortAllDurableObjects();
  expect(await workflow({ ...params, mode: "verify" })).toEqual({ ...receipt, mode: "verify" });
  const restored = await isolated.readHistory();
  expect(restored).toEqual(history);
  expect(verifyHistory(restored, params.expectedHead!)).toEqual({ ok: true });
  expect(replayEffectiveHistory(restored.slice(0, -2))[0]!.subject).toBe("Revised");
  expect(
    replayEffectiveHistory(restored.slice(0, -1)).some((e) => e.eventKey === original.eventKey),
  ).toBe(false);
  const effective = replayEffectiveHistory(restored);
  expect(effective[0]!.subject).toBe("Restored");
  expect(projectActivityCalendar(effective, calendar)).toEqual(projection);
  expect(await isolated.appendActivityEvent(original)).toEqual({ ...first, outcome: "duplicate" });
  expect(await isolated.appendCorrection(supersede("Revised"))).toEqual({
    ...correction,
    outcome: "duplicate",
  });
  expect((await isolated.appendActivityEvent({ ...original, subject: "Changed" })).outcome).toBe(
    "conflict",
  );
  expect(
    (await isolated.appendCorrection({ ...supersede("Revised"), reason: "Changed" })).outcome,
  ).toBe("conflict");
  expect(await isolated.head()).toEqual(params.expectedHead);
  expect(await isolated.appendActivityEvent(event("next"))).toMatchObject({
    outcome: "appended",
    receipt: { sequence: history.length + 1 },
  });
  const continued = await isolated.readHistory();
  expect(continued.at(-1)!.previousDigest).toBe(params.expectedHead!.entryDigest);
  expect(verifyHistory(continued, (await isolated.head())!)).toEqual({ ok: true });
  expect(await live.head()).toEqual(params.expectedHead);
});

it("requires independent evidence and complete, ordered coverage even with a new manifest digest", async () => {
  await seed(PAGE_ENTRIES + 1);
  const { params, key, manifest } = await backup();
  await expect(workflow({ ...params, expectedDigest: "0".repeat(64) })).rejects.toThrow(
    "ledger_backup_digest_mismatch",
  );
  await expect(
    workflow({ ...params, expectedHead: { ...params.expectedHead!, entryDigest: "0".repeat(64) } }),
  ).rejects.toThrow("ledger_manifest_mismatch");
  const first = manifest.pages[0]!,
    last = manifest.pages[1]!;
  for (const change of [
    { version: 1 },
    { entries: manifest.entries - 1 },
    { pages: [first] },
    { pages: [first, first] },
    { pages: [last, first] },
    { pages: [first, { ...last, key: first.key }] },
    { pages: [{ ...first, last: first.last - 1 }, last] },
    { pages: [{ ...first, bytes: first.bytes + 1 }, last] },
  ]) {
    const altered = { ...manifest, ...change };
    await bucket.put(key, canonicalJson(altered));
    await expect(workflow({ ...params, expectedDigest: digest(altered) })).rejects.toThrow();
    expect(await target().head()).toBeNull();
  }
  await bucket.put(key, "!");
  await expect(workflow(params)).rejects.toThrow("ledger_backup_digest_mismatch");
  await bucket.put(key, canonicalJson(manifest) + " ");
  await expect(workflow(params)).rejects.toThrow("ledger_backup_digest_mismatch");
  await expect(backup()).rejects.toThrow("ledger_backup_size_mismatch");
  expect(await (await bucket.get(key))!.text()).toBe(canonicalJson(manifest) + " ");
});

it("checks the exact R2 bytes before parsing and never overwrites a conflicting page", async () => {
  await seed(PAGE_ENTRIES + 1);
  const { params, manifest } = await backup();
  const [first, last] = manifest.pages;
  const text = await (await bucket.get(first!.key))!.text();
  const other = await (await bucket.get(last!.key))!.text();
  await bucket.delete(first!.key);
  await expect(workflow(params)).rejects.toThrow("ledger_recovery_backup_missing");
  await bucket.put(first!.key, other);
  await expect(workflow(params)).rejects.toThrow("ledger_backup_size_mismatch");
  // Same length and JSON meaning, then invalid JSON. Both fail at the byte check.
  const reordered = text.replace(
    '"collector":"fixture","collectorVersion":"1"',
    '"collectorVersion":"1","collector":"fixture"',
  );
  expect(JSON.parse(reordered)).toEqual(JSON.parse(text));
  for (const altered of [reordered, "!" + text.slice(1)]) {
    await bucket.put(first!.key, altered);
    await expect(workflow(params)).rejects.toThrow("ledger_backup_digest_mismatch");
    await expect(backup()).rejects.toThrow("ledger_backup_digest_mismatch");
    expect(await (await bucket.get(first!.key))!.text()).toBe(altered);
  }
  await bucket.put(first!.key, text + " ");
  await expect(workflow(params)).rejects.toThrow("ledger_backup_size_mismatch");
  expect(await target().head()).toBeNull();
});

it("refuses an unrelated occupied target, disabled restore and verify on a missing target", async () => {
  await seed(1);
  const { params } = await backup();
  await expect(workflow(params, steps(), false)).rejects.toThrow("recovery_disabled");
  await expect(workflow({ ...params, mode: "verify" })).rejects.toThrow();
  expect(await target().head()).toBeNull();
  await isolated.appendActivityEvent(event("other"));
  const before = await isolated.readHistory();
  await expect(workflow(params)).rejects.toThrow("restore_target_not_empty");
  expect(await isolated.readHistory()).toEqual(before);
});

it("rolls back a failed page with its checkpoint and refuses a different import on resume", async () => {
  await seed(PAGE_ENTRIES + 2);
  const { params } = await backup();
  await runInDurableObject(target(), (_object, state) => {
    state.storage.sql
      .exec(`CREATE TRIGGER fail_page AFTER INSERT ON entries WHEN NEW.sequence=${PAGE_ENTRIES + 2}
      BEGIN SELECT RAISE(ABORT, 'interrupted'); END;`);
  });
  await expect(workflow(params)).rejects.toThrow("interrupted");
  await abortAllDurableObjects();
  await runInDurableObject(target(), (_object, state) => {
    expect(state.storage.sql.exec("SELECT count(*) AS n FROM entries").one().n).toBe(PAGE_ENTRIES);
    state.storage.sql.exec("DROP TRIGGER fail_page");
  });
  await live.appendActivityEvent(event("another"));
  await expect(workflow((await backup()).params)).rejects.toThrow("restore_target_not_empty");
  expect(await workflow(params)).toMatchObject({ head: params.expectedHead });
  expect(await isolated.readHistory()).toEqual(
    await live.readHistory({ throughSequence: params.expectedHead!.sequence }),
  );
});

it("uses an explicit null head for the empty Event Ledger", async () => {
  const { params, manifest } = await backup();
  expect(manifest.pages).toEqual([]);
  expect(await workflow(params)).toMatchObject({ head: null, entries: 0 });
  await seed(1);
  await expect(workflow({ version: 2, mode: "backup", expectedHead: null })).rejects.toThrow(
    "trusted_head_mismatch",
  );
  await expect(workflow({ ...params, expectedHead: undefined } as never)).rejects.toThrow();
});

it("validates the chain and comparison digests even when page and manifest hashes agree", async () => {
  await seed(2);
  const { params, manifest, key } = await backup();
  const page = manifest.pages[0]!;
  const entries = await (await bucket.get(page.key))!.json<LedgerEntry[]>();
  const first = entries[0]!,
    last = entries[1]!;
  for (const change of [
    { comparisonDigest: "0".repeat(64) },
    { payload: { ...first.payload, subject: "Altered" } },
    {
      previousDigest: "0".repeat(64),
      entryDigest: digest(entryBody({ ...first, previousDigest: "0".repeat(64) })),
    },
  ]) {
    const altered = [{ ...first, ...change }, last];
    const sealed = {
      ...manifest,
      pages: [{ ...page, bytes: ledgerArchiveBytes(altered), sha256: digest(altered) }],
    };
    await bucket.put(page.key, canonicalJson(altered));
    await bucket.put(key, canonicalJson(sealed));
    await expect(workflow({ ...params, expectedDigest: digest(sealed) })).rejects.toThrow();
    expect(await target().head()).toBeNull();
  }
});

it("checks storage before backup and on read-only verification, including before the head", async () => {
  await seed(2);
  const { params } = await backup();
  await workflow(params);
  for (const store of [source(), target()]) {
    await runInDurableObject(store, (_object, state) => {
      state.storage.sql.exec(
        "DROP TRIGGER entries_no_update; UPDATE entries SET comparison_digest='damaged' WHERE sequence=1;",
      );
    });
  }
  await abortAllDurableObjects();
  await expect(backup()).rejects.toThrow("comparison_digest_mismatch");
  await expect(workflow({ ...params, mode: "verify" })).rejects.toThrow(
    "comparison_digest_mismatch",
  );
  expect(await target().head()).toEqual(params.expectedHead);
});

describePagedRecoveryContract("miniflare", () => {
  const contractDrillId = crypto.randomUUID();
  const getSource = () => env.EVENT_LEDGER.getByName(contractDrillId);
  const getTarget = () => env.RECOVERY_LEDGER.getByName(contractDrillId);
  return {
    drillId: contractDrillId,
    source: client(getSource),
    target: client(getTarget),
    sourceStub: getSource(),
    recoveryNamespace: env.RECOVERY_LEDGER,
    bucket: env.ARCHIVE_BUCKET,
    reopenTarget: () => abortAllDurableObjects(),
  };
});
