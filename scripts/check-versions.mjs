#!/usr/bin/env node
// Homer has one product version (versioning spec, ADR 012). The root
// package.json holds it; every workspace package, every dependency on a
// workspace package, and package-lock.json must name the same one.
//
// It also checks CHANGELOG.md: Unreleased first, then one `## [X.Y.Z] -
// YYYY-MM-DD` section per release, newest first, each holding only the Keep a
// Changelog subsections; and once the version is above 0.0.0, a section for
// it, a release candidate included.
// It checks that the contracts table in specs/integration-contracts/README.md
// lists every schema file there.
//
// It also refuses a hand-typed Collector version in any package's src: every
// Collector writes BUILD_VERSION from @zs-home/shared-contracts, which the
// build makes from this version and the commit (scripts/build-info.mjs).
//
// This file reads files only and imports nothing outside Node, so CI runs it
// before Node setup and for docs-only pull requests too. scripts/version.mjs is
// the only way to change the version; it imports the helpers below.
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

// SemVer 2.0.0 without build metadata. The product version never carries
// build metadata: the build appends `+<commit>` to make the Build Version.
export const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;

export const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

const ROOT = "package.json";
const LOCK = "package-lock.json";

/** Compares two SemVer versions by precedence: negative, zero or positive. */
export function compareVersions(a, b) {
  const pa = SEMVER.exec(a);
  const pb = SEMVER.exec(b);
  if (!pa || !pb) throw new Error(`not SemVer: ${pa ? b : a}`);
  for (let i = 1; i <= 3; i += 1) {
    const d = BigInt(pa[i]) - BigInt(pb[i]);
    if (d !== 0n) return d < 0n ? -1 : 1;
  }
  // A version with a prerelease is lower than the same version without one.
  if (pa[4] === undefined || pb[4] === undefined) {
    return (pa[4] === undefined ? 1 : 0) - (pb[4] === undefined ? 1 : 0);
  }
  const xa = pa[4].split(".");
  const xb = pb[4].split(".");
  for (let i = 0; i < Math.min(xa.length, xb.length); i += 1) {
    const na = /^\d+$/.test(xa[i]);
    const nb = /^\d+$/.test(xb[i]);
    if (na && nb) {
      const d = BigInt(xa[i]) - BigInt(xb[i]);
      if (d !== 0n) return d < 0n ? -1 : 1;
    } else if (na !== nb) {
      return na ? -1 : 1; // numeric identifiers sort before alphanumeric ones
    } else if (xa[i] !== xb[i]) {
      return xa[i] < xb[i] ? -1 : 1;
    }
  }
  return Math.sign(xa.length - xb.length);
}

function readJson(rootDir, path) {
  const text = readFileSync(join(rootDir, path), "utf8");
  try {
    return { path, text, json: JSON.parse(text) };
  } catch (error) {
    throw new Error(`${path}: not valid JSON (${error.message})`);
  }
}

/** True only when `targetReal` is strictly inside `realRoot` (never equal or sibling-prefix). */
export function isStrictlyInside(realRoot, targetReal) {
  const rel = relative(realRoot, targetReal);
  return (
    rel !== "" &&
    rel !== ".." &&
    !rel.startsWith("../") &&
    !rel.startsWith("..\\") &&
    !isAbsolute(rel)
  );
}

/**
 * Expands the root `workspaces` field the way npm does for the two forms Homer
 * uses: a directory, or `dir/*` for every child directory with a package.json.
 * Any other pattern, or any symlink resolving outside `rootDir`, is refused.
 */
