import { expect, it } from "vitest";
import { escapeHtml } from "../src/html.js";

it("preserves the entity spelling used in catalog HTML responses", () => {
  expect(escapeHtml(`<&"'>`)).toBe("&lt;&amp;&quot;&#39;&gt;");
  expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  expect(escapeHtml("fleet α")).toBe("fleet α");
});
