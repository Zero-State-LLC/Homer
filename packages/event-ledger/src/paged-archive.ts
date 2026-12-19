import { createHash } from "node:crypto";
import { checkedHead, exactKeys } from "./archive.js";
import { canonicalJson } from "./canonical.js";
import type { TrustedHead } from "./types.js";

// These budgets and the greedy packing order are part of format 2. Even a
// 1 MiB payload fits with its complete entry envelope and array delimiters.
export const PAGE_BYTES = 2 * 1024 * 1024;
export const PAGE_ENTRIES = 128;
// Recovery uses one step per page plus manifest and head verification.
// Leave 22 of 1,024 steps free and reserve half the 1 MiB step output for overhead.
export const MAX_PAGES = 1000;
export const MANIFEST_BYTES = 512 * 1024;

export type Page = {
  key: string;
  first: number;
  last: number;
  bytes: number;
  sha256: string;
};
export type Manifest = {
  version: 2;
  backupId: string;
  head: TrustedHead | null;
  entries: number;
  pages: Page[];
};

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
export function pageKey(backupId: string, first: number): string {
  return `event-ledger/v2/${backupId}/${first}.json`;
}
export function manifestKey(backupId: string): string {
  return `event-ledger/v2/${backupId}/manifest.json`;
}

export function checkManifest(
  manifest: Manifest,
  backupId: string,
  head: TrustedHead | null,
): void {
  exactKeys(manifest, ["version", "backupId", "head", "entries", "pages"]);
  if (
    manifest.version !== 2 ||
    manifest.backupId !== backupId ||
    canonicalJson(checkedHead(manifest.head)) !== canonicalJson(head) ||
    manifest.entries !== (head?.sequence ?? 0) ||
    !Array.isArray(manifest.pages) ||
    manifest.pages.length > MAX_PAGES
  )
    throw new Error("ledger_manifest_mismatch");
  let next = 1;
  for (const page of manifest.pages) {
    exactKeys(page, ["key", "first", "last", "bytes", "sha256"]);
    if (
      page.key !== pageKey(backupId, next) ||
      page.first !== next ||
      !Number.isSafeInteger(page.last) ||
      page.last < next ||
      page.last - next >= PAGE_ENTRIES ||
      !Number.isSafeInteger(page.bytes) ||
      page.bytes < 1 ||
      page.bytes > PAGE_BYTES ||
      typeof page.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(page.sha256)
    )
      throw new Error("invalid_ledger_page");
    next = page.last + 1;
  }
  if (next - 1 !== manifest.entries) throw new Error("incomplete_ledger_backup");
}
