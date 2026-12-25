import { expect, it, vi } from "vitest";
import type { ActivityEvent } from "@zs-home/shared-contracts";
import { canonicalJson, comparisonDigest, digest, snapshot } from "../src/canonical.js";
import { openEventLedger, type LedgerRpc } from "../src/client.js";
import { assertHistory, verifyHistory } from "../src/history.js";
import type { EventLedgerObject } from "../src/ledger-object.js";
import {
  EventLedgerIntegrityError,
  EventLedgerStorageError,
  type AppendOutcome,
  type Correction,
  type EventLedger,
  type LedgerEntry,
} from "../src/types.js";
import { correctionTargetErrors, validateCorrection, validateEvent } from "../src/validation.js";
import { describeEventLedgerClientContract } from "./client-contract.js";
import { event } from "./fixture.js";

function client(rpc: Partial<LedgerRpc>) {
  const namespace = { get: () => rpc, idFromName: () => "synthetic" };
  return openEventLedger(namespace as unknown as DurableObjectNamespace<EventLedgerObject>);
}

it("refuses invalid bounds before calling storage", async () => {
  const head = vi.fn().mockRejectedValue(new Error("offline"));
  for (const throughSequence of [-1, 1.5, NaN, Infinity])
    await expect(client({ head }).readHistory({ throughSequence })).rejects.toBeInstanceOf(
      RangeError,
    );
  expect(head).not.toHaveBeenCalled();
});
it("reports a missing history page as an integrity failure", async () => {
  const rpc = {
    head: () => Promise.resolve({ sequence: 1, entryDigest: "a".repeat(64) }),
    readHistory: () => Promise.resolve([]),
  };
  await expect(client(rpc).readHistory()).rejects.toBeInstanceOf(EventLedgerIntegrityError);
});
it("wraps transport failures and preserves their cause", async () => {
  const cause = new Error("RPC unavailable");
  await expect(
    client({
      head: () => Promise.reject(cause),
    }).readHistory(),
  ).rejects.toMatchObject({ name: "EventLedgerStorageError", cause });
  await expect(
    client({
      head: () => Promise.reject(cause),
    }).head(),
  ).rejects.toBeInstanceOf(EventLedgerStorageError);
});

function entry(sequence: number, previousDigest: string | null): LedgerEntry {
  const payload = event(String(sequence));
  const body = {
    formatVersion: 1,
    sequence,
    entryType: "activity_event",
    previousDigest,
    payload,
  } as const;
  return { ...body, entryDigest: digest(body), comparisonDigest: comparisonDigest(payload) };
}

function mockLedger(head: unknown, ...pages: unknown[]) {
  const readHead = vi.fn().mockResolvedValue(head);
  const readHistory = vi.fn();
  for (const page of pages) readHistory.mockResolvedValueOnce(page);
  const ledger = client({ head: readHead, readHistory });
  return { ledger, readHead, readHistory };
}

const first = entry(1, null);
const second = entry(2, first.entryDigest);
const head = { sequence: second.sequence, entryDigest: second.entryDigest };
const headFailure = {
  name: "EventLedgerIntegrityError",
  failure: { sequence: null, reason: "trusted_head_mismatch" },
};

it.each([
  { name: "numeric string sequence", value: { ...head, sequence: "2" } },
  { name: "NaN sequence", value: { ...head, sequence: NaN } },
  { name: "negative sequence", value: { ...head, sequence: -1 } },
  { name: "zero sequence", value: { ...head, sequence: 0 } },
  { name: "fractional sequence", value: { ...head, sequence: 1.5 } },
  { name: "unsafe sequence", value: { ...head, sequence: Number.MAX_SAFE_INTEGER + 1 } },
  { name: "undefined head", value: undefined },
  { name: "empty head object", value: {} },
  { name: "non-object head", value: 2 },
  { name: "missing digest", value: { sequence: 2 } },
  { name: "non-string digest", value: { ...head, entryDigest: 123 } },
  { name: "short digest", value: { ...head, entryDigest: "a".repeat(63) } },
  { name: "non-hex digest", value: { ...head, entryDigest: "g".repeat(64) } },
])("rejects a head with $name before reading history", async ({ value }) => {
  const { ledger, readHistory } = mockLedger(value, [first, second]);
  await expect(ledger.readHistory()).rejects.toMatchObject(headFailure);
  expect(readHistory).not.toHaveBeenCalled();
});

