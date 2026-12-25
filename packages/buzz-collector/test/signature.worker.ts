import { schnorr } from "@noble/curves/secp256k1.js";
import { hexToBytes } from "@noble/curves/utils.js";
import { expect, it } from "vitest";
import { mapBuzzEvent } from "../src/index.js";

const context = {
  channel: "00000000-0000-4000-8000-000000000001",
  relayOrigin: "https://relay.example.test",
  collectedAt: "2026-11-24T00:00:00Z",
};

// Fixed NIP-01 serialization, signed once with two disposable keys over the same id.
const message = {
  kind: 9,
  created_at: 1795449600,
  tags: [["h", context.channel]],
  content: "Synthetic Buzz message",
  pubkey: "f7932f8711089305b195072d14a87d52c93e130f45089a222dbc13188e16279e",
  id: "0e815ec6a073298839e09dd4b181dd36445136267fb5a93902d89bfcb7de1792",
  sig: "a7a42d13630fb04f71e42afde729395a5187cda83fb616b1345abfd0c2a721d67680a11972d351507bf72825a2a4cf71936370326d9c8ff2fbed8eaadfec7879",
};

it("maps a signed kind 9 event without retaining the message text", () => {
  const result = mapBuzzEvent(message, context);
  expect(result).toMatchObject({
    outcome: "mapped",
    event: {
      eventKey: `buzz:message.posted:${context.channel}/${message.id}`,
      actor: { sourceAccount: `buzz:${message.pubkey}` },
    },
  });
  expect(JSON.stringify(result)).not.toContain(message.content);
});

it("refuses a single flipped signature bit", () => {
  const sig = "b" + message.sig.slice(1);
  expect(mapBuzzEvent({ ...message, sig }, context)).toEqual({
    outcome: "refused",
    reason: "bad_signature",
  });
});

it("refuses a valid signature from a different author", () => {
  const other = "369a52d3b978ab812020354595e500cbf71a6f86f9bfc93bf03de30e7e9bfdd3";
  const sig =
    "5f4acf26e81065ba7d10fc561c9c8a1ac34bcd25199ad3457f5db0ff36b58b352f7e6bd5ddc279ac2a57fadc7445fc3b3745e0930d2682410ed3c52b056822f4";
  expect(schnorr.verify(hexToBytes(sig), hexToBytes(message.id), hexToBytes(other))).toBe(true);
  expect(mapBuzzEvent({ ...message, sig }, context)).toEqual({
    outcome: "refused",
    reason: "bad_signature",
  });
});

it("rejects edited content even with the original signature and id", () => {
  expect(mapBuzzEvent({ ...message, content: "edited" }, context)).toEqual({
    outcome: "refused",
    reason: "bad_id",
  });
});
