import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readJson } from "../src/json.js";
import { integrationContractsDir } from "./fixture.js";
import { suspiciousClassRanges } from "./regex-class-ranges.js";

function collectPatterns(
  node: unknown,
  path: string,
  out: { path: string; pattern: string }[],
): void {
  if (Array.isArray(node)) {
    node.forEach((child, index) => collectPatterns(child, `${path}/${index}`, out));
    return;
  }
  if (typeof node !== "object" || node === null) return;
  for (const [key, value] of Object.entries(node)) {
    if (key === "pattern" && typeof value === "string") out.push({ path, pattern: value });
    else collectPatterns(value, `${path}/${key}`, out);
  }
}

const schemaFiles = readdirSync(integrationContractsDir())
  .filter((name) => name.endsWith(".schema.json"))
  .sort();

describe("integration contract schema patterns", () => {
  it("finds the schemas", () => {
    expect(schemaFiles.length).toBeGreaterThan(0);
  });

  describe.each(schemaFiles)("%s", (file) => {
    const patterns: { path: string; pattern: string }[] = [];
    collectPatterns(readJson(join(integrationContractsDir(), file)), "", patterns);

    it.each(patterns.map((p) => [p.path, p.pattern] as const))(
      "%s compiles with the u flag",
      (_path, pattern) => {
        expect(() => new RegExp(pattern, "u")).not.toThrow();
      },
    );

    it.each(patterns.map((p) => [p.path, p.pattern] as const))(
      "%s has no punctuation range in a character class",
      (path, pattern) => {
        expect(
          suspiciousClassRanges(pattern),
          `${file}${path}: pattern ${pattern} has a range like @-\\^ that spans letters. ` +
            `Write the characters out ([\\s\\u0000-\\u001F], not [\\s\\^@-\\^_]) or put "-" last.`,
        ).toEqual([]);
      },
    );
  });

  describe("suspiciousClassRanges", () => {
    it("catches the range hidden in the Bosgame ledger's quote of Homer#118", () => {
      expect(suspiciousClassRanges("[\\s\\^@-\\^_]").map((r) => r.range)).toEqual(["@-\\^"]);
    });

    it.each([
      "[\\s\\u0000-\\u001F]",
      "^[A-Za-z0-9._:/#@-]{1,200}$",
      "^[a-z0-9-]{1,40}$",
      "[^\\x00-\\x1f]",
      "[-a]x[a-]",
    ])("accepts %s", (pattern) => {
      expect(suspiciousClassRanges(pattern)).toEqual([]);
    });
  });
});
