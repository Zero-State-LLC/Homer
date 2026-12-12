import { isRecord } from "@zs-home/shared-contracts/workers";
import type { EventLedgerObject } from "./ledger-object.js";
import { EventLedgerStorageError, EventLedgerIntegrityError } from "./types.js";
import type { AppendOutcome, EventLedger, LedgerEntry, TrustedHead } from "./types.js";
import { assertHistory } from "./history.js";

export interface LedgerRpc extends EventLedger {
  readHistory(options?: {
    fromSequence?: number;
    throughSequence?: number;
  }): Promise<LedgerEntry[]>;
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
    if (isRecord(head)) {
      const { sequence, entryDigest } = head;
      if (
        typeof sequence === "number" &&
        Number.isSafeInteger(sequence) &&
        sequence >= 1 &&
        typeof entryDigest === "string" &&
        /^[a-f0-9]{64}$/i.test(entryDigest)
      )
        return { sequence, entryDigest };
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
      while (entries.length < through) {
        const fromSequence = entries.length + 1;
        const page = await call(() => stub.readHistory({ fromSequence, throughSequence: through }));
        if (!Array.isArray(page))
          throw new EventLedgerIntegrityError({
            sequence: fromSequence,
            reason: "invalid_payload",
          });
        if (!page.length)
          throw new EventLedgerIntegrityError({ sequence: fromSequence, reason: "sequence_gap" });
        for (let offset = 0; offset < page.length; offset++) {
          const sequence = fromSequence + offset;
          const entry = page[offset];
          if (!isRecord(entry))
            throw new EventLedgerIntegrityError({ sequence, reason: "invalid_payload" });
          if (entry.sequence !== sequence || sequence > through)
            throw new EventLedgerIntegrityError({ sequence, reason: "sequence_gap" });
          entries.push(entry);
        }
      }
      assertHistory(entries, through === head?.sequence ? head : undefined);
      return entries;
    },
  };
}
