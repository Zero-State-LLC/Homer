import { expect, it } from "vitest";
import { isCrossOrigin } from "../src/http.js";

it.each([
  [null, null, false, false],
  ["", "same-site", false, false],
  ["https://example.test", "same-origin", false, false],
  ["https://other.test", "same-origin", true, true],
  ["null", null, true, true],
  [null, "cross-site", false, true],
  ["https://example.test", "cross-site", false, true],
] as const)("evaluates Origin %s and Sec-Fetch-Site %s", (origin, site, legacy, strict) => {
  const url = new URL("https://example.test/v1/");
  const headers = new Headers();
  if (origin !== null) headers.set("Origin", origin);
  if (site !== null) headers.set("Sec-Fetch-Site", site);
  const request = new Request(url, { headers });
  expect(isCrossOrigin(request, url, "origin-only")).toBe(legacy);
  expect(isCrossOrigin(request, url, "origin-and-fetch-site")).toBe(strict);
});
