import { expect, it } from "vitest";
import { canonicalJsonBytes, WORK_ROUTER_REASON_CODES } from "../src/work-routing.js";
it("encodes sorted UTF-16 keys as exact UTF-8 bytes, including integer-like keys", () => {
  const value = { "\uFB01": 5, a: 3, _: 2, "\u{1F600}": 4, B: 1 };
  expect([...canonicalJsonBytes(value)]).toEqual([
    ...new TextEncoder().encode('{"B":1,"_":2,"a":3,"'),
    0xf0,
    0x9f,
    0x98,
    0x80,
    ...new TextEncoder().encode('":4,"'),
    0xef,
    0xac,
    0x81,
    ...new TextEncoder().encode('":5}'),
  ]);
  expect(new TextDecoder().decode(canonicalJsonBytes({ 2: 2, 10: 10 }))).toBe('{"10":10,"2":2}');
});
it("shares only policy_denied between decision and candidate scopes", () => {
  expect(
    Object.entries(WORK_ROUTER_REASON_CODES)
      .filter(([, v]) => v.scope === "both")
      .map(([k]) => k),
  ).toEqual(["policy_denied"]);
  expect(WORK_ROUTER_REASON_CODES.selected).toEqual({ scope: "candidate", state: "eligible" });
});