export function workspaceDirectories(rootDir, workspaces) {
  if (!Array.isArray(workspaces) || workspaces.some((w) => typeof w !== "string")) {
    throw new Error(`${ROOT}: "workspaces" must be a list of directories`);
  }
  const realRoot = realpathSync(rootDir);
  const dirs = [];
  const seenReal = new Set();
  const checkManifest = (dir, path) => {
    const manifest = join(path, "package.json");
    let stat;
    try {
      stat = lstatSync(manifest);
    } catch (error) {
      if (error.code === "ENOENT") return false;
      throw error;
    }
    if (!stat.isFile() && !stat.isSymbolicLink()) return false;
    if (!isStrictlyInside(realRoot, realpathSync(manifest))) {
      throw new Error(`${ROOT}: workspace "${dir}/package.json" resolves outside the repository`);
    }
    return true;
  };
  for (const pattern of workspaces) {
    const clean = posix.normalize(pattern).replace(/\/+$/, "");
    if (clean === "." || clean.startsWith("..") || posix.isAbsolute(clean)) {
      throw new Error(`${ROOT}: workspace "${pattern}" is outside the repository`);
    }
    if (clean.endsWith("/*") && !clean.slice(0, -2).includes("*")) {
      const parent = clean.slice(0, -2);
      const realParent = realpathSync(join(rootDir, parent));
      if (!isStrictlyInside(realRoot, realParent)) {
        throw new Error(`${ROOT}: workspace "${pattern}" resolves outside the repository`);
      }
      const children = readdirSync(join(rootDir, parent), { withFileTypes: true })
        .filter(
          (entry) => !entry.name.startsWith(".") && (entry.isDirectory() || entry.isSymbolicLink()),
        )
        .map((entry) => entry.name)
        .sort();
      for (const child of children) {
        const dir = `${parent}/${child}`;
        const path = join(rootDir, dir);
        const realDir = realpathSync(path);
        if (!isStrictlyInside(realRoot, realDir)) {
          throw new Error(`${ROOT}: workspace "${dir}" resolves outside the repository`);
        }
        if (statSync(path).isDirectory() && checkManifest(dir, path) && !seenReal.has(realDir)) {
          seenReal.add(realDir);
          dirs.push(dir);
        }
      }
    } else if (!/[*?[\]{}!]/.test(clean)) {
      const path = join(rootDir, clean);
      const realDir = realpathSync(path);
      if (!isStrictlyInside(realRoot, realDir)) {
        throw new Error(`${ROOT}: workspace "${clean}" resolves outside the repository`);
      }
      checkManifest(clean, path);
      if (!seenReal.has(realDir)) {
        seenReal.add(realDir);
        dirs.push(clean);
      }
    } else {
      throw new Error(
        `${ROOT}: workspace pattern "${pattern}" is not supported; use a directory or "dir/*"`,
      );
    }
  }
  return dirs;
}

/** Reads the root package, every workspace package and the lock file. */
export function loadWorkspace(rootDir) {
  const root = readJson(rootDir, ROOT);
  const packages = workspaceDirectories(rootDir, root.json.workspaces).map((dir) => ({
    dir,
    ...readJson(rootDir, `${dir}/package.json`),
  }));
  const lock = existsSync(join(rootDir, LOCK)) ? readJson(rootDir, LOCK) : undefined;
  return { root, packages, lock };
}

function checkDependencies(errors, where, manifest, workspaceNames, version) {
  for (const field of DEPENDENCY_FIELDS) {
    const deps = manifest?.[field];
    if (!deps || typeof deps !== "object") continue;
    for (const [name, range] of Object.entries(deps)) {
      if (workspaceNames.has(name) && range !== version) {
        errors.push(`${where}: ${field}.${name} is "${range}", not "${version}"`);
      }
    }
  }
}

