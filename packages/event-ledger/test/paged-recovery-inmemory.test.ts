import type { ActivityEvent } from "@zs-home/shared-contracts";
import { checkedHead, ledgerArchiveBytes } from "../src/archive.js";
import { canonicalJson, comparisonDigest, digest, entryBody } from "../src/canonical.js";
import type { EventLedgerObject } from "../src/ledger-object.js";
import { PAGE_BYTES, PAGE_ENTRIES, sha256, type Page } from "../src/paged-archive.js";
import {
  EventLedgerIntegrityError,
  type AppendOutcome,
  type Correction,
  type LedgerEntry,
  type TrustedHead,
} from "../src/types.js";
import { correctionTargetErrors, validateCorrection, validateEvent } from "../src/validation.js";
import {
  describePagedRecoveryContract,
  type ContractLedger,
  type PagedRecoveryHarness,
} from "./paged-recovery-contract.js";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

type RestoreState = { identity: string; through: number; complete: boolean };

class FakeDurableObjectId {
  readonly #name: string;
  constructor(name: string) {
    this.#name = name;
  }
  toString(): string {
    return this.#name;
  }
  equals(other: FakeDurableObjectId): boolean {
    return this.#name === other.#name;
  }
}

class InMemoryEventLedger implements ContractLedger {
  readonly id: FakeDurableObjectId;
  #entries: LedgerEntry[] = [];
  #byEventKey = new Map<string, LedgerEntry>();
  #byCorrectionId = new Map<string, LedgerEntry>();
  #restore: RestoreState | undefined;

  constructor(name: string) {
    this.id = new FakeDurableObjectId(name);
  }

  #requireReady(): void {
    if (this.#restore && !this.#restore.complete) throw new Error("ledger_restore_incomplete");
  }

