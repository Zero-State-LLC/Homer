import { DurableObject } from "cloudflare:workers";
import { isRecord } from "@zs-home/shared-contracts/workers";
import { freshness, sweep, type Checkpoint } from "./schedule.js";

interface Bindings {
  BUZZ_COLLECTION: DurableObjectNamespace<BuzzCollection>;
  BUZZ_CHANNELS: DurableObjectNamespace;
  EVENT_LEDGER: DurableObjectNamespace;
  CATALOG_NAME: string;
  BUZZ_HOMER_PRIVATE_KEY: string;
  BUZZ_COLLECTION_ENABLED?: string;
}

function stub(namespace: DurableObjectNamespace, name: string) {
  return namespace.get(namespace.idFromName(name));
}

// A single object owns all cursors. The in-memory guard covers interleaved RPCs;
// after eviction, the last atomic checkpoint is the only resume point.
export class BuzzCollection extends DurableObject<Bindings> {
  private busy = false;

  async status() {
    const state = await this.ctx.storage.get<Checkpoint>("checkpoint");
    return {
      lastSuccess: state?.lastSuccess ?? null,
      freshness: state ? freshness(state, Math.floor(Date.now() / 1000)) : "stale",
      failure: state?.failure ?? null,
    };
  }

  async collect(scheduledTime: number) {
    if (this.env.BUZZ_COLLECTION_ENABLED !== "true") return "disabled";
    if (this.busy) return "busy";
    this.busy = true;
    try {
      const previous = await this.ctx.storage.get<Checkpoint>("checkpoint");
      const start = Math.floor(scheduledTime / 1000);
      if (!Number.isSafeInteger(start) || start < 0 || start > Math.floor(Date.now() / 1000))
        throw new Error("invalid_schedule");
      if (previous && previous.attemptedAt >= start) return "superseded";
      const { state, totals } = await sweep(previous, start, {
        key: this.env.BUZZ_HOMER_PRIVATE_KEY,
        send: (request) => fetch(request),
        catalog: () => {
          if (!this.env.CATALOG_NAME) throw new Error("missing_catalog_name");
          const catalog = stub(this.env.BUZZ_CHANNELS, this.env.CATALOG_NAME) as unknown as {
            read(): Promise<unknown>;
          };
          return catalog.read();
        },
        append: async (event) => {
          const ledger = stub(this.env.EVENT_LEDGER, "event-ledger") as unknown as {
            appendActivityEvent(input: unknown): Promise<unknown>;
          };
          const result = await ledger.appendActivityEvent(event);
          if (
            !isRecord(result) ||
            (result.outcome !== "appended" && result.outcome !== "duplicate") ||
            !isRecord(result.receipt) ||
            !Number.isSafeInteger(result.receipt.sequence) ||
            Number(result.receipt.sequence) < 1 ||
            typeof result.receipt.entryDigest !== "string" ||
            !/^[a-f0-9]{64}$/.test(result.receipt.entryDigest)
          )
            throw new Error("ledger_rejected");
          return { outcome: result.outcome };
        },
      });
      await this.ctx.storage.put("checkpoint", state);
      console.log(
        JSON.stringify({
          source: "buzz",
          start,
          lastSuccess: state.lastSuccess,
          failure: state.failure,
          ...totals,
        }),
      );
      if (state.failure) throw new Error("buzz_collection_" + state.failure);
      return "collected";
    } finally {
      this.busy = false;
    }
  }
}

export default {
  fetch() {
    return new Response(null, { status: 404 });
  },
  async scheduled(controller: ScheduledController, env: Bindings) {
    if (env.BUZZ_COLLECTION_ENABLED !== "true") return;
    const ns = env.BUZZ_COLLECTION;
    await ns.get(ns.idFromName("buzz-collection")).collect(controller.scheduledTime);
  },
} satisfies ExportedHandler<Bindings>;
