import { expect, it, vi } from "vitest";
import { comparisonDigest, digest } from "../src/canonical.js";
import { openEventLedger, type LedgerRpc } from "../src/client.js";
import { assertHistory, verifyHistory } from "../src/history.js";
import type { EventLedgerObject } from "../src/ledger-object.js";
import {
  EventLedgerIntegrityError,
  EventLedgerStorageError,
  type LedgerEntry,
} from "../src/types.js";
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
