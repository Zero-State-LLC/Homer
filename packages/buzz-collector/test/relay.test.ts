import { createServer } from "node:http";
import { once } from "node:events";
import { createHash } from "node:crypto";
import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { expect, it } from "vitest";
import { RELAY, discover } from "../src/relay.js";
import { sweep } from "../src/schedule.js";
import { catalog, channel, info, message, metadata, start } from "./relay-fixture.js";

// A loopback HTTP bridge checks the exact bytes on the wire, independently of the signer.
// Only the test transport rewrites the destination, after verifying the fixed origin.
it("authenticates POST /query with fresh body-bound NIP-98 proofs on every retry", async () => {
  const signer = schnorr.keygen();
  const captured: { path: string; auth: string | undefined; body: string }[] = [];
  const server = createServer((req, res) => {
    const parts: string[] = [];
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => parts.push(chunk));
    req.on("end", () => {
      const body = parts.join("");
      captured.push({ path: req.url ?? "", auth: req.headers.authorization, body });
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify(req.url === "/info" ? info : body.includes('"#d"') ? [metadata] : [message]),
      );
    });
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("loopback_unavailable");
    for (let i = 0; i < 2; i++) {
      const result = await sweep(undefined, start, {
        key: bytesToHex(signer.secretKey),
        catalog: () => Promise.resolve(catalog),
        append: () => Promise.resolve({ outcome: "appended" }),
        send: async (request) => {
          const url = new URL(request.url);
          expect(url.origin).toBe(RELAY);
          expect(request.redirect).toBe("manual");
          return fetch(`http://127.0.0.1:${address.port}${url.pathname}`, {
            method: request.method,
            headers: request.headers,
            redirect: "manual",
            ...(request.method === "POST" ? { body: await request.text() } : {}),
          });
        },
      });
      expect(result.state.failure).toBeNull();
      expect(result.totals.appended).toBe(1);
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
  expect(captured.map((row) => row.path)).toEqual([
    "/info",
    "/query",
    "/query",
    "/info",
    "/query",
    "/query",
  ]);
  const seen = new Set<string>();
  for (const { path, auth, body } of captured) {
    if (path === "/info") {
      expect(auth).toBeUndefined();
      continue;
    }
    expect(auth).toMatch(/^Nostr /);
    const proof = JSON.parse(atob(auth!.slice(6))) as {
      id: string;
      pubkey: string;
      created_at: number;
      kind: number;
      tags: string[][];
      content: string;
      sig: string;
    };
    expect(proof.kind).toBe(27235);
    expect(proof.pubkey).toBe(bytesToHex(signer.publicKey));
    expect(proof.content).toBe("");
    expect(Math.abs(Date.now() / 1000 - proof.created_at)).toBeLessThan(60);
    expect(proof.tags).toEqual([
      ["u", RELAY + "/query"],
      ["method", "POST"],
      ["payload", createHash("sha256").update(body).digest("hex")],
      ["nonce", expect.any(String)],
    ]);
    const id = createHash("sha256")
      .update(JSON.stringify([0, proof.pubkey, proof.created_at, proof.kind, proof.tags, ""]))
      .digest();
    expect(proof.id).toBe(id.toString("hex"));
    expect(schnorr.verify(hexToBytes(proof.sig), id, signer.publicKey)).toBe(true);
    expect(seen.has(proof.id)).toBe(false);
    seen.add(proof.id);
  }
  expect(JSON.parse(captured[2]!.body)).toEqual([
    { kinds: [9], "#h": [channel], since: 0, limit: 50 },
  ]);
});

it("rejects redirects, oversize info and malformed policy instead of trusting a fallback", async () => {
  for (const response of [
    Response.redirect("https://example.test"),
    Response.json({ ...info, version: "x".repeat(300000) }),
    Response.json({ ...info, requires_nip_fi: "false" }),
  ]) {
    await expect(discover(() => Promise.resolve(response))).rejects.toThrow();
  }
});
