import type { ActivityEvent, FleetMachine, FleetReport } from "@zs-home/shared-contracts";
import type { CollectorConfig } from "./config.js";
import { baselineBefore, continuity, cursorOf, type Cursor } from "./continuity.js";
import { cleanName, iso, machineAlertEvent } from "./events.js";
import {
  SHAPE_CHANGED,
  parseAlerts,
  parseHealth,
  parseMetrics,
  type AlertsRead,
  type MetricsUnit,
  type ShapeChanged,
  type UnitKind,
} from "./sparkdash.js";

export type HeldCode = "collector_gap" | "sparkdash_restarted";
export type PresentCode = "version_changed" | "events_backlog" | "queue_full";

/**
 * What the Collector keeps between polls, on its own host. The queue of
 * undelivered events and the Reachability Check counters are the runtime's.
 */
export interface CollectorState {
  /** The newest history entry turned into events. */
  cursor: Cursor | null;
  /** Mapped alerts from the last enabled poll, updated by queued transitions while disabled. */
  active: { key: string; unitId?: string; startsAt: number }[];
  /** `collector_gap` and `sparkdash_restarted`, kept until a `2xx` answers a report that carried them. */
  held: { code: HeldCode; since: string }[];
  /** Since when each present condition has held. */
  present: Partial<Record<PresentCode, string>>;
  /** The last time each Machine answered, in ms. */
  lastSeen: Record<string, number>;
  /** The last cleaned name of each sparkDash Machine. */
  names: Record<string, string>;
  /** The last kind sparkDash gave each Machine. */
  kinds: Record<string, UnitKind>;
}

export function initialState(): CollectorState {
  return {
    cursor: null,
    active: [],
    held: [],
    present: {},
    lastSeen: {},
    names: {},
    kinds: {},
  };
}

/** One response, or `unreachable` when no response came. */
export type HttpRead = { status: number; body: string } | "unreachable";

export interface SparkdashRead {
  health: HttpRead;
  metrics: HttpRead;
  alerts: HttpRead;
}

/** A Reachability Check result, from the runtime. */
export interface ReachabilityReading {
  state: "up" | "down" | "unknown";
  /** The last successful Check, in ms. */
  lastSeenAt: number | null;
}

export interface PollInput {
  config: CollectorConfig;
  state: CollectorState;
  read: SparkdashRead;
  reachability?: ReadonlyMap<string, ReachabilityReading>;
  /** The poll's time, in ms. The core has no clock of its own. */
  now: number;
  /** How many more events the queue holds. */
  queueRoom: number;
}

// The local snapshot shows freshness. Fleet Reports carry the observed state.
type SnapshotMachine =
  FleetMachine | (Omit<FleetMachine, "state"> & { state: "stale"; observedState: "up" | "down" });

const FLEET_FRESH_MS = 2 * 60_000;

export interface Snapshot {
  sparkdash: FleetReport["sparkdash"];
  machines: SnapshotMachine[];
}

export interface PollResult {
  /** Save only after `events` are on the queue: the cursor already counts them. */
  state: CollectorState;
  snapshot: Snapshot;
  /** New events, oldest first. */
  events: ActivityEvent[];
}

type SparkdashState = FleetReport["sparkdash"]["state"];

/**
 * A machine-keyed lookup that sees only the record's own entries: a valid
 * machineId such as `constructor` must never read Object's prototype.
 */
function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}
const MAX_FIRING = 32;

/** A held diagnostic keeps its first `since` until a report that carries it is delivered. */
export function addHeld(
  held: CollectorState["held"],
  code: HeldCode,
  since: string,
): CollectorState["held"] {
  return held.some((d) => d.code === code) ? held : [...held, { code, since }];
}

/** A present condition's `since`: kept while it holds, dropped when it stops. */
export function setPresent(
  present: CollectorState["present"],
  code: PresentCode,
  on: boolean,
  now: string,
): CollectorState["present"] {
  const next = { ...present };
  if (on) next[code] ??= now;
  else delete next[code];
  return next;
}

type Reads = {
  state: SparkdashState;
  version: string | null;
} & (
  | { alerts: AlertsRead; metrics: Map<string, MetricsUnit> | undefined }
  | { alerts: undefined; metrics: undefined }
);

