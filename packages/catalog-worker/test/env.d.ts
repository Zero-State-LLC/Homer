import type { BuzzChannelCatalogObject } from "../src/buzz-store.js";
import type { CuratorProfileCatalogObject } from "../src/curator-profile-store.js";
import type { MappingCatalogObject } from "../src/store.js";
import type { EventLedgerObject } from "@zs-home/event-ledger/worker";
declare global {
  namespace Cloudflare {
    interface Env {
      RUNNER_FLEET: DurableObjectNamespace<import("../src/runner-store.js").RunnerFleetObject>;
      EVENT_LEDGER: DurableObjectNamespace<EventLedgerObject>;
      MAPPING_CATALOG: DurableObjectNamespace<MappingCatalogObject>;
      BUZZ_CHANNELS: DurableObjectNamespace<BuzzChannelCatalogObject>;
      CURATOR_PROFILES: DurableObjectNamespace<CuratorProfileCatalogObject>;
    }
  }
}
