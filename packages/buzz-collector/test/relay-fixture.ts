import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { nostrEventId } from "../src/mapping.js";

export const channel = "00000000-0000-4000-8000-000000000001";
export const catalog = {
  version: 1,
  revision: 1,
  channels: [{ channel, label: "test", enabled: true, flagChannel: false }],
};
export const start = Math.floor(Date.now() / 1000) - 3600;
const relay = schnorr.keygen();
export const info = { version: "0.3.0", requires_nip_fi: false, self: bytesToHex(relay.publicKey) };
export function signed(kind: number, tags: string[][], created_at = start - 1, key = relay) {
  const event = {
    kind,
    tags,
    created_at,
    content: "text must stay private",
    pubkey: bytesToHex(key.publicKey),
  };
  const id = nostrEventId(event);
  return { ...event, id, sig: bytesToHex(schnorr.sign(hexToBytes(id), key.secretKey)) };
}
export const metadata = signed(39000, [["d", channel]]);
export const message = signed(9, [["h", channel]], start - 1, schnorr.keygen());
export function reply(body: unknown, status = 200) {
  return Promise.resolve(Response.json(body, { status }));
}
