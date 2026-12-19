import type { WorkflowStep } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { projectActivityCalendar } from "@zs-home/projections";
import { ledgerArchiveBytes, MAX_LEDGER_ARCHIVE_BYTES } from "../src/archive.js";
import { digest } from "../src/canonical.js";
import { replayEffectiveHistory, verifyHistory } from "../src/history.js";
import type { EventLedgerObject } from "../src/ledger-object.js";
import { manifestKey, PAGE_BYTES, PAGE_ENTRIES, type Manifest } from "../src/paged-archive.js";
import { backupLedger, recoverLedger } from "../src/paged-recovery.js";
import { ledgerRpcData } from "../src/rpc-data.js";
import type { AppendOutcome, Correction, LedgerEntry, TrustedHead } from "../src/types.js";
import { event } from "./fixture.js";

export interface ContractLedger {
  appendActivityEvent(input: unknown): Promise<AppendOutcome>;
  appendCorrection(input: unknown): Promise<AppendOutcome>;
  head(): Promise<TrustedHead | null>;
  readHistory(options?: {
    fromSequence?: number;
    throughSequence?: number;
  }): Promise<LedgerEntry[]>;
}

export interface PagedRecoveryHarness {
  drillId: string;
  source: ContractLedger;
  target: ContractLedger;
  sourceStub: DurableObjectStub<EventLedgerObject>;
  recoveryNamespace: DurableObjectNamespace<EventLedgerObject>;
  bucket: R2Bucket;
  reopenTarget?: () => Promise<void>;
}

type PutObservation = { key: string; returnedNull: boolean };

function localSteps(): WorkflowStep {
  return {
    async do(_name: string, run: () => Promise<unknown>) {
      return run();
    },
  } as unknown as WorkflowStep;
}

function spyR2Bucket(bucket: R2Bucket): { bucket: R2Bucket; puts: PutObservation[] } {
  const puts: PutObservation[] = [];
  const wrapped = {
    get(key: string) {
      return bucket.get(key);
    },
    async put(key: string, value: Uint8Array, options?: R2PutOptions) {
      const result =
        options?.onlyIf !== undefined
          ? await bucket.put(
              key,
              value,
              options as R2PutOptions & { onlyIf: R2Conditional | Headers },
            )
          : await bucket.put(key, value, options);
      puts.push({ key, returnedNull: result === null });
      return result;
    },
  } as unknown as R2Bucket;
  return { bucket: wrapped, puts };
}

function largeEvent(id: string, targetBytes: number) {
  const payload = { ...event(id), data: { text: "é" } };
  payload.data.text += "x".repeat(targetBytes - ledgerArchiveBytes(payload));
  return payload;
}

async function seedEvents(ledger: ContractLedger, count: number, prefix = "entry"): Promise<void> {
  for (let i = 0; i < count; i++) {
    const outcome = await ledger.appendActivityEvent(event(`${prefix}-${i}`));
    expect(outcome.outcome).toBe("appended");
  }
}

async function readBytes(bucket: R2Bucket, key: string): Promise<Uint8Array> {
  const object = await bucket.get(key);
  expect(object).not.toBeNull();
  return new Uint8Array(await object!.arrayBuffer());
}

function oneOctetMutations(raw: Uint8Array): Array<{
  label: string;
  bytes: Uint8Array;
  backupError: string;
}> {
  const flipped = new Uint8Array(raw);
  const middle = Math.floor(flipped.length / 2);
  flipped[middle] = (flipped[middle] ?? 0) ^ 1;

  const extended = new Uint8Array(raw.length + 1);
  extended.set(raw);
  extended[raw.length] = 0x20;

  const truncated = raw.slice(0, raw.length - 1);

  return [
    {
      label: "same-length 1-octet flip",
      bytes: flipped,
      backupError: "ledger_backup_digest_mismatch",
    },
    { label: "+1 octet", bytes: extended, backupError: "ledger_backup_size_mismatch" },
    { label: "-1 octet", bytes: truncated, backupError: "ledger_backup_size_mismatch" },
  ];
}

