import { openEventLedger, replayEffectiveHistory } from "@zs-home/event-ledger";
import { projectProjectTimeline } from "@zs-home/projections";
import { adminHeaders } from "./admin-headers.js";
import type { CalendarBindings } from "./calendar.js";
import { timelinePage, timelineStyle } from "./timeline-ui.js";

export const timelinePaths = new Set([
  "/v1/timeline",
  "/v1/workspace/timeline",
  "/v1/workspace/timeline.css",
]);

export interface TimelineFilters {
  projectId?: string;
  timeZone: string;
}

const defaultTimeZone = "America/Los_Angeles";

export function parseTimelineFilters(url: URL, requireProjectId: boolean): TimelineFilters {
  const params = url.searchParams;
  for (const key of params.keys()) {
    if (!["projectId", "timeZone"].includes(key) || params.getAll(key).length !== 1)
      throw new Error("invalid_timeline_filters");
  }
  const timeZone = params.get("timeZone") ?? defaultTimeZone;
  new Intl.DateTimeFormat("en", { timeZone });
  const projectId = params.get("projectId");
  if (projectId === null && !requireProjectId) return { timeZone };
  if (projectId === null || projectId.length > 128 || !/^project:[a-z0-9-]+$/.test(projectId))
    throw new Error("invalid_timeline_filters");
  return { projectId, timeZone };
}

export async function timelineResponse(
  url: URL,
  env: CalendarBindings,
  now: () => string = () => new Date().toISOString(),
): Promise<Response> {
  if (url.pathname === "/v1/workspace/timeline.css") return timelineStyle();
  const html = url.pathname === "/v1/workspace/timeline";
  const failure = (
    error: string,
    status: number,
    filters: TimelineFilters = { timeZone: defaultTimeZone },
  ) =>
    html
      ? timelinePage(filters, undefined, error, status)
      : new Response(JSON.stringify({ error }), {
          status,
          headers: adminHeaders("application/json"),
        });

  let filters: TimelineFilters;
  try {
    filters = parseTimelineFilters(url, !html);
  } catch {
    return failure("invalid_timeline_filters", 400);
  }
  if (filters.projectId === undefined) return timelinePage(filters);

  try {
    if (!env.EVENT_LEDGER) throw new Error("unavailable");
    const ledger = openEventLedger(env.EVENT_LEDGER);
    const head = await ledger.head();
    if (head && (!Number.isSafeInteger(head.sequence) || head.sequence < 1))
      throw new Error("invalid head");
    // Corrections can target any entry in the prefix, so a partial read cannot be projected.
    if (head && head.sequence > 2000) return failure("timeline_history_too_large", 413, filters);
    const events = replayEffectiveHistory(
      await ledger.readHistory({ throughSequence: head?.sequence ?? 0 }),
      head ?? undefined,
    );
    const timeline = projectProjectTimeline(events, { projectId: filters.projectId, asOf: now() });
    if (html) return timelinePage(filters, { timeline, head });
    const hasData =
      timeline.milestones.length > 0 ||
      timeline.blockers.length > 0 ||
      timeline.releaseGates.length > 0 ||
      timeline.warnings.length > 0;
    return new Response(
      JSON.stringify({ state: hasData ? "ready" : "empty", head, filters, timeline }),
      {
        headers: adminHeaders("application/json"),
      },
    );
  } catch {
    return failure("timeline_unavailable", 503, filters);
  }
}
