export { projectReplaySnapshot } from "./replay.js";
export { orderBatchReceipts } from "./batch.js";
export { createWorkRouter, type WorkRouter, type RouterLimits } from "./router.js";
import {
  ROUTING_TECHNICAL_ID,
  ROUTING_VERSION,
  ROUTING_MODEL_ID,
  ROUTING_HARNESS_PROVIDERS,
  ROUTING_PROVIDERS,
  type RoutingDescription,
  type RoutingRequest,
  type DescriptionEvidence,
} from "@zs-home/shared-contracts/work-routing";

function plain(value: unknown): value is object {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function own(value: object, name: string): unknown {
  const d = Object.getOwnPropertyDescriptor(value, name);
  return d?.enumerable && "value" in d ? d.value : undefined;
}

/** Copy only the four routed fields. Raw Work Requests may carry attribution and prose. */
export function projectWorkRequest(raw: unknown): RoutingRequest {
  try {
    if (!plain(raw)) return {};
    const contract = own(raw, "contract"),
      requestId = own(raw, "requestId"),
      repository = own(raw, "repository"),
      riskTier = own(raw, "riskTier");
    return {
      ...(contract === "home.work-request/v1" && { contract }),
      ...(typeof requestId === "string" &&
        /^WR-\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,48}$/.test(requestId) && { requestId }),
      ...(typeof repository === "string" &&
        /^Zero-State-LLC\/[A-Za-z0-9._-]+$/.test(repository) && { repository }),
      ...((riskTier === "low" || riskTier === "medium" || riskTier === "high") && { riskTier }),
    };
  } catch {
    return {};
  }
}

function readEvidence(raw: unknown): DescriptionEvidence | null {
  if (!plain(raw) || Reflect.ownKeys(raw).length !== 4) return null;
  const observedAtMs = own(raw, "observedAtMs"),
    credentialInventoryComplete = own(raw, "credentialInventoryComplete"),
    harnessInventoryComplete = own(raw, "harnessInventoryComplete"),
    localModelInventoryComplete = own(raw, "localModelInventoryComplete");
  if (
    typeof observedAtMs !== "number" ||
    !Number.isSafeInteger(observedAtMs) ||
    observedAtMs < 0 ||
    typeof credentialInventoryComplete !== "boolean" ||
    typeof harnessInventoryComplete !== "boolean" ||
    typeof localModelInventoryComplete !== "boolean"
  )
    return null;
  return {
    observedAtMs,
    credentialInventoryComplete,
    harnessInventoryComplete,
    localModelInventoryComplete,
  };
}

function elements(value: unknown): unknown[] | null {
  if (!Array.isArray(value)) return null;
  const result: unknown[] = [];
  // Walk present descriptors to avoid invoking accessors or iterating sparse lengths.
  for (const name of Object.getOwnPropertyNames(value)) {
    if (name === "length") continue;
    if (!/^(0|[1-9]\d*)$/.test(name) || Number(name) >= value.length) return null;
    const item = own(value, name);
    if (item === undefined) return null;
    result.push(item);
  }
  return result.length === value.length ? result : null;
}

function loopback(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    !url.username &&
    !url.password
  );
}

function projectModels(raw: unknown, complete: boolean): RoutingDescription["localModels"] {
  const endpoints = elements(raw);
  const ids = new Set<string>();
  for (const entry of endpoints ?? []) {
    if (!plain(entry)) continue;
    const url = own(entry, "url");
    if (typeof url !== "string" || !loopback(url)) continue;
    const models = elements(own(entry, "models"));
    for (const id of models ?? []) {
      if (typeof id === "string" && ROUTING_MODEL_ID.test(id)) ids.add(id);
    }
  }
  return { complete, modelIds: [...ids].sort() };
}

/** Project raw adapter observations to catalog keys. Missing evidence stays unknown. */
export function projectHostDescription(raw: unknown, evidence: unknown): RoutingDescription | null {
  try {
    if (!plain(raw)) return null;
    const facts = readEvidence(evidence),
      hostId = own(raw, "hostId");
    if (!facts || typeof hostId !== "string" || !ROUTING_TECHNICAL_ID.test(hostId)) return null;
    const container = own(raw, "container");
    const harnessMap = own(raw, "harnesses");
    const harnesses = Object.keys(ROUTING_HARNESS_PROVIDERS)
      .sort()
      .map((harnessId) => {
        const observed = plain(harnessMap) ? own(harnessMap, harnessId) : undefined;
        if (typeof observed === "string" && ROUTING_VERSION.test(observed))
          return { harnessId, installed: true, version: observed };
        const absent =
          plain(harnessMap) &&
          !Object.hasOwn(harnessMap, harnessId) &&
          facts.harnessInventoryComplete;
        return { harnessId, installed: absent ? false : null, version: null };
      });
    const names = elements(own(raw, "credentials"));
    const complete =
      facts.credentialInventoryComplete && !!names && names.every((n) => typeof n === "string");
    const credentials = Object.values(ROUTING_PROVIDERS)
      .map((p) => p.credential)
      .filter((n) => n !== null)
      .sort()
      .map((name) => ({
        name,
        available: names?.includes(name) ? true : complete ? false : null,
      }));
    return {
      hostId,
      observedAtMs: facts.observedAtMs,
      containerRuntime: plain(container) ? true : null,
      restrictsEgress: plain(container) && own(container, "egressAllowlist") === true ? true : null,
      harnesses,
      credentials,
      localModels: projectModels(own(raw, "localEndpoints"), facts.localModelInventoryComplete),
    };
  } catch {
    return null;
  }
}
