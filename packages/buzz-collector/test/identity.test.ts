import { createHash } from "node:crypto";
import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { expect, it } from "vitest";
import { nostrEventId } from "../src/mapping.js";
import { checkRead, HOMER_CHANNEL, qualifyHomer } from "../src/qualification.js";
import { catalog, info, signed, reply } from "./relay-fixture.js";
import type { Transport } from "../src/relay.js";
import { buzzActor, DANNY, BOOF, verifyOwnerProfile } from "../src/identity.js";

const owner = schnorr.keygen(),
  agent = schnorr.keygen();
const key = bytesToHex(agent.publicKey),
  human = bytesToHex(owner.publicKey);
function tag(conditions = "") {
  const hash = createHash("sha256")
    .update("nostr:agent-auth:" + key + ":" + conditions)
    .digest();
  return ["auth", human, conditions, bytesToHex(schnorr.sign(hash, owner.secretKey))];
}
function profile(tags = [tag()]) {
  const body = { pubkey: key, kind: 0, created_at: 1700000000, content: '{"name":"homer"}', tags };
  const id = nostrEventId(body);
  return { ...body, id, sig: bytesToHex(schnorr.sign(hexToBytes(id), agent.secretKey)) };
}
it("attributes only reviewed keys and preserves the source account", () => {
  for (const [pub, id] of [
    [DANNY, "actor:danny"],
    [BOOF, "actor:boof"],
  ]) {
    expect(buzzActor("buzz:" + pub)).toEqual({
      sourceAccount: "buzz:" + pub,
      actorId: id,
      actorKind: "human",
    });
  }
  for (const raw of ["buzz:" + key, "buzz:homer", "buzz:" + DANNY.toUpperCase(), "other:" + BOOF])
    expect(buzzActor(raw)).toEqual({ sourceAccount: raw });
});
it("verifies both proofs without trusting a profile name or disclosing its contents", () => {
  const event = profile();
  expect(verifyOwnerProfile(event, key, human)).toEqual({
    publicKey: key,
    owner: human,
    profileEventId: event.id,
  });
  expect(verifyOwnerProfile(event, key, DANNY)).toBeNull();
  expect(verifyOwnerProfile(event, BOOF, human)).toBeNull();
  expect(verifyOwnerProfile(event, key, key)).toBeNull();
});
it("rejects ambiguous, malformed, forged or inapplicable attestations", () => {
  const event = profile();
  for (const bad of [
    null,
    {},
    profile([]),
    profile([tag(), tag()]),
    profile([tag("kind=9")]),
    profile([tag("created_at<1700000000")]),
    profile([tag("created_at>1700000000")]),
    profile([tag("kind=00")]),
    profile([tag("kind=0&")]),
    profile([["auth", human, "", "0".repeat(128)]]),
    { ...event, sig: "0".repeat(128) },
    { ...event, content: "forged" },
    { ...event, tags: [[null]] },
  ]) {
    expect(verifyOwnerProfile(bad, key, human)).toBeNull();
  }
  expect(
    verifyOwnerProfile(profile([tag("kind=0&created_at>1699999999")]), key, human),
  ).not.toBeNull();
});

const secret = bytesToHex(agent.secretKey);
const enabled = {
  ...catalog,
  channels: [{ channel: HOMER_CHANNEL, label: "test", enabled: true, flagChannel: false }],
};
const meta = signed(39000, [["d", HOMER_CHANNEL]]);
const message = signed(9, [["h", HOMER_CHANNEL]]);
function fixture(metadata = meta, rows: unknown[] = [message]) {
  const queries: unknown[] = [];
  const send: Transport = async (req) => {
    if (req.method === "GET") return reply(info);
    queries.push(await req.json());
    return reply([[profile()], [metadata], rows][queries.length - 1]);
  };
  return { send, queries };
}
it("queries only the pinned signer, approved metadata and one page, returning no message or auth tag", async () => {
  const { send, queries } = fixture();
  const result = await checkRead(secret, key, human, enabled, send);
  expect(queries).toEqual([
    [{ kinds: [0], authors: [key], limit: 2 }],
    [{ kinds: [39000], authors: [info.self], "#d": [HOMER_CHANNEL], limit: 2 }],
    [{ kinds: [9], "#h": [HOMER_CHANNEL], since: 0, limit: 50 }],
  ]);
  expect(result).toMatchObject({
    publicKey: key,
    owner: human,
    channel: HOMER_CHANNEL,
    verifiedRead: true,
  });
  expect(JSON.stringify(result)).not.toContain(message.content);
  expect(JSON.stringify(result)).not.toContain("auth");
});
it("requires the expected signer, Danny's proof and enabled catalog before reading messages", async () => {
  const { send, queries } = fixture();
  await expect(qualifyHomer(secret, key, catalog, send)).rejects.toThrow("channel_not_enabled");
  await expect(qualifyHomer(secret, BOOF, enabled, send)).rejects.toThrow("wrong_signer");
  expect(queries).toHaveLength(0);
  await expect(qualifyHomer(secret, key, enabled, send)).rejects.toThrow("invalid_owner_profile");
  expect(queries).toHaveLength(1);
  const hidden = fixture(signed(39000, [["d", HOMER_CHANNEL], ["hidden"]]));
  await expect(checkRead(secret, key, human, enabled, hidden.send)).rejects.toThrow(
    "channel_denied",
  );
  expect(hidden.queries).toHaveLength(2);
});
it("does not claim channel membership for empty or unverified results", async () => {
  for (const rows of [[], [{ ...message, content: "forged" }]]) {
    await expect(checkRead(secret, key, human, enabled, fixture(meta, rows).send)).rejects.toThrow(
      "no_verified_message",
    );
  }
});
