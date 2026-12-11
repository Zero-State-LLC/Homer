import { expect, it } from "vitest";
import {
  applyCuratorAlerts,
  emptyAlertState,
  dueAlerts,
  markDelivered,
  HOMER_ALERT_TEMPLATES as templates,
  type CuratorSlot,
} from "../src/index.js";

const now = Date.parse("2026-11-05T14:00:00Z");
const slot = (utc: string, completed: boolean | null = false): CuratorSlot => {
  const scheduledAt = Date.parse(utc);
  return { scheduledAt, deadline: scheduledAt + 1800000, completed };
};
const first = slot("2026-11-01T08:30:00Z");
const second = slot("2026-11-04T09:30:00Z");
const due = (slots: CuratorSlot[]) =>
  dueAlerts(applyCuratorAlerts(emptyAlertState(), "online", slots, now), templates, now);

it("counts scheduled Pacific nights, including nonconsecutive dates, once per night", () => {
  expect(due([first])).toEqual([]);
  expect(due([first, first, slot("2026-11-01T09:30:00Z")])).toEqual([]);
  expect(due([second, first]).map((d) => d.key)).toEqual(["curator:missed"]);
  expect(due([first, second, { ...second, completed: true }])).toEqual([]);
  expect(due([first, second, { ...second, completed: null }])).toEqual([]);
});
it("waits until the last deadline and ignores future slots", () => {
  const pending = { ...second, scheduledAt: now - 1, deadline: now + 1 };
  expect(due([first, pending])).toEqual([]);
  expect(due([first, { ...pending, deadline: now }])).toHaveLength(1);
  expect(due([first, second, slot("2026-11-06T09:30:00Z")])).toHaveLength(1);
});
it("keeps host and run evidence independent, holds unknowns and reports recovery only once", () => {
  let state = applyCuratorAlerts(emptyAlertState(), "offline", [first, second], now);
  const raised = dueAlerts(state, templates, now);
  expect(raised.map((x) => x.key).sort()).toEqual(["curator:host", "curator:missed"]);
  for (const d of raised) state = markDelivered(state, d.key, d.content, now);
  state = applyCuratorAlerts(state, "offline", [first, second], now + 1);
  expect(dueAlerts(state, templates, now + 1)).toEqual([]);
  state = applyCuratorAlerts(state, "unknown", [], now + 2);
  expect(dueAlerts(state, templates, now + 2)).toEqual([]);
  state = applyCuratorAlerts(state, "online", [{ ...second, completed: null }], now + 3);
  const recovery = dueAlerts(state, templates, now + 3);
  expect(recovery.map((d) => d.key)).toEqual(["curator:host"]);
  state = markDelivered(state, recovery[0]!.key, recovery[0]!.content, now + 3);
  state = applyCuratorAlerts(state, "unknown", [{ ...second, completed: true }], now + 4);
  const cleared = dueAlerts(state, templates, now + 4);
  expect(cleared.map((d) => d.key)).toEqual(["curator:missed"]);
  expect(cleared[0]!.content).toContain("#missed-runs");
});
it("rejects invalid timing instead of treating it as a recovery", () => {
  expect(() => due([{ ...first, deadline: first.scheduledAt - 1 }])).toThrow();
  expect(() => due([{ ...first, scheduledAt: NaN }])).toThrow("invalid_curator_time");
  expect(() => due([slot("2026-11-06T09:30:00Z", true)])).toThrow("future_curator_completion");
});

it("does not declare a night missed before a second scheduled opportunity", () => {
  const early = slot("2026-11-05T09:00:00Z");
  const late = slot("2026-11-05T15:00:00Z");
  expect(due([first, early, late])).toEqual([]);
  expect(due([late, early, first])).toEqual([]);
});

it("an offline host alone raises an alert even without schedule evidence", () => {
  const state = applyCuratorAlerts(emptyAlertState(), "offline", [], now);
  expect(dueAlerts(state, templates, now).map((d) => d.key)).toEqual(["curator:host"]);
});