/** Returns every disagreement as "file: message". An empty list means they agree. */
export function checkWorkspace({ root, packages, lock }) {
  const errors = [];
  const version = root.json.version;
  if (root.json.private !== true) errors.push(`${ROOT}: "private" must be true`);
  if (typeof version !== "string") {
    errors.push(`${ROOT}: has no "version"; the product version lives here`);
    return errors;
  }
  if (!SEMVER.test(version)) {
    errors.push(`${ROOT}: version "${version}" is not SemVer without build metadata`);
  }

  const names = new Map();
  for (const pkg of packages) {
    const name = pkg.json.name;
    if (typeof name !== "string" || name === "") {
      errors.push(`${pkg.path}: has no "name"`);
      continue;
    }
    if (names.has(name)) {
      errors.push(`${pkg.path}: name "${name}" is also used by ${names.get(name)}`);
    }
    names.set(name, pkg.path);
  }
  const workspaceNames = new Set(names.keys());

  checkDependencies(errors, ROOT, root.json, workspaceNames, version);
  for (const pkg of packages) {
    if (pkg.json.version !== version) {
      errors.push(`${pkg.path}: version is "${pkg.json.version}", not "${version}"`);
    }
    if (pkg.json.private !== true) errors.push(`${pkg.path}: "private" must be true`);
    checkDependencies(errors, pkg.path, pkg.json, workspaceNames, version);
  }

  if (!lock) {
    errors.push(`${LOCK}: is missing`);
    return errors;
  }
  const entries = lock.json.packages;
  if (!entries || typeof entries !== "object") {
    errors.push(`${LOCK}: has no "packages"; it needs lockfileVersion 2 or 3`);
    return errors;
  }
  for (const [where, value] of [
    [LOCK, lock.json],
    [`${LOCK} packages[""]`, entries[""]],
  ]) {
    if (value?.name !== root.json.name) {
      errors.push(`${where}: name is "${value?.name}", not "${root.json.name}"`);
    }
    if (value?.version !== version) {
      errors.push(`${where}: version is "${value?.version}", not "${version}"`);
    }
  }
  checkDependencies(errors, `${LOCK} packages[""]`, entries[""], workspaceNames, version);
  for (const pkg of packages) {
    const where = `${LOCK} packages["${pkg.dir}"]`;
    const entry = entries[pkg.dir];
    if (!entry) {
      errors.push(`${where}: is missing; run npm install`);
      continue;
    }
    if (entry.name !== pkg.json.name) {
      errors.push(`${where}: name is "${entry.name}", not "${pkg.json.name}"`);
    }
    if (entry.version !== version) {
      errors.push(`${where}: version is "${entry.version}", not "${version}"`);
    }
    checkDependencies(errors, where, entry, workspaceNames, version);
  }
  return errors;
}

export const CHANGELOG = "CHANGELOG.md";
export const CHANGELOG_DIR = "changelog.d";
export const SUBSECTIONS = ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"];
const RELEASE_HEADING = /^## \[([^\]]+)\] - (\d{4}-\d{2}-\d{2})$/;
export const LINK_DEFINITION = /^ {0,3}\[([^\]]+)\]:\s*\S/;

/**
 * Tracks CommonMark code fences line by line and reports whether a fence stays
 * open at the end.
 */
function fenceTracker() {
  let open = null;
  return {
    line(text) {
      const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
      if (!open) {
        if (!m || (m[1][0] === "`" && m[2].includes("`"))) return false;
        open = { char: m[1][0], length: m[1].length };
        return true;
      }
      if (m && m[1][0] === open.char && m[1].length >= open.length && m[2].trim() === "") {
        open = null;
      }
      return true;
    },
    isOpen() {
      return open !== null;
    },
  };
}

/**
 * Returns a function that says, line by line, whether a line is code: inside a
 * fence or a fence delimiter. As in CommonMark, a fence closes only with the
 * same character, at least as many of them, and nothing after; an unclosed
 * fence runs to the end.
 */
export function codeFences() {
  return fenceTracker().line;
}

/** The label of a link reference definition, normalized as CommonMark matches it. */
export function linkLabel(label) {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Every link reference definition outside code fences, by normalized label. */
export function linkDefinitions(text) {
  const isCode = codeFences();
  const definitions = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = isCode(line) ? null : LINK_DEFINITION.exec(line);
    if (m && !definitions.has(linkLabel(m[1]))) definitions.set(linkLabel(m[1]), line.trim());
  }
  return definitions;
}

function realDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

/**
 * Splits CHANGELOG.md into its `## ` sections, ignoring headings inside code
 * fences and leaving out link reference definitions (linkDefinitions has them). Each section keeps its body
 * lines, its `### ` subsections, and any problem found, with line numbers.
 */
