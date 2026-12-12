import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const path = "packages/catalog-worker/src/bindings.d.ts";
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
// Wrangler emits extensionless imports. NodeNext requires the emitted .js path.
const output = new URL(`../${path}`, import.meta.url);
const source = readFileSync(output, "utf8");
const extensionless = 'import("./index")';
const withExtension = 'import("./index.js")';
if (!source.includes(extensionless) && !source.includes(withExtension)) {
  throw new Error(
    `Unexpected Wrangler bindings format in ${path}: expected ${extensionless} or ${withExtension}`,
  );
}
writeFileSync(
  output,
  source.replaceAll(extensionless, withExtension) + "\nexport { CatalogBindings };\n",
);