function readAll(read: SparkdashRead): Reads {
  const { health, metrics, alerts } = read;
  if (health === "unreachable" || metrics === "unreachable" || alerts === "unreachable") {
    return { state: "unreachable", version: null, metrics: undefined, alerts: undefined };
  }
  const h = health.status === 200 ? parseHealth(health.body) : SHAPE_CHANGED;
  const version = h === SHAPE_CHANGED ? null : h.version;
  // sparkDash answers 404 while its Prometheus setting is off.
  const m =
    metrics.status === 404
      ? undefined
      : metrics.status === 200
        ? parseMetrics(metrics.body)
        : SHAPE_CHANGED;
  const a = alerts.status === 200 ? parseAlerts(alerts.body) : SHAPE_CHANGED;
  if (h === SHAPE_CHANGED || m === SHAPE_CHANGED || a === SHAPE_CHANGED) {
    // The Collector maps nothing from a response that does not match its schema.
    return { state: "shape_changed", version, metrics: undefined, alerts: undefined };
  }
  if (m === undefined) return { state: "metrics_off", version, metrics: undefined, alerts: a };
  return { state: a.enabled ? "ok" : "alerts_off", version, metrics: m, alerts: a };
}

function machineName(names: CollectorState["names"], machineId: string): string {
  return own(names, machineId) ?? cleanName(undefined, machineId);
}

interface History {
  events: ActivityEvent[];
  cursor: Cursor | null;
  held: CollectorState["held"];
  active: CollectorState["active"];
}

/** Steps 4 to 6 of each poll: continuity, events oldest first, and active alerts that vanished. */
function history(
  alerts: AlertsRead,
  input: PollInput,
  machineOf: (unitId: string) => string | undefined,
  names: CollectorState["names"],
  version: string | null,
): History | ShapeChanged {
  const { state } = input;
  // Recheck continuity against the same cursor and active alerts once there is room.
  if (input.queueRoom <= 0) {
    return { events: [], cursor: state.cursor, held: state.held, active: state.active };
  }
  const nowIso = iso(input.now);
  let held = state.held;
  const flow = continuity(state.cursor, alerts.recent);
  if (flow.kind === "gap") held = addHeld(held, "collector_gap", nowIso);
  if (flow.kind === "restart") {
    held = addHeld(held, "sparkdash_restarted", nowIso);
    if (flow.gap) held = addHeld(held, "collector_gap", nowIso);
  }
  const events: ActivityEvent[] = [];
  // On a first poll or after a restart, the old cursor names nothing: follow
  // the history from just before its oldest entry until an entry is queued.
  const fresh = flow.kind === "first" || flow.kind === "restart";
  let cursor = fresh ? baselineBefore(alerts.recent[0]?.id ?? 1) : state.cursor;
  // While evaluation is off, only processed history can change the last known firing set.
  let active = alerts.enabled
    ? alerts.active
        .filter((a) => machineOf(a.unitId) !== undefined)
        .map(({ key, unitId, startsAt }) => ({ key, unitId, startsAt }))
    : [...state.active];
  for (const entry of flow.entries) {
    if (events.length >= input.queueRoom) break;
    const machineId = machineOf(entry.unitId);
    if (machineId !== undefined) {
      const event = machineAlertEvent({
        source: "sparkdash",
        kind: entry.status === "firing" ? "machine.alert_fired" : "machine.alert_cleared",
        machineId,
        name: machineName(names, machineId),
        rule: entry.ruleId,
        severity: entry.severity,
        startsAt: entry.startsAt,
        at: entry.at,
        sparkdashVersion: version,
        frontDoorOrigin: input.config.frontDoorOrigin,
        collectedAt: input.now,
      });
      if (event === undefined) return SHAPE_CHANGED;
      events.push(event);
      if (!alerts.enabled) {
        const { key, unitId, startsAt } = entry;
        if (entry.status === "resolved") {
          active = active.filter((a) => a.key !== key || a.startsAt !== startsAt);
        } else if (!active.some((a) => a.key === key && a.startsAt === startsAt)) {
          active.push({ key, unitId, startsAt });
        }
      }
    }
    // A unit with no mapping is not reported, but its entries are passed.
    cursor = cursorOf(entry);
  }
  if (!alerts.enabled) return { events, cursor, held, active };
  for (const was of state.active) {
    let unitId = was.unitId;
    if (unitId === undefined) {
      // Older state files only stored the composite key.
      const sep = was.key.lastIndexOf(":");
      if (sep < 0) continue;
      unitId = was.key.slice(0, sep);
    }
    if (machineOf(unitId) === undefined) continue;
    const still = active.some((a) => a.key === was.key && a.startsAt === was.startsAt);
    const cleared = alerts.recent.some(
      (e) => e.status === "resolved" && e.key === was.key && e.startsAt === was.startsAt,
    );
    if (!still && !cleared) held = addHeld(held, "collector_gap", nowIso);
  }
  return { events, cursor, held, active };
}

