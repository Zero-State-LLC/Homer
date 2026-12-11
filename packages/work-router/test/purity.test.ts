import { readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, it } from "vitest";

const sourceRoot = fileURLToPath(new URL("../src/", import.meta.url));
const shared = "@zs-home/shared-contracts";
const forbidden = new Set([
  "fetch",
  "Date",
  "performance",
  "globalThis",
  "global",
  "window",
  "self",
  "process",
  "require",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "caches",
  "navigator",
  "crypto",
  "setTimeout",
  "setInterval",
  "eval",
  "Function",
]);

function purityViolations(file: string, source: string): string[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const problems: string[] = [];
  function checkModule(expression: ts.Expression) {
    if (!ts.isStringLiteral(expression)) {
      problems.push("computed module");
      return;
    }
    const name = expression.text;
    if (name === shared || name.startsWith(shared + "/")) return;
    if (name.startsWith(".")) {
      const target = relative(sourceRoot, resolve(dirname(file), name));
      if (target && target !== ".." && !target.startsWith(".." + sep) && !isAbsolute(target))
        return;
    }
    problems.push(name);
  }
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) checkModule(node.moduleSpecifier);
    } else if (ts.isExternalModuleReference(node)) checkModule(node.expression);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      if (node.arguments[0]) checkModule(node.arguments[0]);
    } else if (ts.isIdentifier(node)) {
      if (forbidden.has(node.text)) problems.push(node.text);
      if (node.text === "Math") {
        const parent = node.parent;
        // A Math alias or a computed property can hide a call to random.
        if (
          !ts.isPropertyAccessExpression(parent) ||
          parent.expression !== node ||
          parent.name.text === "random"
        )
          problems.push("Math.random or indirect Math access");
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return problems;
}

it("keeps every work-router source inside its pure package boundary (T28)", () => {
  const files = readdirSync(sourceRoot, { recursive: true, encoding: "utf8" }).filter((f) =>
    /\.[cm]?[jt]sx?$/.test(f),
  );
  expect(files).toContain("index.ts");
  for (const name of files) {
    const path = resolve(sourceRoot, name);
    expect(purityViolations(path, readFileSync(path, "utf8")), name).toEqual([]);
  }
  const manifest = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as Record<string, Record<string, string>>;
  const runtime = Object.keys({
    ...manifest.dependencies,
    ...manifest.optionalDependencies,
    ...manifest.peerDependencies,
  });
  expect(runtime).toEqual([shared]);
});

it("detects I/O, clock, randomness and store imports even when a result is discarded", () => {
  const file = resolve(sourceRoot, "guard-fixture.ts");
  for (const source of [
    "Date.now();",
    'fetch("/");',
    "performance.now();",
    "Math.random();",
    "const {random} = Math;",
    'const f = globalThis["fetch"];',
    'import "node:fs";',
    'import("../outside.js");',
    'require("fs");',
    'import x from "@zs-home/curator-runner";',
    'export * from "../../store.js";',
    "import(clientName);",
  ]) {
    expect(purityViolations(file, source), source).not.toEqual([]);
  }
  expect(
    purityViolations(file, '// Date and fetch are excluded.\nimport "./inputs.js"; Math.min(1,2);'),
  ).toEqual([]);
});