  #targetErrors(payload: Correction, before = Infinity): string[] {
    const original = this.#byEventKey.get(payload.targetEventKey);
    return correctionTargetErrors(
      payload,
      original?.entryType === "activity_event" && original.sequence < before
        ? original.payload
        : undefined,
    );
  }

  #append(input: unknown, entryType: "activity_event" | "correction"): AppendOutcome {
    this.#requireReady();
    const result =
      entryType === "activity_event" ? validateEvent(input) : validateCorrection(input);
    if (!result.ok) return { outcome: "refused", errors: result.errors };
    const payload = result.value;
    if (textEncoder.encode(canonicalJson(payload)).length > 1024 * 1024)
      return { outcome: "refused", errors: ["Payload exceeds the 1 MiB ledger limit"] };

    const comparison = comparisonDigest(payload);
    const identifier =
      payload.contract === "home.correction/v1" ? payload.correctionId : payload.eventKey;
    const existing =
      entryType === "activity_event"
        ? this.#byEventKey.get(identifier)
        : this.#byCorrectionId.get(identifier);
    if (existing) {
      return existing.comparisonDigest === comparison
        ? {
            outcome: "duplicate",
            receipt: { sequence: existing.sequence, entryDigest: existing.entryDigest },
          }
        : { outcome: "conflict", identifier };
    }
    if (payload.contract === "home.correction/v1") {
      const errors = this.#targetErrors(payload);
      if (errors.length) return { outcome: "refused", errors };
    }

    const previous = this.#entries.at(-1);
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
    const entry: LedgerEntry = { ...body, entryDigest, comparisonDigest: comparison };
    this.#insert(entry);
    return { outcome: "appended", receipt: { sequence: base.sequence, entryDigest } };
  }

  #insert(entry: LedgerEntry): void {
    if (entry.sequence !== this.#entries.length + 1)
      throw new EventLedgerIntegrityError({ sequence: entry.sequence, reason: "sequence_gap" });
    if (entry.entryType === "activity_event") {
      if (this.#byEventKey.has(entry.payload.eventKey))
        throw new Error("duplicate_event_key_constraint");
      this.#byEventKey.set(entry.payload.eventKey, entry);
    } else {
      if (this.#byCorrectionId.has(entry.payload.correctionId))
        throw new Error("duplicate_correction_id_constraint");
      this.#byCorrectionId.set(entry.payload.correctionId, entry);
    }
    this.#entries.push(entry);
  }

  #page(first: number, through: number) {
    if (!Number.isSafeInteger(first) || first < 1 || first > through)
      throw new Error("invalid_ledger_page");
    let previous = first === 1 ? null : this.#entries[first - 2]?.entryDigest;
    if (first > 1 && previous === undefined) throw new Error("incomplete_ledger_backup");

    const encoded: string[] = [];
    let bytes = 2;
    const limit = Math.min(through, first + PAGE_ENTRIES - 1, this.#entries.length);
    for (let seq = first; seq <= limit; seq++) {
      const entry = this.#entries[seq - 1];
      if (!entry) break;
      if (digest(entryBody(entry)) !== entry.entryDigest)
        throw new EventLedgerIntegrityError({
          sequence: entry.sequence,
          reason: "entry_digest_mismatch",
        });
      if (comparisonDigest(entry.payload) !== entry.comparisonDigest)
        throw new EventLedgerIntegrityError({
          sequence: entry.sequence,
          reason: "comparison_digest_mismatch",
        });
      const text = canonicalJson(entry);
      const size = textEncoder.encode(text).length + (encoded.length ? 1 : 0);
      if (bytes + size > PAGE_BYTES) break;
      if (
        entry.sequence !== first + encoded.length ||
        entry.previousDigest !== previous ||
        entry.formatVersion !== 1 ||
        ledgerArchiveBytes(entry.payload) > 1024 * 1024
      )
        throw new Error("invalid_ledger_page");
      if (entry.entryType === "activity_event") {
        if (!validateEvent(entry.payload).ok) throw new Error("invalid_payload");
      } else if (
        !validateCorrection(entry.payload).ok ||
        this.#targetErrors(entry.payload, entry.sequence).length
      ) {
        throw new Error("invalid_payload");
      }
      encoded.push(text);
      bytes += size;
      previous = entry.entryDigest;
    }
    if (!encoded.length) throw new Error("incomplete_ledger_backup");
    return {
      text: `[${encoded.join(",")}]`,
      last: first + encoded.length - 1,
      entryDigest: previous ?? null,
    };
  }

  appendActivityEvent(input: unknown): Promise<AppendOutcome> {
    return Promise.resolve(this.#append(input, "activity_event"));
  }

  appendCorrection(input: unknown): Promise<AppendOutcome> {
    return Promise.resolve(this.#append(input, "correction"));
  }

  head(): Promise<TrustedHead | null> {
    this.#requireReady();
    const last = this.#entries.at(-1);
    return Promise.resolve(
      last ? { sequence: last.sequence, entryDigest: last.entryDigest } : null,
    );
  }

  readHistory(
    options: { fromSequence?: number; throughSequence?: number } = {},
  ): Promise<LedgerEntry[]> {
    this.#requireReady();
    const from = options.fromSequence ?? 1;
    const through = options.throughSequence ?? Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(from) || from < 1 || !Number.isSafeInteger(through) || through < 0)
      return Promise.reject(new RangeError("Invalid sequence bounds"));
    return Promise.resolve(
      this.#entries
        .filter((entry) => entry.sequence >= from && entry.sequence <= through)
        .map((entry) => structuredClone(entry)),
    );
  }

  exportBackupPage(first: number, expectedHead: TrustedHead) {
    this.#requireReady();
    const head = checkedHead(expectedHead);
    if (!head) return Promise.reject(new Error("invalid_trusted_head"));
    const checkpoint = this.#entries[head.sequence - 1];
    if (checkpoint?.entryDigest !== head.entryDigest)
      return Promise.reject(new Error("trusted_head_mismatch"));
    const page = this.#page(first, head.sequence);
    if (page.last === head.sequence && page.entryDigest !== head.entryDigest)
      return Promise.reject(new Error("trusted_head_mismatch"));
    return Promise.resolve(page);
  }

  restoreBackupPage(
    drillId: string,
    expectedHead: TrustedHead,
    expectedDigest: string,
    page: Page,
    text: string,
  ): Promise<void> {
    if (!this.id.equals(new FakeDurableObjectId(drillId)))
      return Promise.reject(new Error("recovery_disabled"));
    const head = checkedHead(expectedHead);
    if (
      !head ||
      typeof text !== "string" ||
      text.length > PAGE_BYTES ||
      !page ||
      !Number.isSafeInteger(page.bytes) ||
      page.bytes < 1 ||
      page.bytes > PAGE_BYTES ||
      page.last > head.sequence ||
      typeof expectedDigest !== "string" ||
      !/^[a-f0-9]{64}$/.test(expectedDigest)
    )
      return Promise.reject(new Error("invalid_ledger_page"));
    const bytes = textEncoder.encode(text);
    if (bytes.length !== page.bytes || sha256(bytes) !== page.sha256)
      return Promise.reject(new Error("invalid_ledger_page"));

    const identity = digest({ head, expectedDigest });
    const snapshotEntries = [...this.#entries];
    const snapshotEvents = new Map(this.#byEventKey);
    const snapshotCorrections = new Map(this.#byCorrectionId);
    const snapshotRestore = this.#restore ? { ...this.#restore } : undefined;
    try {
      const state = this.#restore;
      const through = this.#entries.at(-1)?.sequence ?? 0;
      if (state ? state.identity !== identity || state.through !== through : through !== 0)
        throw new Error("restore_target_not_empty");
      const advance = page.first === through + 1;
      if (advance) {
        const entries = JSON.parse(text) as LedgerEntry[];
        if (
          !Array.isArray(entries) ||
          entries.length > PAGE_ENTRIES ||
          entries.length !== page.last - page.first + 1
        )
          throw new Error("invalid_ledger_page");
        for (const [index, entry] of entries.entries()) {
          if (entry.sequence !== page.first + index) throw new Error("invalid_ledger_page");
          this.#insert(entry);
        }
      } else if (page.last > through) throw new Error("ledger_restore_gap");

      const stored = this.#page(page.first, page.last);
      const complete = page.last === head.sequence;
      if (
        stored.text !== text ||
        stored.last !== page.last ||
        (complete && stored.entryDigest !== head.entryDigest)
      )
        throw new Error("ledger_recovery_target_mismatch");
      if (advance) this.#restore = { identity, through: page.last, complete };
      return Promise.resolve();
    } catch (error) {
      this.#entries = snapshotEntries;
      this.#byEventKey = snapshotEvents;
      this.#byCorrectionId = snapshotCorrections;
      this.#restore = snapshotRestore;
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }
}

type StoredR2Object = {
  bytes: Uint8Array;
  version: string;
  etag: string;
};

function toBytes(
  value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
): Uint8Array {
  if (value === null) return new Uint8Array(0);
  if (typeof value === "string") return textEncoder.encode(value);
  if (value instanceof ArrayBuffer) return new Uint8Array(value.slice(0));
  if (ArrayBuffer.isView(value))
    return new Uint8Array(
      value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength),
    );
  throw new Error("unsupported_inmemory_r2_value");
}

function createInMemoryR2Bucket(): R2Bucket {
  const store = new Map<string, StoredR2Object>();
  let nextVersion = 1;

  const bucket = {
    head(key: string) {
      const entry = store.get(key);
      if (!entry) return Promise.resolve(null);
      return Promise.resolve({
        key,
        version: entry.version,
        etag: entry.etag,
        size: entry.bytes.byteLength,
      });
    },
    get(key: string) {
      const entry = store.get(key);
      if (!entry) return Promise.resolve(null);
      const copy = new Uint8Array(entry.bytes);
      return Promise.resolve({
        key,
        version: entry.version,
        etag: entry.etag,
        size: copy.byteLength,
        body: {
          cancel: () => Promise.resolve(),
        },
        arrayBuffer: () =>
          Promise.resolve(copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength)),
        text: () => Promise.resolve(textDecoder.decode(copy)),
        json: <T>() => Promise.resolve(JSON.parse(textDecoder.decode(copy)) as T),
      });
    },
    put(
      key: string,
      value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
      options?: R2PutOptions,
    ) {
      const onlyIf = options?.onlyIf;
      if (
        onlyIf &&
        !(onlyIf instanceof Headers) &&
        onlyIf.etagDoesNotMatch === "*" &&
        store.has(key)
      ) {
        return Promise.resolve(null);
      }
      const bytes = toBytes(value);
      const version = `v${nextVersion++}`;
      const etag = sha256(bytes);
      store.set(key, { bytes, version, etag });
      return Promise.resolve({ key, version, etag, size: bytes.byteLength });
    },
    delete(keys: string | string[]) {
      for (const key of Array.isArray(keys) ? keys : [keys]) store.delete(key);
      return Promise.resolve();
    },
  };
  return bucket as unknown as R2Bucket;
}

describePagedRecoveryContract("in-memory", (): PagedRecoveryHarness => {
  const drillId = crypto.randomUUID();
  const source = new InMemoryEventLedger(`source-${drillId}`);
  const targets = new Map<string, InMemoryEventLedger>();
  const getTarget = (name: string) => {
    let instance = targets.get(name);
    if (!instance) {
      instance = new InMemoryEventLedger(name);
      targets.set(name, instance);
    }
    return instance;
  };
  const recoveryNamespace = {
    idFromName: (name: string) => new FakeDurableObjectId(name),
    get: (id: FakeDurableObjectId) => getTarget(id.toString()),
  } as unknown as DurableObjectNamespace<EventLedgerObject>;

  return {
    drillId,
    source,
    target: getTarget(drillId),
    sourceStub: source as unknown as DurableObjectStub<EventLedgerObject>,
    recoveryNamespace,
    bucket: createInMemoryR2Bucket(),
    reopenTarget: () => Promise.resolve(),
  };
});
