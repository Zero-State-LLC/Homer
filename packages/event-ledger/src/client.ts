import { isRecord } from "@zs-home/shared-contracts/workers";
import type { EventLedgerObject } from "./ledger-object.js";
import { EventLedgerStorageError, EventLedgerIntegrityError } from "./types.js";
import type { AppendOutcome, EventLedger, LedgerEntry, TrustedHead } from "./types.js";
import { assertHistory } from "./history.js";

export const MAX_HISTORY_PAGES = 1000;

export interface LedgerRpc extends EventLedger {
  readHistory(options?: {
    fromSequence?: number;
    throughSequence?: number;
  }): Promise<LedgerEntry[]>;
}

function readOwnDataProperty(record: Record<string, unknown>, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor) return undefined;
  if (!("value" in descriptor) || !descriptor.enumerable)
    throw new Error(`Non-data property: ${key}`);
  const value: unknown = descriptor.value;
  return value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function openEventLedger(namespace: DurableObjectNamespace<EventLedgerObject>): EventLedger {
  // The RPC mapped type cannot represent ActivityEvent.data (unknown JSON).
  // Use the explicit wire contract; readHistory validates every returned entry.
  const getStub = () => namespace.get(namespace.idFromName("event-ledger")) as unknown as LedgerRpc;
  const call = async <T>(operation: () => Promise<T>): Promise<T> => {
    try {
      return await operation();
    } catch (error) {
      throw new EventLedgerStorageError(error);
    }
  };
  const readHead = async (operation: () => Promise<TrustedHead | null>) => {
    const head: unknown = await call(operation);
    if (head === null) return null;
    try {
      if (isPlainRecord(head)) {
        const sequence = readOwnDataProperty(head, "sequence");
        const entryDigest = readOwnDataProperty(head, "entryDigest");
        if (
          typeof sequence === "number" &&
          Number.isSafeInteger(sequence) &&
          sequence >= 1 &&
          typeof entryDigest === "string" &&
          /^[a-f0-9]{64}$/i.test(entryDigest)
        )
          return { sequence, entryDigest: entryDigest.toLowerCase() };
      }
    } catch {
      // Fall through to structured integrity failure.
    }
    throw new EventLedgerIntegrityError({ sequence: null, reason: "trusted_head_mismatch" });
  };
  return {
    appendActivityEvent: (input) => call<AppendOutcome>(() => getStub().appendActivityEvent(input)),
    appendCorrection: (input) => call<AppendOutcome>(() => getStub().appendCorrection(input)),
    head: () => readHead(() => getStub().head()),
    readHistory: async (options) => {
      const requested = options?.throughSequence;
      if (requested !== undefined && (!Number.isSafeInteger(requested) || requested < 0))
        throw new RangeError("Invalid throughSequence");
      const stub = getStub();
      const head = await readHead(() => stub.head());
      const through = Math.min(requested ?? Number.MAX_SAFE_INTEGER, head?.sequence ?? 0);
      const entries: LedgerEntry[] = [];
      let pages = 0;
      while (entries.length < through) {
        const fromSequence = entries.length + 1;
        if (pages >= MAX_HISTORY_PAGES)
          throw new EventLedgerStorageError(
            Object.assign(
              new RangeError(
                `Event ledger history exceeded ${String(MAX_HISTORY_PAGES)} pages at sequence ${String(fromSequence)}`,
              ),
              { code: "history_page_limit_exceeded" },
            ),
          );
        pages += 1;
        const page = await call(() => stub.readHistory({ fromSequence, throughSequence: through }));
        if (!Array.isArray(page))
          throw new EventLedgerIntegrityError({
            sequence: fromSequence,
            reason: "invalid_payload",
          });
        let pageLength: unknown;
        try {
          pageLength = page.length;
        } catch {
          throw new EventLedgerIntegrityError({
            sequence: fromSequence,
            reason: "invalid_payload",
          });
        }
        if (typeof pageLength !== "number" || !Number.isSafeInteger(pageLength) || pageLength < 0)
          throw new EventLedgerIntegrityError({
            sequence: fromSequence,
            reason: "invalid_payload",
          });
        if (!pageLength)
          throw new EventLedgerIntegrityError({ sequence: fromSequence, reason: "sequence_gap" });
        if (pageLength > through - entries.length)
          throw new EventLedgerIntegrityError({ sequence: through + 1, reason: "sequence_gap" });
        for (let offset = 0; offset < pageLength; offset++) {
          const sequence = fromSequence + offset;
          let entry: unknown;
          let entrySequence: unknown;
          try {
            const slot = Object.getOwnPropertyDescriptor(page, offset);
            if (!slot || !("value" in slot) || !slot.enumerable)
              throw new Error("Sparse or accessor page slot");
            entry = slot.value;
            if (!isPlainRecord(entry)) throw new Error("Non-plain entry");
            entrySequence = readOwnDataProperty(entry, "sequence");
          } catch {
            throw new EventLedgerIntegrityError({ sequence, reason: "invalid_payload" });
          }
          if (entrySequence !== sequence)
            throw new EventLedgerIntegrityError({ sequence, reason: "sequence_gap" });
          entries.push(entry as LedgerEntry);
        }
      }
      assertHistory(entries, through === head?.sequence ? head : undefined);
      return entries;
    },
  };
}