it("rejects a malformed head on a direct head read or a zero-length history request", async () => {
  const { ledger, readHistory } = mockLedger({});
  await expect(ledger.head()).rejects.toMatchObject(headFailure);
  await expect(ledger.readHistory({ throughSequence: 0 })).rejects.toMatchObject(headFailure);
  expect(readHistory).not.toHaveBeenCalled();
});

it.each(["1", null, Number.MAX_SAFE_INTEGER + 1])(
  "rejects a runtime read bound of %s before calling the RPC",
  async (value) => {
    const { ledger, readHead } = mockLedger(head);
    await expect(ledger.readHistory({ throughSequence: value as number })).rejects.toThrow(
      RangeError,
    );
    expect(readHead).not.toHaveBeenCalled();
  },
);

it("accepts a null head as an empty Event Ledger", async () => {
  const { ledger, readHistory } = mockLedger(null);
  await expect(ledger.head()).resolves.toBeNull();
  await expect(ledger.readHistory()).resolves.toEqual([]);
  expect(readHistory).not.toHaveBeenCalled();
});

it("binds a full paged read to the head digest and accepts a shorter prefix", async () => {
  const wrongDigest = { ...head, entryDigest: first.entryDigest };
  const { ledger, readHistory } = mockLedger(wrongDigest, [first], [first], [second]);
  await expect(ledger.readHistory({ throughSequence: 1 })).resolves.toEqual([first]);
  await expect(ledger.readHistory({ throughSequence: 3 })).rejects.toMatchObject(headFailure);
  expect(readHistory).toHaveBeenNthCalledWith(3, { fromSequence: 2, throughSequence: 2 });
});

const sparsePage = [first];
sparsePage.length = 2;

it.each([
  { name: "null page", page: null, sequence: 1 },
  { name: "array-like page", page: { 0: first, 1: second, length: 2 }, sequence: 1 },
  { name: "null tail", page: [first, null], sequence: 2 },
  { name: "undefined tail", page: [first, undefined], sequence: 2 },
  { name: "sparse tail", page: sparsePage, sequence: 2 },
  { name: "primitive tail", page: [first, "invalid"], sequence: 2 },
  { name: "array entry", page: [[first], second], sequence: 1 },
])("reports an invalid payload for $name", async ({ page, sequence }) => {
  const { ledger, readHistory } = mockLedger(head, page);
  await expect(ledger.readHistory()).rejects.toMatchObject({
    name: "EventLedgerIntegrityError",
    failure: { sequence, reason: "invalid_payload" },
  });
  expect(readHistory).toHaveBeenCalledTimes(1);
});

it.each([
  { name: "duplicate sequence", page: [first, first], throughSequence: 2, sequence: 2 },
  {
    name: "skipped sequence",
    page: [first, { ...second, sequence: 3 }],
    throughSequence: 2,
    sequence: 2,
  },
  { name: "sequence past the bound", page: [first, second], throughSequence: 1, sequence: 2 },
  {
    name: "string sequence",
    page: [first, { ...second, sequence: "2" }],
    throughSequence: 2,
    sequence: 2,
  },
])("reports a sequence gap for $name", async ({ page, throughSequence, sequence }) => {
  const { ledger } = mockLedger(head, page);
  await expect(ledger.readHistory({ throughSequence })).rejects.toMatchObject({
    name: "EventLedgerIntegrityError",
    failure: { sequence, reason: "sequence_gap" },
  });
});

