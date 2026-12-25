#!/usr/bin/env node
// node scripts/version.mjs <version>
//
// The only way to change Homer's product version (versioning spec, ADR 012).
// It sets the root package.json, every workspace package, every dependency on
// a workspace package, and the matching fields of package-lock.json. It
// refuses a version that is not SemVer or not above the current one, and a
// workspace that already disagrees, and then it changes nothing.
import {
  closeSync,
  fchmodSync,
  lstatSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHANGELOG,
  DEPENDENCY_FIELDS,
  LINK_DEFINITION,
  SEMVER,
  SUBSECTIONS,
  checkChangelog,
  checkWorkspace,
  codeFences,
  compareVersions,
  isStrictlyInside,
  loadChangelogFragments,
  loadWorkspace,
  parseChangelog,
  repositoryRoot,
} from "./check-versions.mjs";

export class VersionRefused extends Error {}

/** Why `next` cannot become the version after `current`, or undefined if it can. */
export function refusal(next, current) {
  if (typeof next !== "string" || next === "") return "give the new version, as in 0.1.0";
  if (/^v\d/.test(next)) return `"${next}": give the version without the "v"; only tags have it`;
  if (next.includes("+")) {
    return `"${next}": no build metadata; the build adds "+<commit>" to make the Build Version`;
  }
  if (!SEMVER.test(next)) return `"${next}" is not a SemVer version`;
  if (compareVersions(next, current) <= 0) {
    return `"${next}" is not above the current version "${current}"`;
  }
  return undefined;
}

// Keep each file's own indentation and line endings, as npm does.
function serialize(file, json) {
  const indent = /^[ \t]+(?=")/m.exec(file.text)?.[0] ?? "  ";
  const eol = file.text.includes("\r\n") ? "\r\n" : "\n";
  let text = JSON.stringify(json, null, indent);
  if (eol !== "\n") text = text.replace(/\n/g, eol);
  return file.text.endsWith("\n") ? text + eol : text;
}

function setDependencies(manifest, names, version) {
  for (const field of DEPENDENCY_FIELDS) {
    const deps = manifest?.[field];
    if (!deps || typeof deps !== "object") continue;
    for (const name of Object.keys(deps)) if (names.has(name)) deps[name] = version;
  }
}

/**
 * Returns the workspace with every version field set to `next`, as new file
 * texts. It throws VersionRefused, and writes nothing, when it cannot.
 */
export function planVersion(workspace, next) {
  const before = checkWorkspace(workspace);
  if (before.length > 0) {
    throw new VersionRefused(
      ["the workspace already disagrees; fix this first:", ...before].join("\n  "),
    );
  }
  const current = workspace.root.json.version;
  const reason = refusal(next, current);
  if (reason) throw new VersionRefused(reason);

  const clone = (file) => ({ ...file, json: structuredClone(file.json) });
  const root = clone(workspace.root);
  const packages = workspace.packages.map(clone);
  const lock = clone(workspace.lock);
  const names = new Set(packages.map((p) => p.json.name));

  root.json.version = next;
  setDependencies(root.json, names, next);
  for (const pkg of packages) {
    pkg.json.version = next;
    setDependencies(pkg.json, names, next);
  }
  // The check above proved each of these fields exists, so setting them keeps
  // npm's key order.
  lock.json.version = next;
  const entries = lock.json.packages;
  entries[""].version = next;
  setDependencies(entries[""], names, next);
  for (const pkg of packages) {
    entries[pkg.dir].version = next;
    setDependencies(entries[pkg.dir], names, next);
  }

  const after = checkWorkspace({ root, packages, lock });
  if (after.length > 0) {
    throw new Error(["internal error: the new version still disagrees:", ...after].join("\n  "));
  }
  return [root, ...packages, lock]
    .map((file) => ({ path: file.path, text: serialize(file, file.json), old: file.text }))
    .filter((file) => file.text !== file.old)
    .map(({ path, text }) => ({ path, text }));
}

function trimBlankLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start += 1;
  while (end > start && lines[end - 1].trim() === "") end -= 1;
  return lines.slice(start, end);
}

/**
 * Folds `changelog.d/*.md` fragments and any existing `## Unreleased` entries
 * into a new `## [next] - date` section, leaving an empty `## Unreleased`.
 */
