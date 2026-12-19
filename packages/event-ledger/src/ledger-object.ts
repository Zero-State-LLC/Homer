import { DurableObject } from "cloudflare:workers";
import type { ActivityEvent } from "@zs-home/shared-contracts";
import { canonicalJson, comparisonDigest, digest, entryBody } from "./canonical.js";
import { correctionTargetErrors, validateCorrection, validateEvent } from "./validation.js";
import { EventLedgerIntegrityError } from "./types.js";
import type { AppendOutcome, Correction, LedgerEntry, TrustedHead } from "./types.js";
import {
  checkedHead,
  createLedgerArchive,
  verifyLedgerArchive,
  ledgerArchiveBytes,
  MAX_LEDGER_ARCHIVE_BYTES,
  MAX_LEDGER_ARCHIVE_ENTRIES,
  type LedgerArchive,
} from "./archive.js";
import { PAGE_BYTES, PAGE_ENTRIES, sha256, type Page } from "./paged-archive.js";

type RestoreState = { identity: string; through: number; complete: boolean };

const textEncoder = new TextEncoder();

export interface Env {
  RECOVERY_ENABLED?: string;
  RESTORE_ENABLED?: string;
  RECOVERY_LEDGER?: DurableObjectNamespace<EventLedgerObject>;
  EVENT_LEDGER: DurableObjectNamespace<EventLedgerObject>;
}
const schema = `
CREATE TABLE IF NOT EXISTS ledger_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
INSERT OR IGNORE INTO ledger_meta VALUES ('formatVersion','1');
CREATE TABLE IF NOT EXISTS entries (
 sequence INTEGER PRIMARY KEY CHECK(sequence>=1), entry_type TEXT NOT NULL CHECK(entry_type IN ('activity_event','correction')),
 event_key TEXT UNIQUE, correction_id TEXT UNIQUE, target_event_key TEXT, comparison_digest TEXT NOT NULL,
 previous_digest TEXT, entry_digest TEXT NOT NULL, entry_json TEXT NOT NULL
) STRICT;
CREATE TRIGGER IF NOT EXISTS entries_no_update BEFORE UPDATE ON entries BEGIN SELECT RAISE(ABORT,'Event Ledger is append-only'); END;
CREATE TRIGGER IF NOT EXISTS entries_no_delete BEFORE DELETE ON entries BEGIN SELECT RAISE(ABORT,'Event Ledger is append-only'); END;`;