export function parseChangelog(text) {
  const lines = text.split(/\r?\n/);
  const sections = [];
  const isCode = codeFences();
  let current;
  lines.forEach((line, i) => {
    const fence = isCode(line);
    if (!fence && line.startsWith("## ")) {
      current = { heading: line, line: i + 1, body: [], subsections: [], deep: [] };
      const release = RELEASE_HEADING.exec(line);
      if (line === "## Unreleased") current.kind = "unreleased";
      else if (release)
        Object.assign(current, { kind: "release", version: release[1], date: release[2] });
      else current.kind = "other";
      sections.push(current);
      return;
    }
    if (!current || (!fence && LINK_DEFINITION.test(line))) return;
    current.body.push(line);
    // Structure comes only from lines outside code fences.
    const subsection = !fence && line.startsWith("### ");
    if (subsection) current.subsections.push({ name: line.slice(4), line: i + 1 });
    if (!fence && /^#{4,} /.test(line)) current.deep.push(i + 1);
    if (current.subsections.length === 0 && current.loose === undefined && line.trim() !== "") {
      current.loose = i + 1; // content before the first subsection
    }
  });
  return sections;
}

/** Every problem with CHANGELOG.md's structure, as "CHANGELOG.md:line: message". */
export function checkChangelog(text, version) {
  const errors = [];
  const at = (line, message) => errors.push(`${CHANGELOG}:${line}: ${message}`);
  const sections = parseChangelog(text);
  if (sections[0]?.kind !== "unreleased") {
    at(sections[0]?.line ?? 1, 'the first "## " section must be "## Unreleased"');
  }
  const seen = new Map();
  let previous;
  for (const section of sections) {
    if (section.kind === "other") {
      at(
        section.line,
        `"${section.heading}" is neither "## Unreleased" nor "## [X.Y.Z] - YYYY-MM-DD"`,
      );
      continue;
    }
    if (section.kind === "unreleased" && section !== sections[0]) {
      at(section.line, '"## Unreleased" must come first, and only once');
    }
    if (section.kind === "release") {
      if (!SEMVER.test(section.version)) {
        at(section.line, `"${section.version}" is not a product version`);
      } else {
        if (seen.has(section.version)) {
          at(
            section.line,
            `${section.version} already has a section at line ${seen.get(section.version)}`,
          );
        }
        seen.set(section.version, section.line);
        if (previous && compareVersions(section.version, previous) > 0) {
          at(section.line, `${section.version} must come after ${previous}: newest release first`);
        }
        previous = section.version;
      }
      if (!realDate(section.date)) at(section.line, `"${section.date}" is not a date`);
    }
    const names = new Set();
    for (const sub of section.subsections) {
      if (!SUBSECTIONS.includes(sub.name)) {
        at(
          sub.line,
          `"### ${sub.name}" is not one of ${SUBSECTIONS.map((n) => `"### ${n}"`).join(", ")}`,
        );
      } else if (names.has(sub.name)) {
        at(sub.line, `a second "### ${sub.name}" in "${section.heading}"`);
      }
      names.add(sub.name);
    }
    if (section.loose !== undefined) {
      at(section.loose, `an entry outside a subsection of "${section.heading}"`);
    }
    for (const line of section.deep) at(line, "headings below ### are not used");
  }
  // Every version above 0.0.0 has a section of its own, a release candidate
  // included (Danny, 2026-11-24).
  if (
    typeof version === "string" &&
    SEMVER.test(version) &&
    version !== "0.0.0" &&
    !seen.has(version)
  ) {
    at(
      1,
      `the product version is ${version}, but there is no "## [${version}] - YYYY-MM-DD" section`,
    );
  }
  return errors;
}

function trimBlankLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start += 1;
  while (end > start && lines[end - 1].trim() === "") end -= 1;
  return lines.slice(start, end);
}

/**
 * Parses one `changelog.d/*.md` fragment. Fragments use either Keep a Changelog
 * `### <Subsection>` headings or bare content (folded under `### Changed`).
 */
