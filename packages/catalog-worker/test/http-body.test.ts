import { expect, it } from "vitest";
import { hasJsonContentType, invalidBodyResponse, readJsonBody } from "../src/http.js";

function request(bytes: number[], type: string) {
  return new Request("https://example.test", {
    method: "POST",
    headers: { "Content-Type": type },
    body: new Uint8Array(bytes),
  });
}

it("accepts media-type parameters and reads exactly the byte limit", async () => {
  const input = request([34, 195, 169, 34], "Application/JSON ; charset=utf-8");
  expect(hasJsonContentType(input)).toBe(true);
  expect(await readJsonBody(input, 4)).toBe("é");
});

it("rejects oversized bodies before decoding and preserves the route error for malformed input", async () => {
  for (const [bytes, status, error] of [
    [[255, 255], 413, "body_too_large"],
    [[255], 400, "invalid_report"],
    [[123], 400, "invalid_report"],
  ] as const) {
    const input = request([...bytes], "text/plain");
    expect(hasJsonContentType(input)).toBe(false);
    const result = await readJsonBody(input, 1).catch((cause: unknown) =>
      invalidBodyResponse(cause, "invalid_report"),
    );
    expect(result).toBeInstanceOf(Response);
    const response = result as Response;
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  }
});
