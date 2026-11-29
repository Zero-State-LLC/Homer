import { expect, it } from "vitest";
import { expectedRevision } from "../src/http.js";

it.each([
  [null, 428],
  ["", 428],
  ["0", 400],
  ['"00"', 400],
  ['W/"1"', 400],
  ['"1","2"', 400],
  ['"9007199254740992"', 400],
  ['"0"', 0],
  ['"9007199254740991"', Number.MAX_SAFE_INTEGER],
] as const)("interprets If-Match %s", async (header, expected) => {
  const headers = new Headers();
  if (header !== null) headers.set("If-Match", header);
  const result = expectedRevision(new Request("https://example.test", { headers }));
  if (expected === 400 || expected === 428) {
    expect(result).toBeInstanceOf(Response);
    const response = result as Response;
    expect(response.status).toBe(expected);
    expect(await response.json()).toEqual({
      error: expected === 400 ? "invalid_precondition" : "precondition_required",
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  } else {
    expect(result).toBe(expected);
  }
});
