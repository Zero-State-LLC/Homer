import { describe, expect, it } from "vitest";
import { replayEffectiveHistory, verifyHistory } from "../src/history.js";
import type { Correction, EventLedger } from "../src/types.js";
import { event } from "./fixture.js";

function correction(
  targetEventKey: string,
  action: "retract" | "supersede",
  correctionId: string,
): Correction {
  const base = {
    contract: "home.correction/v1" as const,
    correctionId,
    targetEventKey,
    reason: "Reviewed synthetic evidence",
    provenance: event().provenance,
  };
  return action === "retract"
    ? { ...base, action }
    : { ...base, action, replacement: { ...event(), subject: correctionId } };
}

export function describeEventLedgerClientContract(
  adapterName: string,
  createLedger: () => EventLedger,
): void {
  describe(`EventLedger client contract (${adapterName})`, () => {
    it("returns a null head and empty history for an empty Event Ledger", async () => {
      const ledger = createLedger();
      await expect(ledger.head()).resolves.toBeNull();
      await expect(ledger.readHistory()).resolves.toEqual([]);
      await expect(ledger.readHistory({ throughSequence: 0 })).resolves.toEqual([]);
    });

    it("appends Activity Events, preserves immutable Provenance, and classifies Duplicate and Conflict", async () => {
      const ledger = createLedger();
      const input = event();
      const first = await ledger.appendActivityEvent(input);
      expect(first.outcome).toBe("appended");
      input.subject = "mutated";

      const retry = event();
      retry.provenance = {
        ...retry.provenance,
        collectedAt: "2026-11-19T00:00:00Z",
        collector: "other",
        collectorVersion: "2",
      };
      await expect(ledger.appendActivityEvent(retry)).resolves.toEqual({
        ...first,
        outcome: "duplicate",
      });
      await expect(
        ledger.appendActivityEvent({ ...event(), subject: "different" }),
      ).resolves.toMatchObject({ outcome: "conflict", identifier: event().eventKey });

      const history = await ledger.readHistory();
      expect(history).toHaveLength(1);
      expect(history[0]!.payload).toEqual(event());
    });

    it("reads bounded prefixes and proves full-chain head agreement", async () => {
      const ledger = createLedger();
      for (const suffix of ["one", "two", "three", "four", "five"]) {
        const outcome = await ledger.appendActivityEvent(event(suffix));
        expect(outcome.outcome).toBe("appended");
      }

      const head = await ledger.head();
      expect(head).not.toBeNull();
      expect(head!.sequence).toBe(5);
      expect(head!.entryDigest).toMatch(/^[a-f0-9]{64}$/);

      const prefix = await ledger.readHistory({ throughSequence: 2 });
      expect(prefix.map((item) => item.sequence)).toEqual([1, 2]);
      expect(verifyHistory(prefix)).toEqual({ ok: true });

      const full = await ledger.readHistory();
      expect(full.map((item) => item.sequence)).toEqual([1, 2, 3, 4, 5]);
      expect(full.at(-1)!.entryDigest).toBe(head!.entryDigest);
      expect(verifyHistory(full, head!)).toEqual({ ok: true });

      const clamped = await ledger.readHistory({ throughSequence: 99 });
      expect(clamped).toEqual(full);
    });

    it("appends Corrections and replays effective history in append order", async () => {
      const ledger = createLedger();
      const baseEvent = event();
      expect((await ledger.appendActivityEvent(baseEvent)).outcome).toBe("appended");
      expect(
        (await ledger.appendCorrection(correction(baseEvent.eventKey, "supersede", "c1"))).outcome,
      ).toBe("appended");
      expect(
        (await ledger.appendCorrection(correction(baseEvent.eventKey, "retract", "c2"))).outcome,
      ).toBe("appended");
      expect(
        (await ledger.appendCorrection(correction(baseEvent.eventKey, "supersede", "c3"))).outcome,
      ).toBe("appended");

      const head = (await ledger.head())!;
      expect(head.sequence).toBe(4);
      const history = await ledger.readHistory();
      expect(verifyHistory(history, head)).toEqual({ ok: true });
      expect(replayEffectiveHistory(history.slice(0, 2))[0]!.subject).toBe("c1");
      expect(replayEffectiveHistory(history.slice(0, 3))).toEqual([]);
      expect(replayEffectiveHistory(history, head)[0]!.subject).toBe("c3");
    });

    it("refuses invalid Activity Events without advancing the head", async () => {
      const ledger = createLedger();
      expect(
        (await ledger.appendActivityEvent({ ...event(), provenance: undefined })).outcome,
      ).toBe("refused");
      await expect(ledger.head()).resolves.toBeNull();
    });

    it("refuses invalid throughSequence bounds with RangeError", async () => {
      const ledger = createLedger();
      for (const throughSequence of [-1, 1.5, NaN, Infinity])
        await expect(ledger.readHistory({ throughSequence })).rejects.toBeInstanceOf(RangeError);
    });
  });
}
