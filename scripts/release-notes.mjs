#!/usr/bin/env node
// node scripts/release-notes.mjs vX.Y.Z
// node scripts/release-notes.mjs Unreleased
//
// Prints one version's CHANGELOG section for the GitHub Release Danny creates
// for that tag (versioning spec, "Cut a release"): its body without the "## "
// heading, plus the link definitions its reference links use. "Unreleased"
// previews what the next release pull request will turn into a section. It
// reads CHANGELOG.md and changes nothing.
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHANGELOG,
  SEMVER,
  linkDefinitions,
  linkLabel,
  parseChangelog,
  repositoryRoot,
} from "./check-versions.mjs";

function codeFences() {
  let open = null;
  return (line) => {
    const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!open) {
      if (!m || (m[1][0] === "`" && m[2].includes("`"))) return false;
      open = { char: m[1][0], length: m[1].length };
      return true;
    }
    if (m && m[1][0] === open.char && m[1].length >= open.length && m[2].trim() === "") {
      open = null;
    }
    return true;
  };
}

/** The section's body for `which` (a tag, a version, or "Unreleased"), or throws. */
export function releaseNotes(text, which) {
  const unreleased = which === "Unreleased";
  const version = unreleased ? undefined : String(which ?? "").replace(/^v/, "");
  if (!unreleased && !SEMVER.test(version)) {
    throw new Error(`"${which}" is not a release tag such as v0.1.0, or "Unreleased"`);
  }
  // The shared CHANGELOG parser treats every closing bracket as a delimiter.
  // Temporarily protect escaped closing brackets so it can identify their definitions.
  let escapedClose = "\u0000";
  while (text.includes(escapedClose + "\u0001")) escapedClose += "\u0002";
  escapedClose += "\u0001";
  const protectedText = text.replace(/\\[\\\]]/g, (pair) => (pair === "\\]" ? escapedClose : pair));
  const section = parseChangelog(protectedText).find((s) =>
    unreleased ? s.kind === "unreleased" : s.kind === "release" && s.version === version,
  );
  if (!section) {
    throw new Error(
      unreleased
        ? `${CHANGELOG} has no "## Unreleased"`
        : `${CHANGELOG} has no section for ${version}`,
    );
  }
  const body = section.body.join("\n").trim();
  if (body === "") throw new Error(`${CHANGELOG}: "${section.heading}" is empty`);
  // Keep the definitions this section's reference links use, so the notes
  // stand alone. An unused definition would render as nothing, so a label
  // that only looks like a reference does no harm.
  const definitions = linkDefinitions(protectedText);
  const used = new Set();
  const isCode = codeFences();
  const reference =
    /(?<!\\)(?:\\\\)*\[((?:[^[\]\\\r\n]|\\[^\r\n])+)\](?:\[((?:[^[\]\\\r\n]|\\[^\r\n])*)\])?/g;
  for (const line of body.split("\n")) {
    if (isCode(line)) continue;
    for (const [, text, label] of line.matchAll(reference)) {
      used.add(linkLabel(label || text));
    }
  }
  const kept = [...definitions].filter(([label]) => used.has(label)).map(([, line]) => line);
  const notes = kept.length > 0 ? `${body}\n\n${kept.join("\n")}\n` : `${body}\n`;
  return notes.replaceAll(escapedClose, "\\]");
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
  if (args.length !== 1) {
    console.error("usage: node scripts/release-notes.mjs vX.Y.Z | Unreleased");
    process.exit(2);
  }
  try {
    const text = readFileSync(join(repositoryRoot(), CHANGELOG), "utf8");
    process.stdout.write(releaseNotes(text, args[0]));
  } catch (error) {
    console.error(`release-notes: ${error.message}`);
    process.exit(1);
  }
}
