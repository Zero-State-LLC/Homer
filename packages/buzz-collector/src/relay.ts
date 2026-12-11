import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { isRecord } from "@zs-home/shared-contracts/workers";
import { createHash } from "node:crypto";
import { CHANNEL_METADATA_KIND } from "./catalog.js";
import { nostrEventId } from "./mapping.js";
import type { BuzzChannelRun } from "./collection.js";

// Never derive a signing target from catalog data, a redirect or relay-supplied text.
export const RELAY = "https://zer0state.communities.buzz.xyz";
const QUERY = RELAY + "/query";
const HEX = /^[0-9a-f]{64}$/;
export const PAGE_SIZE = 50;
export type RelayInfo = { version: string; requires_nip_fi: boolean; self: string };
export type Transport = (request: Request) => Promise<Response>;

export class RelayAuthError extends Error {}

async function read(response: Response, limit: number): Promise<unknown> {
  if (response.status === 401 || response.status === 403) throw new RelayAuthError();
  if (response.status !== 200 || !response.body) throw new Error("relay_unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      limit -= chunk.value.byteLength;
      if (limit < 0) throw new Error("relay_response_too_large");
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } finally {
    await reader.cancel();
  }
}

export async function discover(send: Transport): Promise<RelayInfo> {
  const response = await send(
    new Request(RELAY + "/info", {
      headers: { Accept: "application/nostr+json" },
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    }),
  );
  const info = await read(response, 256 * 1024);
  if (
    !isRecord(info) ||
    typeof info.version !== "string" ||
    !/^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/.test(info.version) ||
    typeof info.requires_nip_fi !== "boolean" ||
    typeof info.self !== "string" ||
    !HEX.test(info.self)
  )
    throw new Error("invalid_relay_info");
  return { version: info.version, requires_nip_fi: info.requires_nip_fi, self: info.self };
}

function authorization(body: string, secret: Uint8Array): string {
  const event = {
    kind: 27235,
    pubkey: bytesToHex(schnorr.getPublicKey(secret)),
    created_at: Math.floor(Date.now() / 1000),
    content: "",
    tags: [
      ["u", QUERY],
      ["method", "POST"],
      ["payload", createHash("sha256").update(body).digest("hex")],
      ["nonce", crypto.randomUUID()],
    ],
  };
  const id = nostrEventId(event);
  const sig = bytesToHex(schnorr.sign(hexToBytes(id), secret));
  return "Nostr " + btoa(JSON.stringify({ ...event, id, sig }));
}

// The relay signs kind 39000. A valid signature from a channel member is insufficient.
function verifiedMetadata(raw: unknown, author: string): unknown {
  if (
    !isRecord(raw) ||
    raw.kind !== CHANNEL_METADATA_KIND ||
    raw.pubkey !== author ||
    typeof raw.created_at !== "number" ||
    !Number.isSafeInteger(raw.created_at) ||
    raw.created_at < 0 ||
    typeof raw.content !== "string" ||
    !Array.isArray(raw.tags) ||
    !raw.tags.every(
      (tag: unknown) => Array.isArray(tag) && tag.every((v: unknown) => typeof v === "string"),
    ) ||
    typeof raw.sig !== "string" ||
    !/^[0-9a-f]{128}$/.test(raw.sig)
  )
    throw new Error("invalid_metadata");
  const id = nostrEventId({
    kind: raw.kind,
    pubkey: author,
    created_at: raw.created_at,
    content: raw.content,
    tags: raw.tags,
  });
  if (id !== raw.id || !schnorr.verify(hexToBytes(raw.sig), hexToBytes(id), hexToBytes(author)))
    throw new Error("invalid_metadata");
  return raw;
}

export function relayClient(key: string, info: RelayInfo, send: Transport) {
  if (info.requires_nip_fi || !HEX.test(key)) throw new RelayAuthError();
  const secret = hexToBytes(key);
  async function query(filter: object, limit: number): Promise<unknown[]> {
    const body = JSON.stringify([{ ...filter, limit }]);
    const response = await send(
      new Request(QUERY, {
        method: "POST",
        body,
        redirect: "manual",
        headers: { "Content-Type": "application/json", Authorization: authorization(body, secret) },
        signal: AbortSignal.timeout(15000),
      }),
    );
    const data = await read(response, 8 * 1024 * 1024);
    if (!Array.isArray(data) || data.length > limit) throw new Error("invalid_relay_page");
    return data as unknown[];
  }
  return {
    async ownProfile() {
      const author = bytesToHex(schnorr.getPublicKey(secret));
      const rows = await query({ kinds: [0], authors: [author] }, 2);
      if (rows.length !== 1) throw new Error("ambiguous_profile");
      return rows[0];
    },
    async metadata(channel: string) {
      const rows = await query(
        { kinds: [CHANNEL_METADATA_KIND], "#d": [channel], authors: [info.self] },
        2,
      );
      if (rows.length !== 1) throw new Error("ambiguous_metadata");
      return verifiedMetadata(rows[0], info.self);
    },
    // Same-second ties sort by ascending event id (block/buzz CLI advance_query_cursor).
    async *pages(filter: Parameters<BuzzChannelRun["pages"]>[0]) {
      let after: { until: number; before_id: string } | undefined;
      for (let page = 0; page < 100; page++) {
        const rows = await query({ ...filter, ...after }, PAGE_SIZE);
        if (rows.length < PAGE_SIZE) {
          yield rows;
          return;
        }
        const last: unknown = rows.at(-1);
        if (
          !isRecord(last) ||
          typeof last.created_at !== "number" ||
          !Number.isSafeInteger(last.created_at) ||
          last.created_at < filter.since ||
          typeof last.id !== "string" ||
          !HEX.test(last.id) ||
          (after &&
            (last.created_at > after.until ||
              (last.created_at === after.until && last.id <= after.before_id)))
        )
          throw new Error("invalid_relay_cursor");
        after = { until: last.created_at, before_id: last.id };
        yield rows;
      }
      throw new Error("relay_page_budget");
    },
  };
}