it.each([
  { name: "null", value: null },
  { name: "undefined", value: undefined },
  { name: "a number", value: 2 },
  { name: "an array", value: [second] },
  { name: "an object with a custom prototype", value: Object.assign(new Date(0), second) },
])("reports an invalid payload when a history entry is $name", ({ value }) => {
  const history = [first, value] as LedgerEntry[];
  const failure = { sequence: 2, reason: "invalid_payload" };
  expect(verifyHistory(history, head)).toEqual({ ok: false, failure });
  expect(() => assertHistory(history, head)).toThrow(EventLedgerIntegrityError);
});

it("normalizes uppercase and mixed-case head entry digests to lowercase", async () => {
  const upperHead = { sequence: second.sequence, entryDigest: second.entryDigest.toUpperCase() };
  const mixedHead = {
    sequence: second.sequence,
    entryDigest: second.entryDigest.slice(0, 32).toUpperCase() + second.entryDigest.slice(32),
  };
  const upper = mockLedger(upperHead, [first], [second]);
  await expect(upper.ledger.head()).resolves.toEqual(head);
  await expect(upper.ledger.readHistory()).resolves.toEqual([first, second]);

  const mixed = mockLedger(mixedHead, [first, second]);
  await expect(mixed.ledger.head()).resolves.toEqual(head);
  await expect(mixed.ledger.readHistory()).resolves.toEqual([first, second]);
});

it("guards throwing and accessor sequence properties in page entries, slots, head, and verifyHistory", async () => {
  const throwingEntry = Object.defineProperty({ ...second }, "sequence", {
    enumerable: true,
    configurable: true,
    get() {
      throw new Error("boom");
    },
  });
  await expect(mockLedger(head, [first, throwingEntry]).ledger.readHistory()).rejects.toMatchObject(
    {
      name: "EventLedgerIntegrityError",
      failure: { sequence: 2, reason: "invalid_payload" },
    },
  );
  expect(verifyHistory([first, throwingEntry], head)).toEqual({
    ok: false,
    failure: { sequence: 2, reason: "invalid_payload" },
  });

  const getterSpy = vi.fn(() => 2);
  const accessorEntry = Object.defineProperty({ ...second }, "sequence", {
    enumerable: true,
    configurable: true,
    get: getterSpy,
  });
  await expect(mockLedger(head, [first, accessorEntry]).ledger.readHistory()).rejects.toMatchObject(
    {
      name: "EventLedgerIntegrityError",
      failure: { sequence: 2, reason: "invalid_payload" },
    },
  );
  expect(getterSpy).not.toHaveBeenCalled();
  expect(verifyHistory([first, accessorEntry], head)).toEqual({
    ok: false,
    failure: { sequence: 2, reason: "invalid_payload" },
  });

  const throwingSlotPage: unknown[] = [first];
  Object.defineProperty(throwingSlotPage, 1, {
    enumerable: true,
    configurable: true,
    get() {
      throw new Error("slot boom");
    },
  });
  await expect(mockLedger(head, throwingSlotPage).ledger.readHistory()).rejects.toMatchObject({
    name: "EventLedgerIntegrityError",
    failure: { sequence: 2, reason: "invalid_payload" },
  });
  expect(verifyHistory(throwingSlotPage as LedgerEntry[], head)).toEqual({
    ok: false,
    failure: { sequence: 2, reason: "invalid_payload" },
  });

  const negativeLengthProxy = new Proxy([], {
    get(target, prop, receiver) {
      if (prop === "length") return -1;
      return Reflect.get(target, prop, receiver) as unknown;
    },
  });
  await expect(mockLedger(head, negativeLengthProxy).ledger.readHistory()).rejects.toMatchObject({
    name: "EventLedgerIntegrityError",
    failure: { sequence: 1, reason: "invalid_payload" },
  });

  const throwingHead = Object.defineProperty({ ...head }, "sequence", {
    enumerable: true,
    configurable: true,
    get() {
      throw new Error("head boom");
    },
  });
  await expect(mockLedger(throwingHead).ledger.head()).rejects.toMatchObject(headFailure);
  await expect(mockLedger(throwingHead).ledger.readHistory()).rejects.toMatchObject(headFailure);

  const throwingDigestHead = Object.defineProperty({ ...head }, "entryDigest", {
    enumerable: true,
    configurable: true,
    get() {
      throw new Error("digest boom");
    },
  });
  await expect(mockLedger(throwingDigestHead).ledger.head()).rejects.toMatchObject(headFailure);
  await expect(mockLedger(Object.assign(new Date(0), head)).ledger.head()).rejects.toMatchObject(
    headFailure,
  );
  await expect(
    mockLedger(head, [first, Object.assign(new Date(0), second)]).ledger.readHistory(),
  ).rejects.toMatchObject({
    name: "EventLedgerIntegrityError",
    failure: { sequence: 2, reason: "invalid_payload" },
  });
});

