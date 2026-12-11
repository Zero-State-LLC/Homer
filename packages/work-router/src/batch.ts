import { compareIds } from "./candidates.js";

function compareBytes(a: Uint8Array, b: Uint8Array): number {
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const diff = a[i]! - b[i]!;
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}

/** Order receipts from independent WorkRouter.route calls within one run window. */
export function orderBatchReceipts(receipts: readonly Uint8Array[]): Uint8Array[] {
  const decoder = new TextDecoder();
  const keyed = receipts.map((bytes) => {
    const { request } = JSON.parse(decoder.decode(bytes)) as {
      request: { requestId: string } | null;
    };
    return { bytes, id: request?.requestId ?? null };
  });
  keyed.sort((a, b) => {
    if (a.id === b.id) return compareBytes(a.bytes, b.bytes);
    if (a.id === null) return 1;
    if (b.id === null) return -1;
    return compareIds(a.id, b.id);
  });
  return keyed.map((r) => r.bytes);
}