/**
 * One poll (fleet monitoring spec, "Each poll"): sparkDash's three responses
 * and the Reachability Checks in; the next state, the snapshot and the new
 * events out. Pure: no network, no files, no clock.
 */
export function poll(input: PollInput): PollResult {
  const { config, now } = input;
  const nowIso = iso(now);
  const reads = readAll(input.read);
  const state = { ...input.state };
  // Event subjects need the new names, but history can still reject the poll.
  const metrics = {
    lastSeen: { ...input.state.lastSeen },
    names: { ...input.state.names },
    kinds: { ...input.state.kinds },
  };
  const unitToMachine = new Map<string, string>();
  for (const m of config.machines) {
    if (!("sparkdashUnit" in m)) continue;
    unitToMachine.set(m.sparkdashUnit, m.machineId);
    const unit = reads.metrics?.get(m.sparkdashUnit);
    if (!unit) continue;
    metrics.names[m.machineId] = cleanName(unit.name, m.machineId);
    metrics.kinds[m.machineId] = unit.kind;
    // The parser already chose the newest success within this poll. Clocks can step back.
    const seen = unit.lastSuccessMs;
    if (seen !== undefined) metrics.lastSeen[m.machineId] = seen;
  }

  let sparkdashState = reads.state;
  let events: ActivityEvent[] = [];
  if (reads.alerts) {
    const built = history(
      reads.alerts,
      input,
      (unitId) => unitToMachine.get(unitId),
      metrics.names,
      reads.version,
    );
    if (built === SHAPE_CHANGED) {
      sparkdashState = "shape_changed";
    } else {
      Object.assign(state, metrics);
      events = built.events;
      state.cursor = built.cursor;
      state.held = built.held;
      state.active = built.active;
    }
  }
  // Full when this poll's events take the last of the room, whatever sparkDash answered.
  state.present = setPresent(state.present, "queue_full", events.length >= input.queueRoom, nowIso);

  // The snapshot: while sparkDash is not read, or not trusted, every sparkDash Machine is unknown.
  const machinesRead = sparkdashState === "ok" || sparkdashState === "alerts_off";
  const alertsRead = sparkdashState === "ok" || sparkdashState === "metrics_off";
  const firing = (unitId: string): FleetMachine["firing"] =>
    alertsRead && reads.alerts
      ? reads.alerts.active
          .filter((a) => a.unitId === unitId)
          .slice(0, MAX_FIRING)
          .map((a) => ({ rule: a.ruleId, severity: a.severity, since: iso(a.startsAt) }))
      : [];
  const machines = config.machines.map((m): SnapshotMachine => {
    if ("sparkdashUnit" in m) {
      const unit = machinesRead ? reads.metrics?.get(m.sparkdashUnit) : undefined;
      const seen = own(state.lastSeen, m.machineId);
      const machine: FleetMachine = {
        machineId: m.machineId,
        name: machineName(state.names, m.machineId),
        // Until sparkDash has described a unit, the generic kind.
        kind: own(state.kinds, m.machineId) ?? "host",
        source: "sparkdash",
        state: unit ? (unit.up ? "up" : "down") : "unknown",
        lastSeenAt: seen === undefined ? null : iso(seen),
        firing: firing(m.sparkdashUnit),
      };
      if (machine.state !== "unknown" && seen !== undefined && now - seen > FLEET_FRESH_MS) {
        return { ...machine, state: "stale", observedState: machine.state };
      }
      return machine;
    }
    const reading = input.reachability?.get(m.machineId);
    return {
      machineId: m.machineId,
      name: cleanName(m.name, m.machineId),
      kind: "ssh",
      source: "reachability",
      state: reading?.state ?? "unknown",
      lastSeenAt: reading?.lastSeenAt == null ? null : iso(reading.lastSeenAt),
      firing: [],
    };
  });

  // A release other than the pinned one; unknown while health is not read.
  if (reads.version !== null) {
    state.present = setPresent(
      state.present,
      "version_changed",
      reads.version !== config.pinnedVersion,
      nowIso,
    );
  }

  return {
    state,
    snapshot: {
      sparkdash: {
        state: sparkdashState,
        version: reads.version,
        pinnedVersion: config.pinnedVersion,
      },
      machines,
    },
    events,
  };
}
