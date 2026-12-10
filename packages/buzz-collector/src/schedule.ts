import { HOMER_ALERT_TEMPLATES } from "./alert-templates.js";
import { applyAlerts, emptyAlertState, type AlertRequest, type AlertState } from "./alerts.js";
import { parseBuzzChannelSnapshot } from "./catalog.js";
import { collectBuzzChannel, type BuzzChannelRun } from "./collection.js";
import {
  discover,
  RELAY,
  relayClient,
  RelayAuthError,
  type RelayInfo,
  type Transport,
} from "./relay.js";

type Failure =
  "auth" | "federated_identity" | "catalog" | "relay" | "ledger" | "channel" | "configuration";
export interface Checkpoint {
  attemptedAt: number;
  lastSuccess: number | null;
  failure: Failure | null;
  relay?: Pick<RelayInfo, "version" | "requires_nip_fi">;
  cursors: Record<string, number>;
  alerts: AlertState;
}

export function freshness(state: Checkpoint, now: number) {
  return state.failure === null &&
    state.lastSuccess !== null &&
    now >= state.lastSuccess &&
    now - state.lastSuccess < 900
    ? "fresh"
    : "stale";
}

export interface RunInputs {
  key: string;
  send: Transport;
  catalog: () => Promise<unknown>;
  append: BuzzChannelRun["append"];
}

/** Commit a single checkpoint after the whole sweep. A failed sweep can replay prior appends. */
export async function sweep(
  previous: Checkpoint | undefined,
  startedAt: number,
  inputs: RunInputs,
) {
  const state: Checkpoint = {
    attemptedAt: startedAt,
    lastSuccess: previous?.lastSuccess ?? null,
    failure: null,
    cursors: previous?.cursors ?? {},
    alerts: previous?.alerts ?? emptyAlertState(),
  };
  if (previous?.relay) state.relay = previous.relay;
  const requests: AlertRequest[] = [];
  const totals = { appended: 0, duplicate: 0, refused: {} as Record<string, number> };
  const finish = (failure: Failure | null) => {
    state.failure = failure;
    if (failure)
      requests.push({
        key: "buzz:collection",
        template: "buzz.collection_failed",
        params: { code: failure },
      });
    else state.lastSuccess = startedAt;
    const result = applyAlerts(
      state.alerts,
      "buzz:",
      requests,
      HOMER_ALERT_TEMPLATES,
      startedAt * 1000,
    );
    if (result.refused.length) throw new Error("invalid_collection_alert");
    state.alerts = result.state;
    return { state, totals };
  };
  let stage: Failure = "configuration";
  try {
    if (!/^[0-9a-f]{64}$/.test(inputs.key)) return finish("configuration");
    stage = "relay";
    const info = await discover(inputs.send);
    const { version, requires_nip_fi } = info;
    if (
      state.relay &&
      (version !== state.relay.version || requires_nip_fi !== state.relay.requires_nip_fi)
    ) {
      requests.push({
        key: `buzz:relay:${startedAt}`,
        template: "buzz.relay_changed",
        params: { version, federated: requires_nip_fi ? "required" : "optional" },
      });
    }
    state.relay = { version, requires_nip_fi };
    if (requires_nip_fi) return finish("federated_identity");
    stage = "catalog";
    const catalog = parseBuzzChannelSnapshot(await inputs.catalog());
    const next: Record<string, number> = {};
    stage = "relay";
    const client = relayClient(inputs.key, info, inputs.send);
    for (const { channel, enabled } of catalog.channels) {
      if (!enabled) continue;
      const metadata = await client.metadata(channel);
      let denied = false;
      const result = await collectBuzzChannel({
        channel,
        relayOrigin: RELAY,
        catalog,
        metadata,
        startedAt,
        cursor: state.cursors[channel] ?? 0,
        append: inputs.append,
        async *pages(filter) {
          try {
            yield* client.pages(filter);
          } catch (error) {
            denied = error instanceof RelayAuthError;
            throw error;
          }
        },
      });
      if (!result.ok) {
        if (denied) return finish("auth");
        if (result.reason === "ledger_failed") return finish("ledger");
        return finish(result.reason === "relay_failed" ? "relay" : "channel");
      }
      next[channel] = result.cursor;
      totals.appended += result.appended;
      totals.duplicate += result.duplicate;
      for (const [reason, count] of Object.entries(result.refused))
        totals.refused[reason] = (totals.refused[reason] ?? 0) + count;
    }
    state.cursors = next;
    return finish(null);
  } catch (error) {
    return finish(error instanceof RelayAuthError ? "auth" : stage);
  }
}