export function foldChangelog(changelogText, fragments, next, date) {
  if (!SEMVER.test(next)) throw new VersionRefused(`"${next}" is not a SemVer version`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new VersionRefused(`"${date}" is not YYYY-MM-DD`);
  const eol = changelogText.includes("\r\n") ? "\r\n" : "\n";
  const trailingNewline = changelogText.endsWith("\n");
  const lines = changelogText.split(/\r?\n/);
  if (trailingNewline && lines[lines.length - 1] === "") lines.pop();

  const sections = parseChangelog(changelogText);
  const unreleased = sections[0];
  if (unreleased?.kind !== "unreleased") {
    throw new VersionRefused(`${CHANGELOG}: the first "## " section must be "## Unreleased"`);
  }
  if (sections.some((section) => section.kind === "release" && section.version === next)) {
    throw new VersionRefused(`${CHANGELOG}: already has a section for ${next}`);
  }
  if (unreleased.loose !== undefined) {
    throw new VersionRefused(
      `${CHANGELOG}:${unreleased.loose}: an entry outside a subsection of "## Unreleased"`,
    );
  }
  if (unreleased.deep.length > 0) {
    throw new VersionRefused(`${CHANGELOG}:${unreleased.deep[0]}: headings below ### are not used`);
  }

  const startLine = unreleased.line - 1;
  const endLine = sections[1] ? sections[1].line - 1 : lines.length;
  const isCode = codeFences();
  const linkDefs = [];
  const buckets = new Map();
  const addBlock = (name, block) => {
    if (!SUBSECTIONS.includes(name)) {
      throw new VersionRefused(`${CHANGELOG}: "${name}" is not a Keep a Changelog subsection`);
    }
    if (block.trim() === "") return;
    const list = buckets.get(name) ?? [];
    list.push(block);
    buckets.set(name, list);
  };

  let active = null;
  let activeLines = [];
  const flush = () => {
    if (active !== null) addBlock(active, trimBlankLines(activeLines).join("\n"));
    active = null;
    activeLines = [];
  };
  for (let i = startLine + 1; i < endLine; i += 1) {
    const line = lines[i];
    const inFence = isCode(line);
    if (!inFence && LINK_DEFINITION.test(line)) {
      linkDefs.push(line);
      continue;
    }
    if (!inFence && line.startsWith("### ")) {
      flush();
      active = line.slice(4);
      continue;
    }
    if (active !== null) activeLines.push(line);
  }
  flush();

  const orderedFragments = [...fragments].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  );
  for (const fragment of orderedFragments) {
    for (const section of fragment.sections) {
      addBlock(section.name, section.body.replace(/\r?\n/g, "\n"));
    }
  }

  const replacement = ["## Unreleased", "", `## [${next}] - ${date}`];
  for (const name of SUBSECTIONS) {
    const blocks = buckets.get(name);
    if (!blocks || blocks.length === 0) continue;
    replacement.push("", `### ${name}`);
    for (const block of blocks) replacement.push("", ...block.split("\n"));
  }
  if (linkDefs.length > 0) replacement.push("", ...linkDefs);
  if (sections[1]) replacement.push("");

  const updatedLines = [...lines.slice(0, startLine), ...replacement, ...lines.slice(endLine)];
  const updated = updatedLines.join(eol) + (trailingNewline ? eol : "");
  const errors = checkChangelog(updated, next);
  if (errors.length > 0) {
    throw new VersionRefused(["resulting CHANGELOG.md is invalid:", ...errors].join("\n  "));
  }
  return updated;
}