export function parseChangelogFragment(path, text) {
  const errors = [];
  if (typeof text !== "string" || text.trim() === "") {
    return { path, sections: [], errors: [`${path}: fragment is empty`] };
  }
  const fence = fenceTracker();
  const sections = [];
  const seen = new Set();
  const bareLines = [];
  let current = null;
  let loose = null;
  text.split(/\r?\n/).forEach((line, i) => {
    const inFence = fence.line(line);
    if (!inFence) {
      if (line.startsWith("## ")) {
        errors.push(`${path}:${i + 1}: "## " headings are not allowed in fragments`);
        return;
      }
      if (/^#{4,} /.test(line)) {
        errors.push(`${path}:${i + 1}: headings below ### are not used`);
        return;
      }
      if (line.startsWith("### ")) {
        const name = line.slice(4);
        if (!SUBSECTIONS.includes(name)) {
          errors.push(
            `${path}:${i + 1}: "### ${name}" is not one of ${SUBSECTIONS.map((n) => `"### ${n}"`).join(", ")}`,
          );
        } else if (seen.has(name)) {
          errors.push(`${path}:${i + 1}: a second "### ${name}" in fragment`);
        }
        seen.add(name);
        current = { name, line: i + 1, lines: [] };
        sections.push(current);
        return;
      }
    }
    if (current) {
      current.lines.push(line);
    } else {
      if (loose === null && line.trim() !== "") loose = i + 1;
      bareLines.push(line);
    }
  });
  if (fence.isOpen()) errors.push(`${path}: unclosed code fence`);
  if (sections.length > 0) {
    if (loose !== null) {
      errors.push(`${path}:${loose}: text appears before the first "### " subsection`);
    }
    const normalized = sections.map((section) => {
      const body = trimBlankLines(section.lines).join("\n");
      if (body.trim() === "")
        errors.push(`${path}:${section.line}: "### ${section.name}" is empty`);
      return { name: section.name, body };
    });
    return { path, sections: normalized, errors };
  }
  const body = trimBlankLines(bareLines).join("\n");
  return { path, sections: body.trim() === "" ? [] : [{ name: "Changed", body }], errors };
}

/** Loads and validates every fragment under `changelog.d/`. Missing directory is valid. */
export function loadChangelogFragments(rootDir) {
  const dirPath = join(rootDir, CHANGELOG_DIR);
  let dirStat;
  try {
    dirStat = lstatSync(dirPath);
  } catch (error) {
    if (error.code === "ENOENT") return { fragments: [], errors: [] };
    return { fragments: [], errors: [`${CHANGELOG_DIR}: could not inspect directory`] };
  }
  if (dirStat.isSymbolicLink()) {
    return { fragments: [], errors: [`${CHANGELOG_DIR}: must be a directory, not a symlink`] };
  }
  if (!dirStat.isDirectory()) {
    return { fragments: [], errors: [`${CHANGELOG_DIR}: must be a directory`] };
  }
  const realRoot = realpathSync(rootDir);
  if (!isStrictlyInside(realRoot, realpathSync(dirPath))) {
    return { fragments: [], errors: [`${CHANGELOG_DIR}: resolves outside the repository`] };
  }
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );
  } catch {
    return { fragments: [], errors: [`${CHANGELOG_DIR}: could not list fragments`] };
  }
  const fragments = [];
  const errors = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") && !entry.name.endsWith(".md")) continue;
    const path = `${CHANGELOG_DIR}/${entry.name}`;
    if (!entry.name.endsWith(".md")) {
      errors.push(`${path}: only *.md fragment files are allowed`);
      continue;
    }
    if (entry.isSymbolicLink()) {
      errors.push(`${path}: must be a regular file, not a symlink`);
      continue;
    }
    if (!entry.isFile()) {
      errors.push(`${path}: must be a regular file`);
      continue;
    }
    const fullPath = join(rootDir, path);
    if (!isStrictlyInside(realRoot, realpathSync(fullPath))) {
      errors.push(`${path}: resolves outside the repository`);
      continue;
    }
    let text;
    try {
      text = readFileSync(fullPath, "utf8");
    } catch {
      errors.push(`${path}: could not read fragment`);
      continue;
    }
    const parsed = parseChangelogFragment(path, text);
    errors.push(...parsed.errors);
    fragments.push({ path: parsed.path, sections: parsed.sections });
  }
  return { fragments, errors };
}

