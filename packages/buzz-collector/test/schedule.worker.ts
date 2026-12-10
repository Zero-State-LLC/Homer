import { env } from "cloudflare:workers";
import { abortAllDurableObjects, createScheduledController } from "cloudflare:test";
import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex } from "@noble/curves/utils.js";
import { expect, it, vi, afterEach } from "vitest";
import type { BuzzChannelCatalogObject } from "../../catalog-worker/src/buzz-store.js";
import type { EventLedgerObject } from "@zs-home/event-ledger/worker";
import worker, { type BuzzCollection } from "../src/worker.js";
import { sweep, freshness, type RunInputs } from "../src/schedule.js";
import { PAGE_SIZE, relayClient, type Transport } from "../src/relay.js";
import {
  channel,
  catalog,
  start,
  info,
  metadata,
  message,
  reply,
  signed,
} from "./relay-fixture.js";

const key = bytesToHex(schnorr.keygen().secretKey);
const inputs: RunInputs = {
  key,
  catalog: () => Promise.resolve(catalog),
  append: () => Promise.resolve({ outcome: "appended" }),
  send: () => reply(info),
};
function exchange(...responses: unknown[]) {
  return vi.fn(() => reply(responses.shift()));
}
afterEach(() => {
  vi.unstubAllGlobals();
});

it("runs through the Worker bindings, survives eviction and deduplicates overlap", async () => {
  const bindings = env as unknown as {
    BUZZ_COLLECTION: DurableObjectNamespace<BuzzCollection>;
    BUZZ_CHANNELS: DurableObjectNamespace<BuzzChannelCatalogObject>;
    EVENT_LEDGER: DurableObjectNamespace<EventLedgerObject>;
  };
  const ns = bindings.BUZZ_COLLECTION;
  const get = () => ns.get(ns.idFromName("buzz-collection"));
  const channels = bindings.BUZZ_CHANNELS;
  await channels.get(channels.idFromName("test")).replace(0, catalog, "a".repeat(64));
  const send = exchange(info, [metadata], [message], info, [metadata], [message]);
  vi.stubGlobal("fetch", send);
  expect(worker.fetch().status).toBe(404);
  const tick = createScheduledController({ scheduledTime: start * 1000, cron: "*/5 * * * *" });
  const active = env as unknown as Parameters<typeof worker.scheduled>[1];
  await worker.scheduled(tick, { ...active, BUZZ_COLLECTION_ENABLED: "false" });
  expect(send).not.toHaveBeenCalled();
  await worker.scheduled(tick, active);
  await abortAllDurableObjects();
  expect((await get().status()).lastSuccess).toBe(start);
  expect(await get().collect(start * 1000)).toBe("superseded");
  expect(await get().collect((start + 300) * 1000)).toBe("collected");
  expect(send).toHaveBeenCalledTimes(6);
  expect(await get().status()).toMatchObject({ lastSuccess: start + 300 });
  const ledger = bindings.EVENT_LEDGER;
  expect(await ledger.get(ledger.idFromName("event-ledger")).head()).toMatchObject({ sequence: 1 });
});

it("holds every cursor and alerts on authentication loss, then recovers", async () => {
  const first = await sweep(undefined, start, {
    ...inputs,
    send: exchange(info, [metadata], [message]),
  });
  expect(first.state.cursors[channel]).toBe(start - 1);
  expect(freshness(first.state, start + 899)).toBe("fresh");
  expect(freshness(first.state, start + 900)).toBe("stale");
  const send = vi
    .fn<Transport>()
    .mockResolvedValueOnce(Response.json(info))
    .mockResolvedValueOnce(Response.json([metadata]))
    .mockResolvedValueOnce(Response.json("secret", { status: 401 }));
  const failed = await sweep(first.state, start + 300, { ...inputs, send });
  expect(failed.state).toMatchObject({
    failure: "auth",
    lastSuccess: start,
    cursors: first.state.cursors,
  });
  expect(freshness(failed.state, start + 300)).toBe("stale");
  expect(failed.state.alerts.records["buzz:collection"]?.params).toEqual({ code: "auth" });
  expect(JSON.stringify(failed)).not.toContain("secret");
  const recovered = await sweep(failed.state, start + 600, {
    ...inputs,
    send: exchange(info, [metadata], []),
  });
  expect(recovered.state).toMatchObject({
    failure: null,
    lastSuccess: start + 600,
    cursors: first.state.cursors,
  });
});

it("detects NIP-11 drift and fails closed before querying if federation becomes mandatory", async () => {
  const first = await sweep(undefined, start, { ...inputs, send: exchange(info, [metadata], []) });
  const send = exchange({ ...info, version: "0.4.0", requires_nip_fi: true });
  const changed = await sweep(first.state, start + 300, { ...inputs, send });
  expect(send).toHaveBeenCalledTimes(1);
  expect(changed.state.failure).toBe("federated_identity");
  expect(changed.state.alerts.records["buzz:relay:" + (start + 300)]?.params).toEqual({
    version: "0.4.0",
    federated: "required",
  });
});

it("never reads messages for hidden, forged or mismatched channel metadata", async () => {
  for (const event of [
    signed(39000, [["d", channel], ["hidden"]]),
    { ...metadata, tags: [["d", "edited"]] },
    signed(39000, [["d", channel]], start, schnorr.keygen()),
    signed(39000, [["d", "other"]]),
  ]) {
    const send = exchange(info, [event]);
    const result = await sweep(undefined, start, { ...inputs, send });
    expect(result.state.failure).not.toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  }
});

it("holds freshness on a missing key, bad catalog, truncated page, outage or ledger conflict", async () => {
  for (const run of [
    { key: "" },
    { catalog: () => Promise.resolve(null) },
    { send: exchange(info, [metadata], {}) },
    { send: () => Promise.reject(new Error("private")) },
    {
      send: exchange(info, [metadata], [message]),
      append: () => Promise.resolve({ outcome: "conflict" as const }),
    },
  ]) {
    const result = await sweep(undefined, start, { ...inputs, ...run });
    expect(result.state.lastSuccess).toBeNull();
    expect(result.state.cursors).toEqual({});
    expect(JSON.stringify(result)).not.toContain("private");
  }
});

it("uses the composite page cursor and stops a non-progressing relay", async () => {
  const page = Array.from({ length: PAGE_SIZE }, (_, n) => ({
    created_at: start,
    id: n.toString(16).padStart(64, "0"),
  }));
  const send = vi.fn<Transport>(() => reply(page));
  const pages = relayClient(key, info, send).pages({ kinds: [9], "#h": [channel], since: 0 });
  expect((await pages.next()).value).toEqual(page);
  await expect(pages.next()).rejects.toThrow("invalid_relay_cursor");
  expect(await send.mock.calls[1]![0].json()).toEqual([
    expect.objectContaining({ until: start, before_id: page.at(-1)!.id }),
  ]);
});