function resolveInsideRoot(realRoot, relPath) {
  if (typeof relPath !== "string" || relPath === "") {
    throw new Error("writePlan path must be a non-empty relative path");
  }
  const normalized = posix.normalize(relPath);
  if (
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../") ||
    posix.isAbsolute(normalized) ||
    relPath.startsWith("\\")
  ) {
    throw new Error(`writePlan path "${relPath}" is outside the repository`);
  }
  const target = join(realRoot, normalized);
  const parentReal = realpathSync(dirname(target));
  if (parentReal !== realRoot && !isStrictlyInside(realRoot, parentReal)) {
    throw new Error(`writePlan path "${relPath}" resolves outside the repository`);
  }
  try {
    if (!isStrictlyInside(realRoot, realpathSync(target))) {
      throw new Error(`writePlan path "${relPath}" resolves outside the repository`);
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  return target;
}

function createBackup(target, backup, backupsToClean) {
  let stat;
  try {
    stat = lstatSync(target);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  if (!stat.isFile()) return null;
  const mode = stat.mode & 0o777;
  const fd = openSync(backup, "wx", mode);
  backupsToClean.add(backup);
  try {
    fchmodSync(fd, mode);
    writeFileSync(fd, readFileSync(target));
  } finally {
    closeSync(fd);
  }
  return backup;
}

/**
 * Stages every changed file and backup before replacing any target, removes
 * listed fragment files only after all renames succeed, rolls back prior
 * mutations on error, and cleans up temp/backup files without masking errors.
 */
export function writePlan(rootDir, plan, options = {}) {
  const remove = options.remove ?? [];
  const realRoot = realpathSync(rootDir);
  const seenPlan = new Set();
  const seenRemove = new Set();
  const staged = [];
  const removals = [];
  const tempsToClean = new Set();
  const backupsToClean = new Set();

  try {
    for (let i = 0; i < plan.length; i += 1) {
      const { path, text } = plan[i];
      const target = resolveInsideRoot(realRoot, path);
      if (seenPlan.has(target)) throw new Error(`writePlan duplicate target "${path}"`);
      seenPlan.add(target);
      const temporary = `${target}.version-${process.pid}-${i}.tmp`;
      const fd = openSync(temporary, "wx");
      tempsToClean.add(temporary);
      try {
        writeFileSync(fd, text);
      } finally {
        closeSync(fd);
      }
      const backup = createBackup(
        target,
        `${target}.version-${process.pid}-${i}.bak`,
        backupsToClean,
      );
      staged.push({ path, target, temporary, backup, renamed: false });
    }
    for (let i = 0; i < remove.length; i += 1) {
      const path = remove[i];
      const target = resolveInsideRoot(realRoot, path);
      if (seenPlan.has(target) || seenRemove.has(target)) {
        throw new Error(`writePlan duplicate removal "${path}"`);
      }
      seenRemove.add(target);
      const stat = lstatSync(target);
      if (!stat.isFile()) throw new Error(`writePlan cannot remove non-file "${path}"`);
      const backup = createBackup(
        target,
        `${target}.version-${process.pid}-rm-${i}.bak`,
        backupsToClean,
      );
      removals.push({ path, target, backup, removed: false });
    }
    for (const entry of staged) {
      renameSync(entry.temporary, entry.target);
      tempsToClean.delete(entry.temporary);
      entry.renamed = true;
    }
    for (const entry of removals) {
      unlinkSync(entry.target);
      entry.removed = true;
    }
  } catch (error) {
    const rollbackErrors = [];
    for (let i = removals.length - 1; i >= 0; i -= 1) {
      const entry = removals[i];
      if (!entry.removed || !entry.backup) continue;
      try {
        renameSync(entry.backup, entry.target);
        backupsToClean.delete(entry.backup);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    for (let i = staged.length - 1; i >= 0; i -= 1) {
      const entry = staged[i];
      if (!entry.renamed) continue;
      try {
        if (entry.backup) {
          renameSync(entry.backup, entry.target);
          backupsToClean.delete(entry.backup);
        } else {
          rmSync(entry.target, { force: true });
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length > 0) {
      const detail = rollbackErrors.map((e) => e.message).join("; ");
      throw new Error(`${error.message} (rollback failed: ${detail})`, { cause: error });
    }
    throw error;
  } finally {
    for (const temporary of tempsToClean) {
      try {
        rmSync(temporary, { force: true });
      } catch {
        // Keep cleaning remaining staged files and preserve the primary error.
      }
    }
    for (const backup of backupsToClean) {
      try {
        rmSync(backup, { force: true });
      } catch {
        // Keep cleaning remaining backups and preserve the primary error.
      }
    }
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

if (isMain()) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0].startsWith("-")) {
    console.error("usage: node scripts/version.mjs <version>");
    process.exit(2);
  }
  const rootDir = repositoryRoot();
  let plan;
  let remove = [];
  let current;
  try {
    const workspace = loadWorkspace(rootDir);
    current = workspace.root.json.version;
    plan = planVersion(workspace, args[0]);
    const { fragments, errors: fragmentErrors } = loadChangelogFragments(rootDir);
    if (fragmentErrors.length > 0) {
      throw new VersionRefused(["invalid changelog.d fragments:", ...fragmentErrors].join("\n  "));
    }
    if (fragments.length > 0) {
      let changelogText;
      try {
        changelogText = readFileSync(join(rootDir, CHANGELOG), "utf8");
      } catch {
        throw new VersionRefused(`${CHANGELOG}: missing or unreadable while folding changelog.d`);
      }
      const today = new Date().toISOString().slice(0, 10);
      plan.push({ path: CHANGELOG, text: foldChangelog(changelogText, fragments, args[0], today) });
      remove = fragments.map((fragment) => fragment.path);
    }
  } catch (error) {
    console.error(`Refused, nothing changed: ${error.message}`);
    process.exit(1);
  }
  try {
    writePlan(rootDir, plan, { remove });
  } catch (error) {
    console.error(`Could not write the version changes: ${error.message}`);
    process.exit(1);
  }
  const folded = remove.length > 0 ? ` (${remove.length} changelog.d fragments folded)` : "";
  console.log(`Homer is now ${args[0]} (was ${current}). ${plan.length} files changed${folded}:`);
  for (const { path } of plan) console.log(`  ${path}`);
}