export function describePagedRecoveryContract(
  adapterName: string,
  createHarness: () => PagedRecoveryHarness,
): void {
  describe(`EventLedger paged recovery contract (${adapterName})`, () => {
    it("backs up and restores above 1,000 entries without source access during restore", async () => {
      const h = createHarness();
      await seedEvents(h.source, 1001, "many");
      const history = await h.source.readHistory();
      const head = ledgerRpcData(await h.source.head())!;
      expect(history).toHaveLength(1001);
      expect(ledgerArchiveBytes(history)).toBeLessThanOrEqual(MAX_LEDGER_ARCHIVE_BYTES);

      const saved = await backupLedger(head, h.sourceStub, h.bucket, localSteps());
      expect(saved).toMatchObject({ outcome: "backed_up", head, entries: 1001 });

      const manifestObj = await h.bucket.get(manifestKey(saved.backupId));
      expect(manifestObj).not.toBeNull();
      const manifest = await manifestObj!.json<Manifest>();
      expect(digest(manifest)).toBe(saved.digest);
      expect(manifest.pages).toHaveLength(Math.ceil(1001 / PAGE_ENTRIES));
      for (const page of manifest.pages) {
        expect(page.bytes).toBeLessThanOrEqual(PAGE_BYTES);
        expect(page.last - page.first + 1).toBeLessThanOrEqual(PAGE_ENTRIES);
      }

      const restoreInput = {
        drillId: h.drillId,
        backupId: saved.backupId,
        expectedHead: head,
        expectedDigest: saved.digest,
        mode: "restore" as const,
      };
      expect(
        await recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps()),
      ).toMatchObject({ outcome: "verified", mode: "restore", head, entries: 1001 });
      await h.reopenTarget?.();
      expect(
        await recoverLedger(
          { ...restoreInput, mode: "verify" },
          h.recoveryNamespace,
          h.bucket,
          localSteps(),
        ),
      ).toMatchObject({ outcome: "verified", mode: "verify", head, entries: 1001 });
      expect(await h.target.readHistory()).toEqual(history);
      expect(await h.target.head()).toEqual(head);
    });

    it("backs up and restores above 4 MiB with multi-byte UTF-8 payloads", async () => {
      const h = createHarness();
      for (let i = 0; i < 5; i++) {
        const size = i === 0 ? 1024 * 1024 : 850_000;
        expect((await h.source.appendActivityEvent(largeEvent(`bytes-${i}`, size))).outcome).toBe(
          "appended",
        );
      }
      const history = await h.source.readHistory();
      const head = ledgerRpcData(await h.source.head())!;
      expect(history).toHaveLength(5);
      expect(ledgerArchiveBytes(history)).toBeGreaterThan(MAX_LEDGER_ARCHIVE_BYTES);

      const saved = await backupLedger(head, h.sourceStub, h.bucket, localSteps());
      const manifest = await (await h.bucket.get(manifestKey(saved.backupId)))!.json<Manifest>();
      expect(manifest.pages.length).toBeGreaterThan(1);
      for (const page of manifest.pages) {
        expect(page.bytes).toBeLessThanOrEqual(PAGE_BYTES);
        expect(page.last - page.first + 1).toBeLessThanOrEqual(PAGE_ENTRIES);
      }

      const restoreInput = {
        drillId: h.drillId,
        backupId: saved.backupId,
        expectedHead: head,
        expectedDigest: saved.digest,
        mode: "restore" as const,
      };
      expect(
        await recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps()),
      ).toMatchObject({ outcome: "verified", mode: "restore", head, entries: 5 });
      await h.reopenTarget?.();
      expect(
        await recoverLedger(
          { ...restoreInput, mode: "verify" },
          h.recoveryNamespace,
          h.bucket,
          localSteps(),
        ),
      ).toMatchObject({ outcome: "verified", mode: "verify", head, entries: 5 });
      expect(await h.target.readHistory()).toEqual(history);
    });

    it("backs up and restores above both 1,000 entries and 4 MiB simultaneously", async () => {
      const h = createHarness();
      await seedEvents(h.source, 996, "both-small");
      for (let i = 0; i < 5; i++) {
        expect(
          (await h.source.appendActivityEvent(largeEvent(`both-big-${i}`, 850_000))).outcome,
        ).toBe("appended");
      }
      const history = await h.source.readHistory();
      const head = ledgerRpcData(await h.source.head())!;
      expect(history).toHaveLength(1001);
      expect(ledgerArchiveBytes(history)).toBeGreaterThan(MAX_LEDGER_ARCHIVE_BYTES);

      const saved = await backupLedger(head, h.sourceStub, h.bucket, localSteps());
      const manifest = await (await h.bucket.get(manifestKey(saved.backupId)))!.json<Manifest>();
      expect(manifest.pages.some((p) => p.last - p.first + 1 === PAGE_ENTRIES)).toBe(true);
      expect(manifest.pages.some((p) => p.last - p.first + 1 < PAGE_ENTRIES)).toBe(true);
      for (const page of manifest.pages) {
        expect(page.bytes).toBeLessThanOrEqual(PAGE_BYTES);
        expect(page.last - page.first + 1).toBeLessThanOrEqual(PAGE_ENTRIES);
      }

      const restoreInput = {
        drillId: h.drillId,
        backupId: saved.backupId,
        expectedHead: head,
        expectedDigest: saved.digest,
        mode: "restore" as const,
      };
      expect(
        await recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps()),
      ).toMatchObject({ outcome: "verified", mode: "restore", head, entries: 1001 });
      await h.reopenTarget?.();
      expect(
        await recoverLedger(
          { ...restoreInput, mode: "verify" },
          h.recoveryNamespace,
          h.bucket,
          localSteps(),
        ),
      ).toMatchObject({ outcome: "verified", mode: "verify", head, entries: 1001 });
      expect(await h.target.readHistory()).toEqual(history);
    });

    it("adopts existing identical pages and manifest when R2 put returns null on retry without overwriting", async () => {
      const h = createHarness();
      await seedEvents(h.source, PAGE_ENTRIES + 5, "adopt");
      const head = ledgerRpcData(await h.source.head())!;
      const prefix = await h.source.readHistory({ throughSequence: head.sequence });

      const firstSpy = spyR2Bucket(h.bucket);
      const first = await backupLedger(head, h.sourceStub, firstSpy.bucket, localSteps());
      expect(firstSpy.puts).toHaveLength(3);
      expect(firstSpy.puts.every((obs) => !obs.returnedNull)).toBe(true);

      const mKey = manifestKey(first.backupId);
      const manifest = await (await h.bucket.get(mKey))!.json<Manifest>();
      const keys = [...manifest.pages.map((p) => p.key), mKey];
      const versionsBefore = await Promise.all(
        keys.map(async (key) => (await h.bucket.head(key))!.version),
      );

      // Appending later entries leaves the pinned checkpoint deterministic.
      expect((await h.source.appendActivityEvent(event("after-checkpoint"))).outcome).toBe(
        "appended",
      );

      const retrySpy = spyR2Bucket(h.bucket);
      const retried = await backupLedger(head, h.sourceStub, retrySpy.bucket, localSteps());
      expect(retried).toEqual(first);
      expect(retrySpy.puts.map((obs) => obs.key)).toEqual(keys);
      expect(retrySpy.puts.every((obs) => obs.returnedNull)).toBe(true);

      const versionsAfter = await Promise.all(
        keys.map(async (key) => (await h.bucket.head(key))!.version),
      );
      expect(versionsAfter).toEqual(versionsBefore);

      const restoreInput = {
        drillId: h.drillId,
        backupId: retried.backupId,
        expectedHead: head,
        expectedDigest: retried.digest,
        mode: "restore" as const,
      };
      expect(
        await recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps()),
      ).toMatchObject({ outcome: "verified", head, entries: PAGE_ENTRIES + 5 });
      expect(await h.target.readHistory()).toEqual(prefix);
    });

    it("rejects any mismatch, even one octet, on page or manifest when R2 put returns null on retry", async () => {
      const h = createHarness();
      await seedEvents(h.source, PAGE_ENTRIES + 1, "octet");
      const head = ledgerRpcData(await h.source.head())!;
      const saved = await backupLedger(head, h.sourceStub, h.bucket, localSteps());
      const mKey = manifestKey(saved.backupId);
      const manifest = await (await h.bucket.get(mKey))!.json<Manifest>();
      const pageKey = manifest.pages[0]!.key;
      const originalPage = await readBytes(h.bucket, pageKey);
      const originalManifest = await readBytes(h.bucket, mKey);

      const restoreInput = {
        drillId: h.drillId,
        backupId: saved.backupId,
        expectedHead: head,
        expectedDigest: saved.digest,
        mode: "restore" as const,
      };

      for (const mutation of oneOctetMutations(originalPage)) {
        await h.bucket.put(pageKey, mutation.bytes);
        const spy = spyR2Bucket(h.bucket);
        await expect(backupLedger(head, h.sourceStub, spy.bucket, localSteps())).rejects.toThrow(
          mutation.backupError,
        );
        expect(spy.puts).toEqual([{ key: pageKey, returnedNull: true }]);
        expect(await readBytes(h.bucket, pageKey)).toEqual(mutation.bytes);

        await expect(
          recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps()),
        ).rejects.toThrow(mutation.backupError);
        expect(await h.target.head()).toBeNull();
      }
      await h.bucket.put(pageKey, originalPage);

      for (const mutation of oneOctetMutations(originalManifest)) {
        await h.bucket.put(mKey, mutation.bytes);
        const spy = spyR2Bucket(h.bucket);
        await expect(backupLedger(head, h.sourceStub, spy.bucket, localSteps())).rejects.toThrow(
          mutation.backupError,
        );
        expect(spy.puts.at(-1)).toEqual({ key: mKey, returnedNull: true });
        expect(spy.puts.every((obs) => obs.returnedNull)).toBe(true);
        expect(await readBytes(h.bucket, mKey)).toEqual(mutation.bytes);

        await expect(
          recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps()),
        ).rejects.toThrow("ledger_backup_digest_mismatch");
        expect(await h.target.head()).toBeNull();
      }
    });

    it("preserves Corrections, Duplicate and Conflict outcomes, and chain continuation after isolated restore", async () => {
      const h = createHarness();
      const baseEvent = event("corr-base");
      const first = await h.source.appendActivityEvent(baseEvent);
      expect(first.outcome).toBe("appended");
      await seedEvents(h.source, PAGE_ENTRIES - 1, "corr-pad");

      const makeCorrection = (
        correctionId: string,
        action: "retract" | "supersede",
        subject?: string,
      ): Correction => {
        const common = {
          contract: "home.correction/v1" as const,
          correctionId,
          targetEventKey: baseEvent.eventKey,
          reason: "Reviewed synthetic evidence",
          provenance: baseEvent.provenance,
        };
        return action === "retract"
          ? { ...common, action }
          : { ...common, action, replacement: { ...baseEvent, subject: subject ?? correctionId } };
      };

      const revised = makeCorrection("corr-1", "supersede", "Revised");
      const revisedReceipt = await h.source.appendCorrection(revised);
      expect(revisedReceipt.outcome).toBe("appended");
      expect((await h.source.appendCorrection(makeCorrection("corr-2", "retract"))).outcome).toBe(
        "appended",
      );
      expect(
        (await h.source.appendCorrection(makeCorrection("corr-3", "supersede", "Restored")))
          .outcome,
      ).toBe("appended");

      const history = await h.source.readHistory();
      const head = ledgerRpcData(await h.source.head())!;
      const calendar = { timeZone: "UTC", bucket: "day" as const };
      const projection = projectActivityCalendar(replayEffectiveHistory(history), calendar);

      const saved = await backupLedger(head, h.sourceStub, h.bucket, localSteps());
      const restoreInput = {
        drillId: h.drillId,
        backupId: saved.backupId,
        expectedHead: head,
        expectedDigest: saved.digest,
        mode: "restore" as const,
      };
      await recoverLedger(restoreInput, h.recoveryNamespace, h.bucket, localSteps());
      await h.reopenTarget?.();
      await recoverLedger(
        { ...restoreInput, mode: "verify" },
        h.recoveryNamespace,
        h.bucket,
        localSteps(),
      );

      const restored = await h.target.readHistory();
      expect(restored).toEqual(history);
      expect(verifyHistory(restored, head)).toEqual({ ok: true });
      const effective = replayEffectiveHistory(restored, head);
      expect(effective[0]!.subject).toBe("Restored");
      expect(projectActivityCalendar(effective, calendar)).toEqual(projection);

      expect(await h.target.appendActivityEvent(baseEvent)).toEqual({
        ...first,
        outcome: "duplicate",
      });
      expect(await h.target.appendCorrection(revised)).toEqual({
        ...revisedReceipt,
        outcome: "duplicate",
      });
      expect(
        (await h.target.appendActivityEvent({ ...baseEvent, subject: "Conflict" })).outcome,
      ).toBe("conflict");
      expect((await h.target.appendCorrection({ ...revised, reason: "Conflict" })).outcome).toBe(
        "conflict",
      );
      expect(await h.target.head()).toEqual(head);

      expect(await h.target.appendActivityEvent(event("after-restore"))).toMatchObject({
        outcome: "appended",
        receipt: { sequence: history.length + 1 },
      });
      const continued = await h.target.readHistory();
      expect(continued.at(-1)!.previousDigest).toBe(head.entryDigest);
      expect(verifyHistory(continued, (await h.target.head())!)).toEqual({ ok: true });
    });
  });
}