it("bounds oversized pages past throughSequence without iterating huge sparse arrays", async () => {
  const oversized: unknown[] = [first];
  oversized.length = 10_000_000;
  const { ledger, readHistory } = mockLedger(head, oversized);
  await expect(ledger.readHistory({ throughSequence: 1 })).rejects.toMatchObject({
    name: "EventLedgerIntegrityError",
    failure: { sequence: 2, reason: "sequence_gap" },
  });
  expect(readHistory).toHaveBeenCalledTimes(1);
});

it("bounds total page iterations when the RPC exceeds the history page cap", async () => {
  const readHead = vi.fn().mockResolvedValue({ sequence: 1001, entryDigest: "a".repeat(64) });
  const readHistory = vi.fn((options?: { fromSequence?: number; throughSequence?: number }) =>
    Promise.resolve([{ ...first, sequence: options?.fromSequence ?? 1 }]),
  );
  const ledger = client({ head: readHead, readHistory });
  await expect(ledger.readHistory()).rejects.toMatchObject({
    name: "EventLedgerStorageError",
    cause: {
      name: "RangeError",
      code: "history_page_limit_exceeded",
    },
  });
  expect(readHistory).toHaveBeenCalledTimes(1000);
});

it("proves full-chain head agreement across multi-page Activity Event and Correction reads", async () => {
  const baseEvent = event("1");
  const correctionPayload: Correction = {
    contract: "home.correction/v1",
    correctionId: "corr-full-chain",
    targetEventKey: baseEvent.eventKey,
    action: "supersede",
    reason: "Reviewed synthetic evidence",
    provenance: baseEvent.provenance,
    replacement: { ...baseEvent, subject: "Corrected subject" },
  };
  const thirdBody = {
    formatVersion: 1,
    sequence: 3,
    entryType: "correction",
    previousDigest: second.entryDigest,
    payload: correctionPayload,
  } as const;
  const third: LedgerEntry = {
    ...thirdBody,
    entryDigest: digest(thirdBody),
    comparisonDigest: comparisonDigest(correctionPayload),
  };
  const fullHead = { sequence: 3, entryDigest: third.entryDigest };

  const { ledger, readHistory } = mockLedger(
    fullHead,
    [first],
    [second, third],
    [first, second],
    [third],
    [first, second, third],
  );
  await expect(ledger.readHistory()).resolves.toEqual([first, second, third]);
  expect(readHistory).toHaveBeenNthCalledWith(1, { fromSequence: 1, throughSequence: 3 });
  expect(readHistory).toHaveBeenNthCalledWith(2, { fromSequence: 2, throughSequence: 3 });

  await expect(ledger.readHistory({ throughSequence: 3 })).resolves.toEqual([first, second, third]);
  expect(readHistory).toHaveBeenNthCalledWith(3, { fromSequence: 1, throughSequence: 3 });
  expect(readHistory).toHaveBeenNthCalledWith(4, { fromSequence: 3, throughSequence: 3 });

  await expect(ledger.readHistory({ throughSequence: 5 })).resolves.toEqual([first, second, third]);
  expect(readHistory).toHaveBeenNthCalledWith(5, { fromSequence: 1, throughSequence: 3 });

  const uppercaseHead = { sequence: 3, entryDigest: third.entryDigest.toUpperCase() };
  await expect(
    mockLedger(uppercaseHead, [first], [second, third]).ledger.readHistory(),
  ).resolves.toEqual([first, second, third]);

  const mismatchedHead = { sequence: 3, entryDigest: second.entryDigest.toUpperCase() };
  await expect(
    mockLedger(mismatchedHead, [first], [second, third]).ledger.readHistory(),
  ).rejects.toMatchObject(headFailure);

  const coercedHead = { sequence: "3", entryDigest: second.entryDigest };
  await expect(
    mockLedger(coercedHead, [first], [second, third]).ledger.readHistory(),
  ).rejects.toMatchObject(headFailure);
});

