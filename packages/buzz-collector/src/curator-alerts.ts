import { applyAlerts, type AlertRequest, type AlertState } from "./alerts.js";
import { HOMER_ALERT_TEMPLATES } from "./alert-templates.js";

/** A scheduled opportunity from the host's actual profile history, in Unix milliseconds.
 * true means an observed run_completed receipt, including a reported failure.
 * false means complete history with no receipt. null means incomplete evidence.
 * Exclude manual runs and qualification dry runs. */
export interface CuratorSlot {
  readonly scheduledAt: number;
  readonly deadline: number;
  readonly completed: boolean | null;
}

const pacific = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
function instant(ms: number) {
  if (!Number.isSafeInteger(ms) || !Number.isFinite(new Date(ms).getTime()))
    throw new RangeError("invalid_curator_time");
}

/** Supply all scheduled slots covering at least the last two closed nights, or
 * the available prefix since activation. Pass no slots if the schedule is unknown.
 * Repeated local hours and retries count once. A night stays open until all
 * scheduled slots reach their deadlines, unless completion is already known. */
function missed(slots: readonly CuratorSlot[], now: number): boolean | null {
  const nights = new Map<string, { start: number; deadline: number; completed: boolean | null }>();
  for (const slot of slots) {
    const { scheduledAt, deadline, completed } = slot;
    instant(scheduledAt);
    instant(deadline);
    if (deadline < scheduledAt) throw new RangeError("invalid_curator_deadline");
    const day = pacific.format(scheduledAt);
    const night = nights.get(day) ?? { start: scheduledAt, deadline, completed: false };
    night.start = Math.min(night.start, scheduledAt);
    night.deadline = Math.max(night.deadline, deadline);
    if (scheduledAt > now && completed === true) throw new RangeError("future_curator_completion");
    if (completed === true) night.completed = true;
    else if (completed !== false && night.completed !== true) night.completed = null;
    nights.set(day, night);
  }
  const recent = [...nights.values()]
    .filter((n) => n.completed === true || n.deadline <= now)
    .sort((a, b) => b.start - a.start)
    .slice(0, 2);
  if (recent.some((n) => n.completed === true)) return false;
  return recent.length === 2 && recent.every((n) => n.completed === false) ? true : null;
}

/** Evaluate only the Curator monitor. Missing evidence must never announce recovery. */
export function applyCuratorAlerts(
  previous: AlertState,
  host: "online" | "offline" | "unknown",
  slots: readonly CuratorSlot[],
  now: number,
): AlertState {
  instant(now);
  const requests: AlertRequest[] = [];
  const hold: string[] = [];
  function condition(key: string, template: string, firing: boolean | null) {
    if (firing === null) hold.push(key);
    else if (firing) requests.push({ key, template, params: {} });
  }
  condition(
    "curator:host",
    "curator.host_offline",
    host === "offline" ? true : host === "online" ? false : null,
  );
  condition("curator:missed", "curator.missed_runs", missed(slots, now));
  const result = applyAlerts(previous, "curator:", requests, HOMER_ALERT_TEMPLATES, now, { hold });
  if (result.refused.length) throw new Error("invalid_curator_alert");
  return result.state;
}