// Binding-only RPC. There is deliberately no public fetch handler.
export class EventLedgerObject extends DurableObject<Env> {
  // Only restoreBackupPage changes this checkpoint. Load it once per instance
  // so ordinary appends and reads need no additional SQL queries.
  #restore: RestoreState | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#restore = ctx.storage.transactionSync(() => {
      ctx.storage.sql.exec(schema);
      const version = ctx.storage.sql
        .exec<{ value: string }>("SELECT value FROM ledger_meta WHERE key='formatVersion'")
        .one();
      if (version.value !== "1")
        throw new EventLedgerIntegrityError({ sequence: null, reason: "unsupported_format" });
      const checkpoint = ctx.storage.sql
        .exec<{ value: string }>("SELECT value FROM ledger_meta WHERE key='pagedRestore'")
        .toArray()[0];
      return checkpoint && (JSON.parse(checkpoint.value) as RestoreState);
    });
  }
  #decode(row: Record<string, SqlStorageValue>): LedgerEntry {
    try {
      if (
        typeof row.entry_json !== "string" ||
        typeof row.entry_digest !== "string" ||
        typeof row.comparison_digest !== "string"
      )
        throw new Error();
      const entry = JSON.parse(row.entry_json) as LedgerEntry;
      if (
        row.sequence !== entry.sequence ||
        row.entry_type !== entry.entryType ||
        row.previous_digest !== entry.previousDigest ||
        row.event_key !== (entry.entryType === "activity_event" ? entry.payload.eventKey : null) ||
        row.correction_id !==
          (entry.entryType === "correction" ? entry.payload.correctionId : null) ||
        row.target_event_key !==
          (entry.entryType === "correction" ? entry.payload.targetEventKey : null) ||
        canonicalJson(entryBody(entry)) !== row.entry_json
      )
        throw new Error();
      return {
        ...entry,
        entryDigest: row.entry_digest,
        comparisonDigest: row.comparison_digest,
      };
    } catch {
      throw new EventLedgerIntegrityError({
        sequence: Number(row.sequence),
        reason: "storage_metadata_mismatch",
      });
    }
  }
  #checked(row: Record<string, SqlStorageValue>): LedgerEntry {
    const entry = this.#decode(row);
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
    return entry;
  }
  #last(): LedgerEntry | undefined {
    const row = this.ctx.storage.sql
      .exec("SELECT * FROM entries ORDER BY sequence DESC LIMIT 1")
      .toArray()[0];
    return row ? this.#checked(row) : undefined;
  }
  #insert(entry: LedgerEntry): void {
    this.ctx.storage.sql.exec(
      "INSERT INTO entries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      entry.sequence,
      entry.entryType,
      entry.entryType === "activity_event" ? entry.payload.eventKey : null,
      entry.entryType === "correction" ? entry.payload.correctionId : null,
      entry.entryType === "correction" ? entry.payload.targetEventKey : null,
      entry.comparisonDigest,
      entry.previousDigest,
      entry.entryDigest,
      canonicalJson(entryBody(entry)),
    );
  }
  #targetErrors(payload: Correction, before = Infinity): string[] {
    const target = this.ctx.storage.sql
      .exec("SELECT * FROM entries WHERE event_key=?", payload.targetEventKey)
      .toArray()[0];
    const original = target ? this.#checked(target) : undefined;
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
    // Leave ample room below the platform's per-row limit, including indexes.
    if (textEncoder.encode(canonicalJson(payload)).length > 1024 * 1024)
      return { outcome: "refused", errors: ["Payload exceeds the 1 MiB ledger limit"] };
    const comparison = comparisonDigest(payload);
    return this.ctx.storage.transactionSync(() => {
      const identifier =
        payload.contract === "home.correction/v1" ? payload.correctionId : payload.eventKey;
      const column = entryType === "activity_event" ? "event_key" : "correction_id";
      const row = this.ctx.storage.sql
        .exec(`SELECT * FROM entries WHERE ${column}=?`, identifier)
        .toArray()[0];
      if (row) {
        const existing = this.#checked(row);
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
      const previous = this.#last();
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
      this.#insert({ ...body, entryDigest, comparisonDigest: comparison });
      return { outcome: "appended", receipt: { sequence: base.sequence, entryDigest } };
    });
  }
  appendActivityEvent(input: unknown): AppendOutcome {
    return this.#append(input, "activity_event");
  }
  appendCorrection(input: unknown): AppendOutcome {
    return this.#append(input, "correction");
  }
  head(): TrustedHead | null {
    this.#requireReady();
    const last = this.#last();
    return last ? { sequence: last.sequence, entryDigest: last.entryDigest } : null;
  }
  #requireReady(): void {
    if (this.#restore && !this.#restore.complete) throw new Error("ledger_restore_incomplete");
  }

  // Both export and import readback check the stored columns, payloads and
  // links. SQL's unique indexes span pages, as do Correction target lookups.
  #page(first: number, through: number) {
    if (!Number.isSafeInteger(first) || first < 1 || first > through)
      throw new Error("invalid_ledger_page");
    const sql = this.ctx.storage.sql;
    let previous =
      first === 1
        ? null
        : sql
            .exec<{ entry_digest: string }>(
              "SELECT entry_digest FROM entries WHERE sequence=?",
              first - 1,
            )
            .one().entry_digest;
    const encoded: string[] = [];
    let bytes = 2; // brackets
    for (const row of sql.exec(
      "SELECT * FROM entries WHERE sequence BETWEEN ? AND ? ORDER BY sequence LIMIT ?",
      first,
      through,
      PAGE_ENTRIES,
    )) {
      const entry = this.#checked(row);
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
      entryDigest: previous,
    };
  }

  exportBackupPage(first: number, expectedHead: TrustedHead) {
    this.#requireReady();
    const head = checkedHead(expectedHead);
    if (!head) throw new Error("invalid_trusted_head");
    // Check the fixed checkpoint before writing any pages, even if newer entries exist.
    const checkpoint = this.ctx.storage.sql
      .exec("SELECT entry_digest FROM entries WHERE sequence = ?", head.sequence)
      .toArray()[0];
    if (checkpoint?.entry_digest !== head.entryDigest) throw new Error("trusted_head_mismatch");
    const page = this.#page(first, head.sequence);
    if (page.last === head.sequence && page.entryDigest !== head.entryDigest)
      throw new Error("trusted_head_mismatch");
    return page;
  }

  restoreBackupPage(
    drillId: string,
    expectedHead: TrustedHead,
    expectedDigest: string,
    page: Page,
    text: string,
  ): void {
    if (
      this.env.RECOVERY_ENABLED !== "true" ||
      this.env.RESTORE_ENABLED !== "true" ||
      !this.env.RECOVERY_LEDGER?.idFromName(drillId).equals(this.ctx.id)
    )
      throw new Error("recovery_disabled");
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
      throw new Error("invalid_ledger_page");
    const bytes = textEncoder.encode(text);
    if (bytes.length !== page.bytes || sha256(bytes) !== page.sha256)
      throw new Error("invalid_ledger_page");
    const identity = digest({ head, expectedDigest });
    this.#restore = this.ctx.storage.transactionSync(() => {
      const state = this.#restore;
      const through = this.#last()?.sequence ?? 0;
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

      // Reconcile even a previously acknowledged page against the actual rows.
      const stored = this.#page(page.first, page.last);
      const complete = page.last === head.sequence;
      if (
        stored.text !== text ||
        stored.last !== page.last ||
        (complete && stored.entryDigest !== head.entryDigest)
      )
        throw new Error("ledger_recovery_target_mismatch");
      if (!advance) return state;
      const checkpoint = { identity, through: page.last, complete };
      this.ctx.storage.sql.exec(
        "INSERT OR REPLACE INTO ledger_meta VALUES ('pagedRestore', ?)",
        canonicalJson(checkpoint),
      );
      return checkpoint;
    });
  }

  /** Trusted maintenance RPC only. A separately retained head is mandatory. */
  exportArchive(expectedHead: TrustedHead | null): LedgerArchive {
    this.#requireReady();
    const entries: LedgerEntry[] = [];
    let bytes = 0;
    for (const row of this.ctx.storage.sql.exec(
      "SELECT * FROM entries ORDER BY sequence LIMIT ?",
      MAX_LEDGER_ARCHIVE_ENTRIES + 1,
    )) {
      if (entries.length === MAX_LEDGER_ARCHIVE_ENTRIES)
        throw new Error("ledger_archive_too_large");
      const entry = this.#checked(row);
      bytes += ledgerArchiveBytes(entry);
      if (bytes > MAX_LEDGER_ARCHIVE_BYTES) throw new Error("ledger_archive_too_large");
      entries.push(entry);
    }
    return createLedgerArchive(entries, expectedHead);
  }
  restoreArchive(input: unknown, expectedHead: TrustedHead | null, expectedDigest: string) {
    this.#requireReady();
    const archive = verifyLedgerArchive(input, expectedHead, expectedDigest);
    return this.ctx.storage.transactionSync(() => {
      if (this.ctx.storage.sql.exec("SELECT sequence FROM entries LIMIT 1").toArray().length)
        throw new Error("restore_target_not_empty");
      for (const entry of archive.entries) this.#insert(entry);
      return { head: archive.head, entries: archive.entries.length, digest: archive.digest };
    });
  }
  readHistory(options: { fromSequence?: number; throughSequence?: number } = {}): LedgerEntry[] {
    this.#requireReady();
    const from = options.fromSequence ?? 1;
    const through = options.throughSequence ?? Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(from) || from < 1 || !Number.isSafeInteger(through) || through < 0)
      throw new RangeError("Invalid sequence bounds");
    const entries: LedgerEntry[] = [];
    let bytes = 0;
    for (const row of this.ctx.storage.sql.exec(
      "SELECT * FROM entries WHERE sequence>=? AND sequence<=? ORDER BY sequence LIMIT 1000",
      from,
      through,
    )) {
      const entry = this.#decode(row);
      const size = textEncoder.encode(canonicalJson(entry)).length;
      if (bytes + size > 16 * 1024 * 1024) break;
      entries.push(entry);
      bytes += size;
    }
    return entries;
  }
}
