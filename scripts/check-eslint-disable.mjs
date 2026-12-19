// Fails when a tracked source file turns eslint off for the whole file with
// `/* eslint-disable */`. Generated files that eslint.config.js ignores may keep
// the header their generator writes. Everything else uses a line-level
// `// eslint-disable-next-line <rule> -- <reason>` or fixes the code.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

export const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
// Only what eslint.config.js lints: TypeScript. The scripts themselves are plain .mjs.
const SOURCE = /\.[cm]?tsx?$/;
const FILE_WIDE = /\/\*\s*eslint-disable(?![-\w])/g;

/** The file-wide disables in `files`, minus files `isIgnored` says eslint never lints. */
export function findFileWideDisables(files, read, isIgnored) {
  const found = [];
  for (const file of files) {
    if (!SOURCE.test(file) || isIgnored(file)) continue;
    const source = read(file);
    for (const match of source.matchAll(FILE_WIDE)) {
      const line = source.slice(0, match.index).split("\n").length;
      const lineStart = source.lastIndexOf("\n", match.index - 1) + 1;
      const lineEnd = source.indexOf("\n", match.index + match[0].length);
      const text = source.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim();
      found.push({ file, line, text });
    }
  }
  return found;
}

export function describeFinding({ file, line, text }) {
  return (
    `${file}:${line}: ${text}\n` +
    "  A file-wide eslint-disable hides every later mistake in the file. Fix the code, or use\n" +
    "  `// eslint-disable-next-line <rule> -- <reason>` on the one line. A generated file goes in the\n" +
    "  `ignores` list of eslint.config.js instead."
  );
}

async function main() {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: repositoryRoot, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  const eslint = new ESLint({ cwd: repositoryRoot });
  const ignored = new Set();
  for (const file of files) {
    if (SOURCE.test(file) && (await eslint.isPathIgnored(join(repositoryRoot, file))))
      ignored.add(file);
  }
  const found = findFileWideDisables(
    files,
    (file) => readFileSync(join(repositoryRoot, file), "utf8"),
    (file) => ignored.has(file),
  );
  if (found.length > 0) {
    console.error(found.map(describeFinding).join("\n"));
    process.exitCode = 1;
  }
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