function createInMemoryEventLedger(pageSize = 2): EventLedger {
  const stored: LedgerEntry[] = [];
  const byEventKey = new Map<string, LedgerEntry>();
  const byCorrectionId = new Map<string, LedgerEntry>();

  const append = (input: unknown, entryType: "activity_event" | "correction"): AppendOutcome => {
    const validated =
      entryType === "activity_event" ? validateEvent(input) : validateCorrection(input);
    if (!validated.ok) return { outcome: "refused", errors: validated.errors };
    const payload = validated.value;
    if (new TextEncoder().encode(canonicalJson(payload)).length > 1024 * 1024)
      return { outcome: "refused", errors: ["Payload exceeds the 1 MiB ledger limit"] };
    const comparison = comparisonDigest(payload);
    const identifier =
      payload.contract === "home.correction/v1" ? payload.correctionId : payload.eventKey;
    const existing =
      entryType === "activity_event" ? byEventKey.get(identifier) : byCorrectionId.get(identifier);
    if (existing) {
      return existing.comparisonDigest === comparison
        ? {
            outcome: "duplicate",
            receipt: { sequence: existing.sequence, entryDigest: existing.entryDigest },
          }
        : { outcome: "conflict", identifier };
    }
    if (payload.contract === "home.correction/v1") {
      const original = byEventKey.get(payload.targetEventKey);
      const errors = correctionTargetErrors(
        payload,
        original?.entryType === "activity_event" ? original.payload : undefined,
      );
      if (errors.length) return { outcome: "refused", errors };
    }
    const previous = stored.at(-1);
    const base = {
      formatVersion: 1 as const,
      sequence: (previous?.sequence ?? 0) + 1,
      previousDigest: previous?.entryDigest ?? null,
    };
    const body =
      entryType === "activity_event"
        ? { ...base, entryType, payload: payload as ActivityEvent }
        : { ...base, entryType, payload: payload as Correction };
    const entryDigest = digest(body);
    const fullEntry: LedgerEntry = { ...body, entryDigest, comparisonDigest: comparison };
    stored.push(fullEntry);
    if (fullEntry.entryType === "activity_event") byEventKey.set(identifier, fullEntry);
    else byCorrectionId.set(identifier, fullEntry);
    return { outcome: "appended", receipt: { sequence: base.sequence, entryDigest } };
  };

  const rpc: LedgerRpc = {
    appendActivityEvent: (input) => Promise.resolve(append(input, "activity_event")),
    appendCorrection: (input) => Promise.resolve(append(input, "correction")),
    head: () => {
      const last = stored.at(-1);
      return Promise.resolve(
        last ? { sequence: last.sequence, entryDigest: last.entryDigest } : null,
      );
    },
    readHistory: (options) => {
      const from = options?.fromSequence ?? 1;
      const through = options?.throughSequence ?? Number.MAX_SAFE_INTEGER;
      if (!Number.isSafeInteger(from) || from < 1 || !Number.isSafeInteger(through) || through < 0)
        return Promise.reject(new RangeError("Invalid sequence bounds"));
      const slice = stored
        .filter((item) => item.sequence >= from && item.sequence <= through)
        .slice(0, pageSize)
        .map((item) => snapshot(item) as LedgerEntry);
      return Promise.resolve(slice);
    },
  };
  return client(rpc);
}

describeEventLedgerClientContract("in-memory", () => createInMemoryEventLedger(2));
