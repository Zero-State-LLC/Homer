// Check production TypeScript imports, including type imports and re-exports.
// The manifests also describe dependencies that may only be used at runtime.
import { globSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const packages = new Map();
for (const manifest of globSync("packages/*/package.json", { cwd: root })) {
  const path = join(root, manifest);
  const { name, dependencies = {} } = JSON.parse(readFileSync(path, "utf8"));
  packages.set(name, { directory: dirname(path), dependencies });
}

const errors = new Set();
for (const [name, { directory, dependencies }] of packages) {
  for (const file of globSync("src/**/*.{ts,tsx,mts,cts}", { cwd: directory })) {
    const path = join(directory, file);
    const { importedFiles, referencedFiles } = ts.preProcessFile(
      readFileSync(path, "utf8"),
      true,
      true,
    );
    for (const entry of [...importedFiles, ...referencedFiles]) {
      const specifier = entry.fileName;
      if (specifier.startsWith(".") || referencedFiles.includes(entry)) {
        const target = relative(directory, resolve(dirname(path), specifier));
        if (target === ".." || target.startsWith(".." + sep))
          errors.add(`${relative(root, path)}: relative import leaves package: ${specifier}`);
        continue;
      }
      const parts = specifier.split("/");
      const target = specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
      if (packages.has(target) && name !== target && !Object.hasOwn(dependencies, target))
        errors.add(`${relative(root, path)}: declare ${target} in ${name} dependencies`);
    }
  }
}

const checked = new Set();
function visit(name, path) {
  if (path.includes(name)) {
    errors.add(`Workspace cycle: ${[...path.slice(path.indexOf(name)), name].join(" -> ")}`);
    return;
  }
  if (checked.has(name)) return;
  for (const target of Object.keys(packages.get(name).dependencies)) {
    if (packages.has(target)) visit(target, [...path, name]);
  }
  checked.add(name);
}
for (const name of packages.keys()) visit(name, []);
for (const error of errors) console.error(error);
if (errors.size) process.exitCode = 1;
