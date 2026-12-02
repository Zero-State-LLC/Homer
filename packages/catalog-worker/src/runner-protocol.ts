import { MACHINE_ID } from "@zs-home/shared-contracts/fleet";
import type { Report as ControllerReport } from "@zs-home/shared-contracts/runner-report";

export const MAX_RUNNER_BYTES = 64 * 1024;
/**
 * A machine in the runner fleet configuration. A monitored machine has only
 * these fields; it is watched by fleet monitoring and runs no CI runner.
 */
export interface ConfiguredMachine {
  id: string;
  alias: string;
  kind: "pc" | "mac" | "spark" | "jetson";
  os: "windows" | "linux" | "macos";
  architecture: "x64" | "arm64";
}
/** A machine that runs a CI runner, with its runner settings and desired mode. */
export interface RunnerMachine extends ConfiguredMachine {
  runnerId: number | null;
  repository: string;
  labels: string[];
  desiredState: "enabled" | "maintenance";
}
/**
 * Version 1 holds runner machines of kind `pc` or `mac` only. Version 2 adds
 * monitored machines and the `spark` and `jetson` kinds (ZER-113). Both are
 * read and accepted, so stored history and older clients keep working.
 */
export interface RunnerConfig {
  version: 1 | 2;
  revision: number;
  machines: (ConfiguredMachine | RunnerMachine)[];
}
export function emptyConfig(): RunnerConfig {
  return { version: 1, revision: 0, machines: [] };
}
export function isRunner(machine: ConfiguredMachine): machine is RunnerMachine {
  return Object.hasOwn(machine, "desiredState");
}
const MACHINE_KEYS = ["id", "alias", "kind", "os", "architecture"];
/** No machine may take this id: fleet Alert Keys use it for the Fleet Collector itself. */
export const RESERVED_MACHINE_ID = "collector";
const RUNNER_KEYS = [...MACHINE_KEYS, "runnerId", "repository", "labels", "desiredState"];
/** Which operating systems and architectures each kind admits. */
function kindFits(kind: unknown, os: unknown, architecture: unknown, version: 1 | 2): boolean {
  if (!["x64", "arm64"].includes(architecture as string)) return false;
  if (kind === "pc") return os === "windows" || os === "linux";
  if (kind === "mac") return os === "macos";
  // A DGX Spark and a Jetson are Linux on arm64; neither exists in version 1.
  if (kind === "spark" || kind === "jetson")
    return version === 2 && os === "linux" && architecture === "arm64";
  return false;
}
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("invalid_config");
  const record = value as Record<string, unknown>;
  if (Object.keys(record).length !== keys.length || keys.some((k) => !Object.hasOwn(record, k)))
    throw new Error("invalid_config");
  return record;
}
export function parseRunnerConfig(value: unknown): RunnerConfig {
  const v = object(value, ["version", "revision", "machines"]);
  if (
    (v.version !== 1 && v.version !== 2) ||
    !Number.isSafeInteger(v.revision) ||
    (v.revision as number) < 0 ||
    !Array.isArray(v.machines) ||
    v.machines.length > 50
  )
    throw new Error("invalid_config");
  const version: 1 | 2 = v.version === 2 ? 2 : 1;
  const ids = new Set<string>();
  const runnerIds = new Set<number>();
  const machines = (v.machines as unknown[]).map((value) => {
    // A monitored machine has the five machine fields and nothing else.
    const monitored =
      version === 2 &&
      !!value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === MACHINE_KEYS.length;
    const m = object(value, monitored ? MACHINE_KEYS : RUNNER_KEYS);
    if (
      typeof m.id !== "string" ||
      !MACHINE_ID.test(m.id) ||
      // Reserved: the Fleet Collector's own Alerts are `fleet:collector:*`.
      m.id === RESERVED_MACHINE_ID ||
      ids.has(m.id) ||
      typeof m.alias !== "string" ||
      m.alias.length < 1 ||
      m.alias.length > 80 ||
      m.alias.trim() !== m.alias ||
      [...m.alias].some(
        (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      ) ||
      !kindFits(m.kind, m.os, m.architecture, version)
    )
      throw new Error("invalid_config");
    ids.add(m.id);
    if (monitored) return m as unknown as ConfiguredMachine;
    if (
      !(m.runnerId === null || (Number.isSafeInteger(m.runnerId) && (m.runnerId as number) > 0)) ||
      typeof m.repository !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(m.repository) ||
      !Array.isArray(m.labels) ||
      m.labels.length > 20 ||
      m.labels.some((l) => typeof l !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(l)) ||
      new Set(m.labels.map((l) => (l as string).toLowerCase())).size !== m.labels.length ||
      !["enabled", "maintenance"].includes(m.desiredState as string)
    )
      throw new Error("invalid_config");
    if (m.runnerId !== null) {
      if (runnerIds.has(m.runnerId as number)) throw new Error("invalid_config");
      runnerIds.add(m.runnerId as number);
    }
    return m as unknown as RunnerMachine;
  });
  return { version, revision: v.revision as number, machines };
}
export interface ControllerBinding {
  revision: number;
  principalDigest: string;
  evidenceRef: string;
  enabled: boolean;
}
export function parseControllerBinding(value: unknown): ControllerBinding {
  const v = object(value, ["revision", "principalDigest", "evidenceRef", "enabled"]);
  if (
    !Number.isSafeInteger(v.revision) ||
    (v.revision as number) < 1 ||
    typeof v.principalDigest !== "string" ||
    !/^[a-f0-9]{64}$/.test(v.principalDigest) ||
    typeof v.evidenceRef !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9:/.#_-]{0,255}$/.test(v.evidenceRef) ||
    typeof v.enabled !== "boolean"
  )
    throw new Error("invalid_config");
  return v as unknown as ControllerBinding;
}
/**
 * Which Machines the Fleet Collector's principal may report on (fleet
 * monitoring spec, "Intake"). One binding for the fleet, revisioned and
 * audited like a controller's enrollment.
 */
export interface FleetCollectorBinding {
  revision: number;
  principalDigest: string;
  machineIds: string[];
  evidenceRef: string;
  enabled: boolean;
}
export function parseFleetCollectorBinding(value: unknown): FleetCollectorBinding {
  const v = object(value, ["revision", "principalDigest", "machineIds", "evidenceRef", "enabled"]);
  const ids: unknown[] = Array.isArray(v.machineIds) ? (v.machineIds as unknown[]) : [];
  if (
    !Number.isSafeInteger(v.revision) ||
    (v.revision as number) < 1 ||
    typeof v.principalDigest !== "string" ||
    !/^[a-f0-9]{64}$/.test(v.principalDigest) ||
    !Array.isArray(v.machineIds) ||
    ids.length > 64 ||
    ids.some((id) => typeof id !== "string" || !MACHINE_ID.test(id)) ||
    new Set(ids).size !== ids.length ||
    typeof v.evidenceRef !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9:/.#_-]{0,255}$/.test(v.evidenceRef) ||
    typeof v.enabled !== "boolean"
  )
    throw new Error("invalid_config");
  return v as unknown as FleetCollectorBinding;
}

export function parseControllerReport(value: unknown): ControllerReport {
  const v = object(value, [
    "reportId",
    "operationId",
    "revision",
    "observedAt",
    "listener",
    "job",
    "acceptingJobs",
  ]);
  if (
    typeof v.reportId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v.reportId) ||
    typeof v.operationId !== "string" ||
    !/^[a-z0-9][a-z0-9-]{0,63}:[1-9][0-9]*$/.test(v.operationId) ||
    !Number.isSafeInteger(v.revision) ||
    (v.revision as number) < 1 ||
    typeof v.observedAt !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v.observedAt) ||
    !Number.isFinite(Date.parse(v.observedAt)) ||
    new Date(v.observedAt).toISOString() !== v.observedAt ||
    !["running", "stopped", "unknown"].includes(v.listener as string) ||
    !["busy", "idle", "unknown"].includes(v.job as string) ||
    !(v.acceptingJobs === null || typeof v.acceptingJobs === "boolean")
  )
    throw new Error("invalid_config");
  // Return a plain validated report for storage and observation readback.
  return {
    reportId: v.reportId,
    operationId: v.operationId,
    revision: v.revision,
    observedAt: v.observedAt,
    listener: v.listener,
    job: v.job,
    acceptingJobs: v.acceptingJobs,
  } as ControllerReport;
}

export interface LifecycleRequest {
  action: "resume" | "drain" | "disconnect" | "revoke";
  configRevision: number;
  bindingRevision: number;
  operationRevision: number;
}
export function parseLifecycleRequest(value: unknown): LifecycleRequest {
  const v = object(value, ["action", "configRevision", "bindingRevision", "operationRevision"]);
  if (
    !["resume", "drain", "disconnect", "revoke"].includes(v.action as string) ||
    [v.configRevision, v.bindingRevision, v.operationRevision].some(
      (n) => !Number.isSafeInteger(n) || (n as number) < 0,
    )
  )
    throw new Error("invalid_config");
  return v as unknown as LifecycleRequest;
}
