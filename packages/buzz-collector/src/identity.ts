import { createHash } from "node:crypto";
import { schnorr } from "@noble/curves/secp256k1.js";
import { hexToBytes } from "@noble/curves/utils.js";
import { isRecord } from "@zs-home/shared-contracts/workers";
import { nostrEventId } from "./mapping.js";

// Reviewed public keys from specs/buzz/spec.md, Deployment facts.
export const DANNY = "0e92c7c5f8c351f2f72e604b5a23cd319c098500be1268e30fe0282ad84ebf38";
export const BOOF = "1b188f5429ba9e82c577a54e8adc12b20652b26feff6c27dae041907c93f9522";
const keyPattern = /^[0-9a-f]{64}$/;
const signature = /^[0-9a-f]{128}$/;

type Binding =
  | { actorId: string; actorKind: "human" }
  | { actorId: string; actorKind: "agent"; accountableHumanId: string };
// Add Homer only after review of the admission receipt. Profile claims never create bindings.
const reviewed = new Map<string, Binding>([
  ["buzz:" + DANNY, { actorId: "actor:danny", actorKind: "human" }],
  ["buzz:" + BOOF, { actorId: "actor:boof", actorKind: "human" }],
]);

/** For projection-time attribution. Never mutate the collected Activity Event. */
export function buzzActor(sourceAccount: string) {
  return { sourceAccount, ...reviewed.get(sourceAccount) };
}

function applies(conditions: string, createdAt: number) {
  if (!conditions) return true;
  return conditions.split("&").every((clause) => {
    if (clause === "kind=0") return true;
    const match = /^created_at([<>])(0|[1-9][0-9]{0,9})$/.exec(clause);
    if (!match) return false;
    const bound = Number(match[2]);
    return bound <= 4294967295 && (match[1] === "<" ? createdAt < bound : createdAt > bound);
  });
}

/** Verify a kind-0 NIP-01 event and its NIP-OA tag against independently pinned keys.
 * This receipt proves authorship and owner authorization only, never channel access.
 */
export function verifyOwnerProfile(raw: unknown, publicKey: string, owner: string) {
  if (
    !keyPattern.test(publicKey) ||
    !keyPattern.test(owner) ||
    publicKey === owner ||
    !isRecord(raw)
  )
    return null;
  const { pubkey, kind, created_at, content, tags, id, sig } = raw;
  if (
    pubkey !== publicKey ||
    kind !== 0 ||
    typeof created_at !== "number" ||
    !Number.isSafeInteger(created_at) ||
    created_at < 0 ||
    typeof content !== "string" ||
    !Array.isArray(tags) ||
    typeof sig !== "string" ||
    !signature.test(sig)
  )
    return null;
  const list: unknown[] = tags;
  if (!list.every((t) => Array.isArray(t) && t.every((v: unknown) => typeof v === "string")))
    return null;
  const auth = list.filter((t) => t[0] === "auth");
  const tag = auth[0];
  if (auth.length !== 1 || !tag || tag.length !== 4 || tag[1] !== owner) return null;
  const [, , conditions, proof] = tag;
  if (
    conditions === undefined ||
    !proof ||
    !signature.test(proof) ||
    !applies(conditions, created_at)
  )
    return null;
  const computed = nostrEventId({ pubkey: publicKey, kind, created_at, content, tags: list });
  if (id !== computed) return null;
  try {
    if (!isRecord(JSON.parse(content) as unknown)) return null;
    if (!schnorr.verify(hexToBytes(sig), hexToBytes(computed), hexToBytes(publicKey))) return null;
    const digest = createHash("sha256")
      .update("nostr:agent-auth:" + publicKey + ":" + conditions)
      .digest();
    if (!schnorr.verify(hexToBytes(proof), digest, hexToBytes(owner))) return null;
    return { publicKey, owner, profileEventId: computed };
  } catch {
    return null;
  }
}
