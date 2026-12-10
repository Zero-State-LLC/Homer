import type { ActivityEvent } from "@zs-home/shared-contracts/workers";
import { channelAdmission, parseBuzzChannelSnapshot, type ChannelAdmission } from "./catalog.js";
import { CHANNEL_MESSAGE_KIND, mapBuzzEvent, validContext, type BuzzRefusal } from "./mapping.js";

const OVERLAP_SECONDS = 10 * 60;
const LAST_UTC_SECOND = Date.parse("9999-12-31T23:59:59Z") / 1000;

export interface BuzzChannelRun {
  readonly channel: string;
  readonly relayOrigin: string;
  /** Unix seconds. Use zero on the first run. */
  readonly cursor: number;
  readonly startedAt: number;
  /** Fresh reviewed catalog and authenticated relay metadata for this run. */
  readonly catalog: unknown;
  readonly metadata: unknown;
  /** The transport must throw on incomplete pagination, including authentication failure. */
  pages(filter: { kinds: [9]; "#h": [string]; since: number }): AsyncIterable<readonly unknown[]>;
  append(
    event: ActivityEvent,
  ): Promise<{ outcome: "appended" | "duplicate" | "refused" | "conflict" }>;
}

type Failure =
  | Exclude<ChannelAdmission, { admitted: true }>["reason"]
  | "invalid_context"
  | "invalid_catalog"
  | "relay_failed"
  | "ledger_failed";
type ChannelResult =
  | { ok: false; cursor: number; reason: Failure }
  | {
      ok: true;
      cursor: number;
      appended: number;
      duplicate: number;
      refused: Partial<Record<BuzzRefusal, number>>;
    };

/**
 * Collect one allowlisted channel. Only persist the returned cursor on success.
 * Relay pages can arrive newest first, so even a late failure must replay the
 * whole interval. Already committed entries come back as Duplicates.
 */
export async function collectBuzzChannel(run: BuzzChannelRun): Promise<ChannelResult> {
  const { cursor, startedAt, channel, relayOrigin } = run;
  const fail = (reason: Failure): ChannelResult => ({ ok: false, cursor, reason });
  if (
    !Number.isSafeInteger(cursor) ||
    cursor < 0 ||
    !Number.isSafeInteger(startedAt) ||
    startedAt < cursor ||
    startedAt > LAST_UTC_SECOND
  )
    return fail("invalid_context");
  const context = { channel, relayOrigin, collectedAt: new Date(startedAt * 1000).toISOString() };
  if (!validContext(context)) return fail("invalid_context");
  try {
    const admission = channelAdmission(
      parseBuzzChannelSnapshot(run.catalog),
      channel,
      run.metadata,
    );
    if (!admission.admitted) return fail(admission.reason);
  } catch {
    return fail("invalid_catalog");
  }
  let next = cursor;
  const counts = { appended: 0, duplicate: 0 };
  const refused: Partial<Record<BuzzRefusal, number>> = {};
  try {
    const pages = run.pages({
      kinds: [CHANNEL_MESSAGE_KIND],
      "#h": [channel],
      since: Math.max(0, cursor - OVERLAP_SECONDS),
    });
    for await (const page of pages) {
      if (!Array.isArray(page)) return fail("relay_failed");
      for (const raw of page) {
        const result = mapBuzzEvent(raw, context);
        if (result.outcome === "refused") {
          refused[result.reason] = (refused[result.reason] ?? 0) + 1;
          continue;
        }
        try {
          const { outcome } = await run.append(result.event);
          if (outcome !== "appended" && outcome !== "duplicate") return fail("ledger_failed");
          counts[outcome]++;
        } catch {
          return fail("ledger_failed");
        }
        next = Math.max(next, Math.min(startedAt, Date.parse(result.event.occurredAt) / 1000));
      }
    }
  } catch {
    return fail("relay_failed");
  }
  return { ok: true, cursor: next, ...counts, refused };
}
