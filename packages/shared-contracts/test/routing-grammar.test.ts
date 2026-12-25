import { expect, it } from "vitest";
import {
  ROUTING_CREDENTIAL_NAME,
  ROUTING_TECHNICAL_ID,
  ROUTING_VERSION,
  ROUTING_MODEL_ID,
} from "../src/work-routing.js";
it("preserves the router's distinct identifier grammars", () => {
  for (const pattern of [
    ROUTING_TECHNICAL_ID,
    ROUTING_VERSION,
    ROUTING_MODEL_ID,
    ROUTING_CREDENTIAL_NAME,
  ]) {
    expect(pattern.test("A".repeat(128))).toBe(true);
    for (const bad of ["A".repeat(129), "", "-id", ".id", ":id", "é", "A\nB"])
      expect(pattern.test(bad)).toBe(false);
  }
  expect(ROUTING_MODEL_ID.test("@cf/meta/llama-3.3-70b-instruct-fp8-fast")).toBe(true);
  expect(ROUTING_VERSION.test("@leading")).toBe(false);
  expect(ROUTING_VERSION.test("v1+local/@v2")).toBe(true);
  expect(ROUTING_TECHNICAL_ID.test("v1+local")).toBe(false);
  expect(ROUTING_CREDENTIAL_NAME.test("a_KEY")).toBe(false);
});
