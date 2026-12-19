import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const path = "packages/catalog-worker/src/bindings.d.ts";

// Wrangler emits extensionless imports. NodeNext requires the emitted .js path.
export function normalizeBindings(source) {
  const extensionless = 'import("./index")';
  const withExtension = 'import("./index.js")';
  if (!source.includes(extensionless) && !source.includes(withExtension)) {
    throw new Error(
      `Unexpected Wrangler bindings format in ${path}: expected ${extensionless} or ${withExtension}`,
    );
  }
  const bindings = source.replaceAll(extensionless, withExtension);
  if (/^\s*export\s*\{\s*CatalogBindings\s*\}/m.test(bindings)) return bindings;
  return bindings + "\nexport { CatalogBindings };\n";
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === import.meta.filename;
  } catch {
    return false;
  }
}

if (isMain()) {
  execFileSync(
    process.execPath,
    [
      "node_modules/wrangler/bin/wrangler.js",
      "types",
      path,
      "--config",
      "packages/catalog-worker/wrangler.jsonc",
      "--env-interface",
      "CatalogBindings",
      "--include-runtime=false",
      "--include-main-module=false",
    ],
    { cwd: root, stdio: "inherit" },
  );
  const output = new URL(`../${path}`, import.meta.url);
  writeFileSync(output, normalizeBindings(readFileSync(output, "utf8")));
}
