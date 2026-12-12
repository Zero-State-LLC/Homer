import type { EventLedgerObject } from "../src/ledger-object.js";
declare global {
  namespace Cloudflare {
    interface Env {
      RECOVERY_LEDGER: DurableObjectNamespace<EventLedgerObject>;
      ARCHIVE_BUCKET: R2Bucket;
      EVENT_LEDGER: DurableObjectNamespace<EventLedgerObject>;
    }
  }
}
