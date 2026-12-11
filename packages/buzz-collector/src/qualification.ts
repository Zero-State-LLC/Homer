import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { channelAdmission, parseBuzzChannelSnapshot } from "./catalog.js";
import { DANNY, verifyOwnerProfile } from "./identity.js";
import { mapBuzzEvent } from "./mapping.js";
import { RELAY, discover, relayClient, type Transport } from "./relay.js";

// Private stream pinned by Deployment facts. No fallback to similarly named channels.
export const HOMER_CHANNEL = "f7e1c741-5b3a-4d6c-b67d-2078c6042d2d";

/** Operator-only read. Never mounted on a route or timer. An empty result cannot
 * distinguish an empty stream from a relay silently filtering a non-member. */
export async function qualifyHomer(
  key: string,
  expectedPublicKey: string,
  catalog: unknown,
  send: Transport,
) {
  return checkRead(key, expectedPublicKey, DANNY, catalog, send);
}

// The fixture supplies a synthetic owner. The operator path above always uses Danny.
export async function checkRead(
  key: string,
  expectedPublicKey: string,
  owner: string,
  catalog: unknown,
  send: Transport,
) {
  const snapshot = parseBuzzChannelSnapshot(catalog);
  if (!snapshot.channels.some((row) => row.enabled && row.channel === HOMER_CHANNEL))
    throw new Error("channel_not_enabled");
  if (
    !/^[0-9a-f]{64}$/.test(key) ||
    bytesToHex(schnorr.getPublicKey(hexToBytes(key))) !== expectedPublicKey ||
    expectedPublicKey === owner
  )
    throw new Error("wrong_signer");
  const info = await discover(send);
  const client = relayClient(key, info, send);
  const proof = verifyOwnerProfile(await client.ownProfile(), expectedPublicKey, owner);
  if (!proof) throw new Error("invalid_owner_profile");
  const metadata = await client.metadata(HOMER_CHANNEL);
  if (!channelAdmission(snapshot, HOMER_CHANNEL, metadata).admitted)
    throw new Error("channel_denied");
  const collectedAt = new Date().toISOString();
  for await (const page of client.pages({ kinds: [9], "#h": [HOMER_CHANNEL], since: 0 })) {
    for (const raw of page) {
      const mapped = mapBuzzEvent(raw, { channel: HOMER_CHANNEL, relayOrigin: RELAY, collectedAt });
      if (mapped.outcome === "mapped")
        return {
          ...proof,
          channel: HOMER_CHANNEL,
          relay: RELAY,
          version: info.version,
          collectedAt,
          verifiedRead: true,
        };
    }
    break;
  }
  throw new Error("no_verified_message");
}
