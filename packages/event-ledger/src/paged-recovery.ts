import type { WorkflowStep } from "cloudflare:workers";
import { checkedHead } from "./archive.js";
import { canonicalJson, digest } from "./canonical.js";
import type { EventLedgerObject } from "./ledger-object.js";
import {
  checkManifest,
  MANIFEST_BYTES,
  MAX_PAGES,
  manifestKey,
  pageKey,
  sha256,
  type Manifest,
  type Page,
} from "./paged-archive.js";
import type { LedgerRecoveryParams } from "./recovery-runner.js";
import { ledgerRpcData } from "./rpc-data.js";
import type { TrustedHead } from "./types.js";

type Namespace = DurableObjectNamespace<EventLedgerObject>;
export type PagedParams =
  | { version: 2; mode: "backup"; expectedHead: TrustedHead | null }
  | ({ version: 2; backupId: string } & LedgerRecoveryParams);

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// Hash the R2 body before decoding. Parsing and re-encoding would conceal
// changes to whitespace, key order, duplicate JSON keys and Unicode encoding.
async function readVerified(
  bucket: R2Bucket,
  key: string,
  expectedDigest: string,
  length?: number,
): Promise<string> {
  const object = await bucket.get(key);
  if (!object) throw new Error("ledger_recovery_backup_missing");
  if (length === undefined ? object.size > MANIFEST_BYTES : object.size !== length) {
    await object.body?.cancel();
    throw new Error("ledger_backup_size_mismatch");
  }
  const bytes = new Uint8Array(await object.arrayBuffer());
  if (bytes.length !== object.size || sha256(bytes) !== expectedDigest)
    throw new Error("ledger_backup_digest_mismatch");
  return decoder.decode(bytes);
}

async function commit(bucket: R2Bucket, key: string, bytes: Uint8Array) {
  const checksum = sha256(bytes);
  await bucket.put(key, bytes, {
    onlyIf: { etagDoesNotMatch: "*" },
    httpMetadata: { contentType: "application/json" },
  });
  // A lost acknowledgement or a concurrent writer is safe only on exact match.
  await readVerified(bucket, key, checksum, bytes.length);
  return checksum;
}

export async function backupLedger(
  expectedHead: TrustedHead | null,
  source: DurableObjectStub<EventLedgerObject>,
  bucket: R2Bucket,
  step: WorkflowStep,
) {
  const head = checkedHead(expectedHead);
  const backupId = digest({ version: 2, source: source.id.toString(), head });
  const entries = head?.sequence ?? 0;
  const pages: Page[] = [];
  if (
    !head &&
    (await step.do("check empty Event Ledger", async () => (await source.head()) !== null))
  )
    throw new Error("trusted_head_mismatch");

  // Workflow progress contains only descriptors. A new invocation can also
  // reconcile an interrupted prefix using the same create-only keys.
  for (let next = 1; head && next <= entries;) {
    if (pages.length >= MAX_PAGES) throw new Error("ledger_manifest_too_large");
    const first = next;
    const page = await step.do(`back up Event Ledger from ${first}`, async () => {
      const { text, last } = await source.exportBackupPage(first, head);
      const bytes = encoder.encode(text);
      const key = pageKey(backupId, first);
      const checksum = await commit(bucket, key, bytes);
      return { key, first, last, bytes: bytes.length, sha256: checksum };
    });
    pages.push(page);
    next = page.last + 1;
  }
  const manifest: Manifest = { version: 2, backupId, head, entries, pages };
  checkManifest(manifest, backupId, head);
  const bytes = encoder.encode(canonicalJson(manifest));
  if (bytes.length > MANIFEST_BYTES) throw new Error("ledger_manifest_too_large");
  const checksum = await step.do("commit Event Ledger manifest", () =>
    commit(bucket, manifestKey(backupId), bytes),
  );
  return { outcome: "backed_up" as const, backupId, head, entries, digest: checksum };
}

// No source capability is supplied to either offline operation.
export async function recoverLedger(
  input: LedgerRecoveryParams & { backupId: string },
  namespace: Namespace,
  bucket: R2Bucket,
  step: WorkflowStep,
) {
  const { drillId, expectedHead: head, expectedDigest, mode, backupId } = input;
  const manifest = await step.do("verify Event Ledger manifest", async () => {
    const text = await readVerified(bucket, manifestKey(backupId), expectedDigest);
    const value = JSON.parse(text) as Manifest;
    checkManifest(value, backupId, head);
    if (canonicalJson(value) !== text) throw new Error("invalid_ledger_manifest");
    return value;
  });
  const open = () => namespace.get(namespace.idFromName(drillId));
  for (const page of manifest.pages) {
    await step.do(`${mode} Event Ledger from ${page.first}`, async () => {
      const text = await readVerified(bucket, page.key, page.sha256, page.bytes);
      if (mode === "restore") {
        await open().restoreBackupPage(drillId, head!, expectedDigest, page, text);
      } else {
        const stored = await open().exportBackupPage(page.first, head!);
        if (stored.last !== page.last || stored.text !== text)
          throw new Error("ledger_recovery_target_mismatch");
      }
    });
  }
  await step.do("verify restored Event Ledger head", async () => {
    if (canonicalJson(ledgerRpcData(await open().head())) !== canonicalJson(head))
      throw new Error("ledger_recovery_target_mismatch");
  });
  return {
    outcome: "verified" as const,
    mode,
    backupId,
    head,
    entries: manifest.entries,
    digest: expectedDigest,
  };
}