/** Returns every problem with `changelog.d/*.md` fragments. */
export function checkChangelogFragments(rootDir) {
  return loadChangelogFragments(rootDir).errors;
}

export const CONTRACTS_DIR = "specs/integration-contracts";

/** Every schema file in the contracts folder must have a row in the README's contracts table. */
export function checkContractsTable(rootDir) {
  const readme = `${CONTRACTS_DIR}/README.md`;
  let text;
  let files;
  try {
    files = readdirSync(join(rootDir, CONTRACTS_DIR)).filter((f) => f.endsWith(".schema.json"));
  } catch {
    return [`${CONTRACTS_DIR}: could not list the contract schemas`];
  }
  try {
    text = readFileSync(join(rootDir, readme), "utf8");
  } catch {
    return [`${readme}: could not read the contracts table`];
  }
  const rows = new Map();
  const isCode = codeFences();
  for (const line of text.split(/\r?\n/)) {
    if (isCode(line)) continue;
    const cells = line.split("|").map((c) => c.trim());
    const file = /^`([^`]+\.schema\.json)`$/.exec(cells[2] ?? "");
    if (line.startsWith("|") && file) rows.set(file[1], cells[3]);
  }
  const errors = [];
  for (const file of files.sort()) {
    if (!rows.has(file)) {
      errors.push(`${readme}: the contracts table has no row for \`${file}\``);
    } else if (!/^(?:v\d+\.\d+\.\d+|Unreleased)$/.test(rows.get(file))) {
      errors.push(
        `${readme}: \`${file}\` first shipped in "${rows.get(file)}"; use vX.Y.Z or Unreleased`,
      );
    }
  }
  return errors;
}

// `collectorVersion: "1.0.0"`, `COLLECTOR_VERSION = '1.0.0'`, or a type that
// pins one, as in `collectorVersion: "0.1.0";`. A type such as
// `collectorVersion: string` or a value such as BUILD_VERSION is fine.
const VERSION_LITERAL = /\bcollector[_-]?version\b["'`]?(?:\s*\])?\s*\??\s*[:=]\s*["'`]/i;
const SOURCE_FILE = /\.(?:[cm]?[jt]s|tsx|jsx)$/;

function sourceFiles(rootDir, dir) {
  let entries;
  try {
    entries = readdirSync(join(rootDir, dir), { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory() && entry.name !== "node_modules") {
      files.push(...sourceFiles(rootDir, path));
    } else if (entry.isFile() && SOURCE_FILE.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

/** Every hand-typed Collector version in a workspace package's src, as "file:line: message". */
export function checkSources(rootDir, { packages }) {
  const errors = [];
  for (const pkg of packages) {
    for (const path of sourceFiles(rootDir, `${pkg.dir}/src`)) {
      const lines = readFileSync(join(rootDir, path), "utf8").split(/\r?\n/);
      lines.forEach((line, i) => {
        if (VERSION_LITERAL.test(line)) {
          errors.push(
            `${path}:${i + 1}: a hand-typed Collector version; use BUILD_VERSION from @zs-home/shared-contracts`,
          );
        }
      });
    }
  }
  return errors;
}

export function repositoryRoot() {
  return fileURLToPath(new URL("..", import.meta.url));
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  let errors;
  let workspace;
  try {
    workspace = loadWorkspace(repositoryRoot());
    const root = repositoryRoot();
    errors = [
      ...checkWorkspace(workspace),
      ...checkSources(root, workspace),
      ...checkChangelog(readFileSync(join(root, CHANGELOG), "utf8"), workspace.root.json.version),
      ...checkChangelogFragments(root),
      ...checkContractsTable(root),
    ];
  } catch (error) {
    errors = [error.message];
  }
  if (errors.length > 0) {
    console.error("Version check failed:");
    for (const error of errors) console.error(`  ${error}`);
    console.error("Change the product version only with: node scripts/version.mjs <version>.");
    process.exit(1);
  }
  console.log(
    `Versions agree: ${workspace.root.json.version} in ${ROOT}, ` +
      `${workspace.packages.length} workspace packages and ${LOCK}.`,
  );
}
