// Tests for the lockstep product version: scripts/check-versions.mjs and
// scripts/version.mjs (versioning spec, test matrix). They use Node only, so
// CI runs them before Node setup, next to the check itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import * as checkVersions from "./check-versions.mjs";
import {
  CONTRACTS_DIR,
  checkChangelog,
  checkContractsTable,
  checkSources,
  checkWorkspace,
  compareVersions,
  parseChangelog,
  loadWorkspace,
  repositoryRoot,
  workspaceDirectories,
} from "./check-versions.mjs";
import * as versionScript from "./version.mjs";
import { VersionRefused, planVersion, writePlan } from "./version.mjs";
import { releaseNotes } from "./release-notes.mjs";

const repo = repositoryRoot();

// A version above `version`: the next minor. Tests that bump a copy of the
// repository use it, so they pass at whatever version the repository is.
function nextMinor(version) {
  const [major, minor] = version.split(/[.-]/);
  return `${major}.${Number(minor) + 1}.0`;
}

function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), "homer-versions-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function write(dir, path, json) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), JSON.stringify(json, null, 2) + "\n");
}

function read(dir, path) {
  return JSON.parse(readFileSync(join(dir, path), "utf8"));
}

// Copies the repository's package files, and these two scripts, into `dir`.
function copyRepository(dir) {
  const contracts = readdirSync(join(repo, CONTRACTS_DIR))
    .filter((file) => file === "README.md" || file.endsWith(".schema.json"))
    .map((file) => `${CONTRACTS_DIR}/${file}`);
  const files = ["package.json", "package-lock.json", ...contracts];
  for (const name of readdirSync(join(repo, "packages"))) {
    try {
      readFileSync(join(repo, "packages", name, "package.json"));
      files.push(`packages/${name}/package.json`);
    } catch {
      // not a workspace package
    }
  }
  for (const file of [
    ...files,
    "CHANGELOG.md",
    "scripts/check-versions.mjs",
    "scripts/version.mjs",
    "scripts/release-notes.mjs",
  ]) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    cpSync(join(repo, file), join(dir, file));
  }
}

// A small workspace: `a` depends on `b`; the lock matches.
function fixture(dir, version = "0.1.0") {
  write(dir, "package.json", {
    name: "homer",
    version,
    private: true,
    workspaces: ["packages/*"],
  });
  write(dir, "packages/a/package.json", {
    name: "@zs-home/a",
    version,
    private: true,
    dependencies: { "@zs-home/b": version, jose: "6.2.18" },
  });
  write(dir, "packages/b/package.json", { name: "@zs-home/b", version, private: true });
  mkdirSync(join(dir, "packages/not-a-package"), { recursive: true });
  write(dir, "package-lock.json", {
    name: "homer",
    version,
    lockfileVersion: 3,
    requires: true,
    packages: {
      "": { name: "homer", version, workspaces: ["packages/*"] },
      "node_modules/@zs-home/a": { resolved: "packages/a", link: true },
      "node_modules/@zs-home/b": { resolved: "packages/b", link: true },
      "packages/a": {
        name: "@zs-home/a",
        version,
        dependencies: { "@zs-home/b": version, jose: "6.2.18" },
      },
      "packages/b": { name: "@zs-home/b", version },
    },
  });
}

function snapshot(dir) {
  const out = {};
  for (const path of [
    "package.json",
    "package-lock.json",
    "packages/a/package.json",
    "packages/b/package.json",
  ]) {
    out[path] = readFileSync(join(dir, path), "utf8");
  }
  return out;
}

function check(dir) {
  return checkWorkspace(loadWorkspace(dir));
}

test("the repository's versions agree", () => {
  assert.deepEqual(check(repo), []);
});

test("the repository's package files round-trip byte for byte", () => {
  // planVersion rewrites files with JSON.stringify; that must match their format.
  const { root, packages, lock } = loadWorkspace(repo);
  for (const file of [root, ...packages, lock]) {
    assert.equal(JSON.stringify(file.json, null, 2) + "\n", file.text, file.path);
  }
});

test("version.mjs from the repository's version sets every version field", (t) => {
  const dir = temporary(t);
  copyRepository(dir);
  const before = loadWorkspace(dir);
  const next = nextMinor(before.root.json.version);
  const workspaceNames = new Set(before.packages.map((p) => p.json.name));
  const plan = planVersion(before, next);
  writePlan(dir, plan);

  const after = loadWorkspace(dir);
  assert.deepEqual(checkWorkspace(after), []);
  assert.equal(after.root.json.version, next);
  assert.ok(after.packages.length > 0);
  for (const pkg of after.packages) assert.equal(pkg.json.version, next, pkg.path);
  let internal = 0;
  for (const pkg of after.packages) {
    for (const [name, range] of Object.entries(pkg.json.dependencies ?? {})) {
      if (!workspaceNames.has(name)) continue;
      internal += 1;
      assert.equal(range, next, `${pkg.path} ${name}`);
      assert.equal(after.lock.json.packages[pkg.dir].dependencies[name], next);
    }
  }
  assert.ok(internal > 0, "the repository has internal dependencies");
  assert.equal(after.lock.json.version, next);
  assert.equal(after.lock.json.packages[""].version, next);
  for (const pkg of after.packages) {
    assert.equal(after.lock.json.packages[pkg.dir].version, next, pkg.dir);
  }
  // Every workspace package, the root and the lock changed; nothing else did.
  assert.equal(plan.length, after.packages.length + 2);
  // External dependencies keep their exact versions.
  for (const pkg of before.packages) {
    for (const [name, range] of Object.entries(pkg.json.dependencies ?? {})) {
      if (!workspaceNames.has(name)) {
        assert.equal(read(dir, pkg.path).dependencies[name], range);
      }
    }
  }
});

test("version.mjs refuses a bad or lower version and changes nothing", async (t) => {
  for (const next of [
    "0.0.9",
    "0.1.0",
    "0.1.0-rc.1",
    "banana",
    "v0.2.0",
    "0.2.0+abc1234",
    "01.2.3",
    "1.2",
    "",
  ]) {
    await t.test(JSON.stringify(next), (t) => {
      const dir = temporary(t);
      fixture(dir, "0.1.0");
      const before = snapshot(dir);
      assert.throws(() => planVersion(loadWorkspace(dir), next), VersionRefused);
      assert.deepEqual(snapshot(dir), before);
    });
  }
});

test("version.mjs says why a tag or a build version is refused", (t) => {
  const dir = temporary(t);
  fixture(dir, "0.1.0");
  const workspace = loadWorkspace(dir);
  assert.throws(() => planVersion(workspace, "v0.2.0"), /without the "v"/);
  assert.throws(() => planVersion(workspace, "0.2.0+abc1234"), /no build metadata/);
  assert.throws(() => planVersion(workspace, "0.0.9"), /not above the current version "0\.1\.0"/);
});

test("version.mjs accepts a release candidate and then its release", (t) => {
  const dir = temporary(t);
  fixture(dir, "0.0.0");
  for (const next of ["0.1.0-rc.1", "0.1.0-rc.2", "0.1.0", "0.1.1", "1.0.0"]) {
    writePlan(dir, planVersion(loadWorkspace(dir), next));
    assert.deepEqual(check(dir), []);
    assert.equal(read(dir, "packages/a/package.json").dependencies["@zs-home/b"], next);
  }
});

test("version.mjs refuses a workspace that already disagrees", (t) => {
  const dir = temporary(t);
  fixture(dir, "0.1.0");
  const b = read(dir, "packages/b/package.json");
  write(dir, "packages/b/package.json", { ...b, version: "0.2.0" });
  const before = snapshot(dir);
  assert.throws(() => planVersion(loadWorkspace(dir), "0.3.0"), /already disagrees/);
  assert.deepEqual(snapshot(dir), before);
});

test("check-versions names the file that disagrees", async (t) => {
  const cases = [
    {
      name: "a package at another version",
      change: (dir) =>
        write(dir, "packages/b/package.json", {
          name: "@zs-home/b",
          version: "0.2.0",
          private: true,
        }),
      error: 'packages/b/package.json: version is "0.2.0", not "0.1.0"',
    },
    {
      name: "an internal dependency left at 0.0.0",
      change: (dir) => {
        const a = read(dir, "packages/a/package.json");
        a.dependencies["@zs-home/b"] = "0.0.0";
        write(dir, "packages/a/package.json", a);
      },
      error: 'packages/a/package.json: dependencies.@zs-home/b is "0.0.0", not "0.1.0"',
    },
    {
      name: "an internal dev dependency as a range",
      change: (dir) => {
        const a = read(dir, "packages/a/package.json");
        a.devDependencies = { "@zs-home/b": "^0.1.0" };
        write(dir, "packages/a/package.json", a);
      },
      error: 'packages/a/package.json: devDependencies.@zs-home/b is "^0.1.0", not "0.1.0"',
    },
    {
      name: "a lock entry at another version",
      change: (dir) => {
        const lock = read(dir, "package-lock.json");
        lock.packages["packages/b"].version = "0.0.0";
        write(dir, "package-lock.json", lock);
      },
      error: 'package-lock.json packages["packages/b"]: version is "0.0.0", not "0.1.0"',
    },
    {
      name: "a lock dependency at another version",
      change: (dir) => {
        const lock = read(dir, "package-lock.json");
        lock.packages["packages/a"].dependencies["@zs-home/b"] = "0.0.0";
        write(dir, "package-lock.json", lock);
      },
      error:
        'package-lock.json packages["packages/a"]: dependencies.@zs-home/b is "0.0.0", not "0.1.0"',
    },
    {
      name: "a workspace missing from the lock",
      change: (dir) => {
        const lock = read(dir, "package-lock.json");
        delete lock.packages["packages/b"];
        write(dir, "package-lock.json", lock);
      },
      error: 'package-lock.json packages["packages/b"]: is missing; run npm install',
    },
    {
      name: "a lock for another root name",
      change: (dir) => {
        const lock = read(dir, "package-lock.json");
        lock.name = "home";
        write(dir, "package-lock.json", lock);
      },
      error: 'package-lock.json: name is "home", not "homer"',
    },
    {
      name: "no lock file",
      change: (dir) => rmSync(join(dir, "package-lock.json")),
      error: "package-lock.json: is missing",
    },
    {
      name: "a package that is not private",
      change: (dir) =>
        write(dir, "packages/b/package.json", { name: "@zs-home/b", version: "0.1.0" }),
      error: 'packages/b/package.json: "private" must be true',
    },
    {
      name: "a root with no version",
      change: (dir) => {
        const { version: _v, ...root } = read(dir, "package.json");
        write(dir, "package.json", root);
      },
      error: 'package.json: has no "version"; the product version lives here',
    },
    {
      name: "a root version with build metadata",
      change: (dir) =>
        write(dir, "package.json", { ...read(dir, "package.json"), version: "0.1.0+abc" }),
      error: 'package.json: version "0.1.0+abc" is not SemVer without build metadata',
    },
    {
      name: "two packages with one name",
      change: (dir) =>
        write(dir, "packages/b/package.json", {
          name: "@zs-home/a",
          version: "0.1.0",
          private: true,
        }),
      error: 'packages/b/package.json: name "@zs-home/a" is also used by packages/a/package.json',
    },
  ];
  for (const c of cases) {
    await t.test(c.name, (t) => {
      const dir = temporary(t);
      fixture(dir, "0.1.0");
      assert.deepEqual(check(dir), []);
      c.change(dir);
      assert.ok(check(dir).includes(c.error), `${c.error}\n  got: ${check(dir).join("\n  ")}`);
    });
  }
});

test("a hand-typed Collector version in src fails, naming the file and line", (t) => {
  const dir = temporary(t);
  fixture(dir);
  const file = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  file(
    "packages/a/src/mapper.ts",
    [
      'import { BUILD_VERSION } from "@zs-home/shared-contracts/workers";',
      "export const provenance = {",
      '  collector: "homer-a",',
      "  collectorVersion: BUILD_VERSION,",
      "};",
      "export interface P {",
      "  collectorVersion: string;",
      "  collectorVersion?: string;",
      "}",
      "",
    ].join("\n"),
  );
  file("packages/a/test/mapper.test.ts", 'const expected = { collectorVersion: "1.0.0" };\n');
  file("packages/a/src/node_modules/x/index.js", 'export const collectorVersion = "1.0.0";\n');
  file("packages/b/README.md", 'collectorVersion: "1.0.0"\n');
  assert.deepEqual(checkSources(dir, loadWorkspace(dir)), []);

  file("packages/a/src/deep/old.ts", 'export const x = 1;\n    collectorVersion: "1.0.0",\n');
  file("packages/b/src/constants.mjs", "export const COLLECTOR_VERSION = '0.1.0';\n");
  file("packages/b/src/types.ts", 'export type T = { collectorVersion?: "0.1.0" };\n');
  file("packages/b/src/template.js", "export const v = { collectorVersion: `1.${0}` };\n");
  file("packages/a/src/quoted.ts", 'export const v = { "collectorVersion": "1.0.0" };\n');
  file("packages/a/src/bracket.ts", 'obj["collectorVersion"] = "1.0.0";\n');
  file("packages/a/src/headers.ts", 'headers["x-collector-version"] = "1.0.0";\n');
  const message =
    "a hand-typed Collector version; use BUILD_VERSION from @zs-home/shared-contracts";
  assert.deepEqual(checkSources(dir, loadWorkspace(dir)), [
    `packages/a/src/bracket.ts:1: ${message}`,
    `packages/a/src/deep/old.ts:2: ${message}`,
    `packages/a/src/headers.ts:1: ${message}`,
    `packages/a/src/quoted.ts:1: ${message}`,
    `packages/b/src/constants.mjs:1: ${message}`,
    `packages/b/src/template.js:1: ${message}`,
    `packages/b/src/types.ts:1: ${message}`,
  ]);
});

test("the repository's sources type no Collector version by hand", () => {
  assert.deepEqual(checkSources(repo, loadWorkspace(repo)), []);
});

const CHANGELOG_OK = [
  "# Changelog",
  "",
  "Intro.",
  "",
  "## Unreleased",
  "",
  "### Added",
  "",
  "- Something new.",
  "",
  "## [0.2.0] - 2026-12-01",
  "",
  "### Added",
  "",
  "- Notes for 0.2.0.",
  "",
  "```md",
  "## Not a heading inside a fence",
  "### Nor a subsection",
  "#### Nor a deep heading",
  "```",
  "",
  "### Fixed",
  "",
  "- A fix.",
  "",
  "## [0.1.0] - 2026-11-24",
  "",
  "### Security",
  "",
  "- Notes for 0.1.0.",
  "",
  "[0.2.0]: https://github.com/Zero-State-LLC/Homer/compare/v0.1.0...v0.2.0",
  "[0.1.0]: https://github.com/Zero-State-LLC/Homer/releases/tag/v0.1.0",
  "",
].join("\n");

test("the repository's CHANGELOG and contracts table pass", () => {
  const { root } = loadWorkspace(repo);
  assert.deepEqual(
    checkChangelog(readFileSync(join(repo, "CHANGELOG.md"), "utf8"), root.json.version),
    [],
  );
  assert.deepEqual(checkContractsTable(repo), []);
});

test("a well-formed CHANGELOG passes at each of its versions", () => {
  for (const version of ["0.0.0", "0.1.0", "0.2.0"]) {
    assert.deepEqual(checkChangelog(CHANGELOG_OK, version), [], version);
  }
});

test("a release candidate needs a section of its own, in order", () => {
  const missing = 'no "## [0.3.0-rc.1] - YYYY-MM-DD" section';
  assert.ok(checkChangelog(CHANGELOG_OK, "0.3.0-rc.1").some((e) => e.includes(missing)));
  const withSections = (...versions) =>
    CHANGELOG_OK.replace(
      "## [0.2.0] - 2026-12-01",
      [
        ...versions.map((v) => `## [${v}] - 2026-12-05\n\n### Fixed\n\n- In ${v}.\n`),
        "## [0.2.0] - 2026-12-01",
      ].join("\n"),
    );
  assert.deepEqual(checkChangelog(withSections("0.3.0-rc.1"), "0.3.0-rc.1"), []);
  assert.deepEqual(checkChangelog(withSections("0.3.0", "0.3.0-rc.2", "0.3.0-rc.1"), "0.3.0"), []);
  assert.ok(
    checkChangelog(withSections("0.3.0-rc.1", "0.3.0-rc.2"), "0.3.0-rc.2").some((e) =>
      e.includes("0.3.0-rc.2 must come after 0.3.0-rc.1: newest release first"),
    ),
  );
  assert.equal(
    releaseNotes(withSections("0.3.0-rc.1"), "v0.3.0-rc.1"),
    "### Fixed\n\n- In 0.3.0-rc.1.\n",
  );
});

test("check-versions names each CHANGELOG problem by line", async (t) => {
  const cases = [
    [
      "a release with no section",
      CHANGELOG_OK,
      "0.3.0",
      'CHANGELOG.md:1: the product version is 0.3.0, but there is no "## [0.3.0] - YYYY-MM-DD" section',
    ],
    [
      "an entry directly under Unreleased",
      CHANGELOG_OK.replace("## Unreleased\n", "## Unreleased\n\n- Loose.\n"),
      "0.0.0",
      'CHANGELOG.md:7: an entry outside a subsection of "## Unreleased"',
    ],
    [
      "a subsection Keep a Changelog does not have",
      CHANGELOG_OK.replace("### Fixed", "### Fixes"),
      "0.0.0",
      'CHANGELOG.md:23: "### Fixes" is not one of "### Added", "### Changed", "### Deprecated", "### Removed", "### Fixed", "### Security"',
    ],
    [
      "a subsection twice in one section",
      CHANGELOG_OK.replace("### Fixed", "### Added"),
      "0.0.0",
      'CHANGELOG.md:23: a second "### Added" in "## [0.2.0] - 2026-12-01"',
    ],
    [
      "releases out of order",
      CHANGELOG_OK.replace("## [0.2.0] - 2026-12-01", "## [0.0.9] - 2026-12-01"),
      "0.0.0",
      "CHANGELOG.md:27: 0.1.0 must come after 0.0.9: newest release first",
    ],
    [
      "a release listed twice",
      CHANGELOG_OK.replace("## [0.2.0] - 2026-12-01", "## [0.1.0] - 2026-12-01"),
      "0.0.0",
      "CHANGELOG.md:27: 0.1.0 already has a section at line 11",
    ],
    [
      "a date that does not exist",
      CHANGELOG_OK.replace("2026-12-01", "2026-02-30"),
      "0.0.0",
      'CHANGELOG.md:11: "2026-02-30" is not a date',
    ],
    [
      "a heading in another form",
      CHANGELOG_OK.replace("## [0.1.0] - 2026-11-24", "## 0.1.0 (2026-11-24)"),
      "0.0.0",
      'CHANGELOG.md:27: "## 0.1.0 (2026-11-24)" is neither "## Unreleased" nor "## [X.Y.Z] - YYYY-MM-DD"',
    ],
    [
      "Unreleased not first",
      CHANGELOG_OK.replace("## Unreleased\n\n### Added\n\n- Something new.\n\n", ""),
      "0.0.0",
      'CHANGELOG.md:5: the first "## " section must be "## Unreleased"',
    ],
    [
      "a version with a v",
      CHANGELOG_OK.replace("## [0.1.0]", "## [v0.1.0]"),
      "0.0.0",
      'CHANGELOG.md:27: "v0.1.0" is not a product version',
    ],
    [
      "a heading below ###",
      CHANGELOG_OK.replace("- A fix.", "#### Detail"),
      "0.0.0",
      "CHANGELOG.md:25: headings below ### are not used",
    ],
  ];
  for (const [name, text, version, error] of cases) {
    await t.test(name, () => {
      const errors = checkChangelog(text, version);
      assert.ok(errors.includes(error), `${error}\n  got: ${errors.join("\n  ")}`);
    });
  }
});

test("release-notes prints exactly one section's body", () => {
  assert.equal(releaseNotes(CHANGELOG_OK, "v0.1.0"), "### Security\n\n- Notes for 0.1.0.\n");
  assert.equal(releaseNotes(CHANGELOG_OK, "0.1.0"), "### Security\n\n- Notes for 0.1.0.\n");
  assert.equal(
    releaseNotes(CHANGELOG_OK, "v0.2.0"),
    "### Added\n\n- Notes for 0.2.0.\n\n```md\n## Not a heading inside a fence\n### Nor a subsection\n#### Nor a deep heading\n```\n\n### Fixed\n\n- A fix.\n",
  );
  assert.equal(releaseNotes(CHANGELOG_OK, "Unreleased"), "### Added\n\n- Something new.\n");
  assert.throws(() => releaseNotes(CHANGELOG_OK, "v0.3.0"), /no section for 0\.3\.0/);
  assert.throws(() => releaseNotes(CHANGELOG_OK, "banana"), /not a release tag/);
  assert.throws(
    () =>
      releaseNotes(
        CHANGELOG_OK.replace("- Notes for 0.1.0.\n", "").replace("### Security\n", ""),
        "v0.1.0",
      ),
    /is empty/,
  );
});

test("a fence closes only with a matching delimiter", () => {
  const text = CHANGELOG_OK.replace(
    "- Notes for 0.1.0.",
    [
      "- Notes for 0.1.0, with an example:",
      "",
      "  ````md",
      "  ```js",
      "## Example heading",
      "  ```",
      "  ````",
    ].join("\n"),
  );
  assert.deepEqual(checkChangelog(text, "0.1.0"), []);
  assert.match(releaseNotes(text, "v0.1.0"), /## Example heading\n {2}```\n {2}````\n$/);
  // A tilde fence is not closed by backticks, and an unclosed fence runs to the end.
  const tilde = CHANGELOG_OK.replace("- A fix.", "~~~\n```\n## Still code\n~~~");
  assert.deepEqual(checkChangelog(tilde, "0.0.0"), []);
  const unclosed = CHANGELOG_OK.replace("- Notes for 0.1.0.", "```\n## Inside an unclosed fence");
  assert.deepEqual(
    parseChangelog(unclosed).map((s) => s.heading),
    ["## Unreleased", "## [0.2.0] - 2026-12-01", "## [0.1.0] - 2026-11-24"],
  );
});

test("release notes keep the link definitions their references use", () => {
  const text = CHANGELOG_OK.replace(
    "- Notes for 0.1.0.",
    "- Notes for 0.1.0, see [details][Change  One] and [the spec].",
  ).replace(
    "[0.1.0]: https://github.com/Zero-State-LLC/Homer/releases/tag/v0.1.0",
    [
      "[0.1.0]: https://github.com/Zero-State-LLC/Homer/releases/tag/v0.1.0",
      "[change one]: https://example.com/change",
      "[The Spec]: https://example.com/spec",
      "[unused]: https://example.com/unused",
    ].join("\n"),
  );
  assert.deepEqual(checkChangelog(text, "0.1.0"), []);
  assert.equal(
    releaseNotes(text, "v0.1.0"),
    [
      "### Security",
      "",
      "- Notes for 0.1.0, see [details][Change  One] and [the spec].",
      "",
      "[change one]: https://example.com/change",
      "[The Spec]: https://example.com/spec",
      "",
    ].join("\n"),
  );
  // A section with no reference links gets no definitions.
  assert.equal(releaseNotes(text, "Unreleased"), "### Added\n\n- Something new.\n");
});

test("the contracts table must list every schema file", (t) => {
  const dir = temporary(t);
  const table = (rows) =>
    [
      "# Contracts",
      "",
      "| Contract id | Schema file | First shipped |",
      "| --- | --- | --- |",
      ...rows,
      "",
    ].join("\n");
  mkdirSync(join(dir, "specs/integration-contracts"), { recursive: true });
  writeFileSync(join(dir, "specs/integration-contracts/a.v1.schema.json"), "{}");
  writeFileSync(join(dir, "specs/integration-contracts/b.v1.schema.json"), "{}");
  const readme = join(dir, "specs/integration-contracts/README.md");
  writeFileSync(
    readme,
    table([
      "| `home.a/v1` | `a.v1.schema.json` | v0.1.0 |",
      "| `home.b/v1` | `b.v1.schema.json` | Unreleased |",
    ]),
  );
  assert.deepEqual(checkContractsTable(dir), []);
  for (const fence of ["```", "~~~"]) {
    writeFileSync(
      readme,
      [
        table(["| `home.b/v1` | `b.v1.schema.json` | Unreleased |"]),
        fence + "markdown",
        "| `home.a/v1` | `a.v1.schema.json` | v0.1.0 |",
        fence,
        "",
      ].join("\n"),
    );
    assert.deepEqual(checkContractsTable(dir), [
      "specs/integration-contracts/README.md: the contracts table has no row for `a.v1.schema.json`",
    ]);
  }
  writeFileSync(readme, table(["| `home.a/v1` | `a.v1.schema.json` | 0.1.0 |"]));
  assert.deepEqual(checkContractsTable(dir), [
    'specs/integration-contracts/README.md: `a.v1.schema.json` first shipped in "0.1.0"; use vX.Y.Z or Unreleased',
    "specs/integration-contracts/README.md: the contracts table has no row for `b.v1.schema.json`",
  ]);
});

test("missing or unreadable contract table inputs fail the versions check", (t) => {
  const dir = temporary(t);
  copyRepository(dir);
  const contracts = join(dir, CONTRACTS_DIR);
  const readme = join(contracts, "README.md");
  rmSync(readme);
  const missingReadme = [`${CONTRACTS_DIR}/README.md: could not read the contracts table`];
  assert.deepEqual(checkContractsTable(dir), missingReadme);
  const run = spawnSync(process.execPath, [join(dir, "scripts/check-versions.mjs")], {
    encoding: "utf8",
  });
  assert.equal(run.status, 1);
  assert.ok(run.stderr.includes(missingReadme[0]), run.stderr);
  mkdirSync(readme);
  assert.deepEqual(checkContractsTable(dir), missingReadme);

  rmSync(contracts, { recursive: true });
  const missingDirectory = [`${CONTRACTS_DIR}: could not list the contract schemas`];
  assert.deepEqual(checkContractsTable(dir), missingDirectory);
  writeFileSync(contracts, "not a directory");
  assert.deepEqual(checkContractsTable(dir), missingDirectory);
});

test("workspace patterns other than a directory or dir/* are refused", (t) => {
  const dir = temporary(t);
  fixture(dir);
  assert.deepEqual(workspaceDirectories(dir, ["packages/*"]), ["packages/a", "packages/b"]);
  assert.deepEqual(workspaceDirectories(dir, ["packages/a", "packages/a/"]), ["packages/a"]);
  for (const pattern of ["packages/**", "pack*/a", "../elsewhere", "/abs"]) {
    assert.throws(() => workspaceDirectories(dir, [pattern]), /workspace/, pattern);
  }
  assert.throws(() => workspaceDirectories(dir, "packages/*"), /must be a list/);
});

test("workspace globs check symlinked directories and skip hidden children", (t) => {
  const dir = temporary(t);
  fixture(dir);
  renameSync(join(dir, "packages/b"), join(dir, "linked-b"));
  symlinkSync("../linked-b", join(dir, "packages/b"), "dir");
  write(dir, "linked-b/package.json", { ...read(dir, "linked-b/package.json"), version: "1.0.0" });
  write(dir, "packages/.hidden/package.json", { name: "@zs-home/hidden", version: "1.0.0" });
  symlinkSync("missing-target", join(dir, "packages/.hidden-link"), "dir");

  assert.deepEqual(checkWorkspace(loadWorkspace(dir)), [
    'packages/b/package.json: version is "1.0.0", not "0.1.0"',
  ]);

  symlinkSync("missing-target", join(dir, "packages/broken"), "dir");
  assert.throws(() => loadWorkspace(dir), { code: "ENOENT", path: join(dir, "packages/broken") });
});

test("workspace globs reject symlinks outside the repository and deduplicate aliases", (t) => {
  const parent = temporary(t);
  const dir = join(parent, "repo");
  const outside = join(parent, "outside");
  fixture(dir);
  write(outside, "package.json", { name: "@zs-home/escape", version: "0.1.0", private: true });

  symlinkSync("../../outside", join(dir, "packages/escape"), "dir");
  assert.throws(() => workspaceDirectories(dir, ["packages/*"]), /outside the repository/);
  assert.throws(() => workspaceDirectories(dir, ["packages/escape"]), /outside the repository/);
  rmSync(join(dir, "packages/escape"));

  mkdirSync(join(dir, "packages/escape-pkg"));
  symlinkSync("../../../outside/package.json", join(dir, "packages/escape-pkg/package.json"));
  assert.throws(() => workspaceDirectories(dir, ["packages/*"]), /outside the repository/);
  rmSync(join(dir, "packages/escape-pkg"), { recursive: true });

  symlinkSync("b", join(dir, "packages/b-alias"), "dir");
  assert.deepEqual(workspaceDirectories(dir, ["packages/*", "packages/b-alias"]), [
    "packages/a",
    "packages/b",
  ]);
  assert.deepEqual(checkWorkspace(loadWorkspace(dir)), []);

  // A symlinked parent directory that escapes rootDir is also refused.
  const alt = join(parent, "alt");
  fixture(alt);
  rmSync(join(alt, "packages"), { recursive: true });
  symlinkSync("../outside", join(alt, "packages"), "dir");
  assert.throws(() => workspaceDirectories(alt, ["packages/*"]), /outside the repository/);

  // A symlink pointing at the repository root itself is refused as a workspace.
  symlinkSync("../..", join(dir, "packages/root-loop"), "dir");
  assert.throws(() => workspaceDirectories(dir, ["packages/*"]), /outside the repository/);
});

test("writePlan stages all files before replacing any target", (t) => {
  const dir = temporary(t);
  writeFileSync(join(dir, "first.json"), "original");
  assert.throws(
    () =>
      writePlan(dir, [
        { path: "first.json", text: "new" },
        { path: "missing/second.json", text: "new" },
      ]),
    { code: "ENOENT" },
  );
  assert.equal(readFileSync(join(dir, "first.json"), "utf8"), "original");
  assert.deepEqual(readdirSync(dir), ["first.json"]);
});

test("writePlan removes all staged files after a rename fails", (t) => {
  const dir = temporary(t);
  mkdirSync(join(dir, "blocked.json"));
  assert.throws(() =>
    writePlan(dir, [
      { path: "blocked.json", text: "new" },
      { path: "later.json", text: "new" },
    ]),
  );
  assert.deepEqual(readdirSync(dir), ["blocked.json"]);
});

test("writePlan rolls back renamed files and removals on mid-batch failure", (t) => {
  const dir = temporary(t);
  writeFileSync(join(dir, "first.json"), "original");
  mkdirSync(join(dir, "blocked.json"));
  assert.throws(
    () =>
      writePlan(dir, [
        { path: "created.json", text: "new" },
        { path: "first.json", text: "updated" },
        { path: "blocked.json", text: "new" },
      ]),
    { code: "EISDIR" },
  );
  assert.equal(readFileSync(join(dir, "first.json"), "utf8"), "original");
  assert.deepEqual(readdirSync(dir).sort(), ["blocked.json", "first.json"]);

  mkdirSync(join(dir, "changelog.d"));
  writeFileSync(join(dir, "changelog.d/a.md"), "- Note A.\n");
  assert.throws(
    () =>
      writePlan(dir, [{ path: "first.json", text: "updated" }], {
        remove: ["changelog.d/a.md", "changelog.d/missing.md"],
      }),
    { code: "ENOENT" },
  );
  assert.equal(readFileSync(join(dir, "first.json"), "utf8"), "original");
  assert.equal(readFileSync(join(dir, "changelog.d/a.md"), "utf8"), "- Note A.\n");
  assert.deepEqual(readdirSync(join(dir, "changelog.d")), ["a.md"]);
  assert.deepEqual(readdirSync(dir).sort(), ["blocked.json", "changelog.d", "first.json"]);

  assert.throws(
    () => writePlan(dir, [{ path: "../escape.json", text: "nope" }]),
    /outside the repository/,
  );
  assert.throws(
    () =>
      writePlan(dir, [
        { path: "first.json", text: "one" },
        { path: "first.json", text: "two" },
      ]),
    /duplicate/,
  );
});

test("changelog.d fragments are validated and folded into CHANGELOG.md on release", (t) => {
  const dir = temporary(t);
  copyRepository(dir);
  const run = (script, ...args) =>
    spawnSync(process.execPath, [join(dir, "scripts", script), ...args], { encoding: "utf8" });

  // Use an isolated minimal CHANGELOG.md with link reference definitions.
  const baseChangelog = [
    "# Changelog",
    "",
    "## Unreleased",
    "",
    "### Fixed",
    "",
    "- Existing fix with [details][ref].",
    "",
    "[ref]: https://example.com/ref",
    "",
  ].join("\n");
  writeFileSync(join(dir, "CHANGELOG.md"), baseChangelog);
  mkdirSync(join(dir, "changelog.d"), { recursive: true });
  writeFileSync(join(dir, "changelog.d/.keep"), "");
  assert.equal(run("check-versions.mjs").status, 0);

  // Invalid fragments fail check-versions.mjs and refuse version.mjs without changes.
  const badCases = [
    ["empty", "   \n\n"],
    ["release heading", "## [0.1.0] - 2026-12-18\n\n- Bad.\n"],
    ["deep heading", "### Fixed\n\n#### Too deep\n"],
    ["unknown subsection", "### Fixes\n\n- Bad.\n"],
    ["duplicate subsection", "### Fixed\n\n- One.\n\n### Fixed\n\n- Two.\n"],
    ["empty subsection", "### Added\n\n### Fixed\n\n- One.\n"],
    ["mixed bare text", "Loose line.\n\n### Fixed\n\n- One.\n"],
    ["unclosed fence", "```md\n- Never closed.\n"],
  ];
  const beforePkg = readFileSync(join(dir, "package.json"), "utf8");
  for (const [name, content] of badCases) {
    const frag = join(dir, "changelog.d/bad.md");
    writeFileSync(frag, content);
    const checked = run("check-versions.mjs");
    assert.equal(checked.status, 1, `${name}: expected check-versions to fail`);
    assert.ok(checked.stderr.includes("changelog.d/bad.md"), `${name}: ${checked.stderr}`);
    const next = nextMinor(read(dir, "package.json").version);
    const refused = run("version.mjs", next);
    assert.equal(refused.status, 1, `${name}: expected version.mjs to refuse`);
    assert.equal(readFileSync(join(dir, "package.json"), "utf8"), beforePkg, name);
    assert.equal(readFileSync(join(dir, "CHANGELOG.md"), "utf8"), baseChangelog, name);
    rmSync(frag);
  }

  // Symlink fragment is rejected fail-closed.
  writeFileSync(join(dir, "outside-note.md"), "- Sneaky.\n");
  symlinkSync("../outside-note.md", join(dir, "changelog.d/link.md"));
  assert.equal(run("check-versions.mjs").status, 1);
  rmSync(join(dir, "changelog.d/link.md"));
  rmSync(join(dir, "outside-note.md"));

  // Valid fragments (bare bullet, explicit subsections, and fenced ## heading) pass check.
  writeFileSync(join(dir, "changelog.d/a-bare.md"), "- Bare bullet entry.\n");
  writeFileSync(
    join(dir, "changelog.d/b-sections.md"),
    [
      "### Added",
      "",
      "- Added feature.",
      "",
      "### Fixed",
      "",
      "- Fragment fix.",
      "",
      "```md",
      "## Not a release heading",
      "```",
      "",
    ].join("\n"),
  );
  assert.equal(run("check-versions.mjs").status, 0, run("check-versions.mjs").stderr);

  // Release version bump folds fragments + Unreleased, keeps .keep and link defs, deletes fragments.
  const next = nextMinor(read(dir, "package.json").version);
  const bumped = run("version.mjs", next);
  assert.equal(bumped.status, 0, bumped.stderr);
  assert.deepEqual(readdirSync(join(dir, "changelog.d")), [".keep"]);
  const folded = readFileSync(join(dir, "CHANGELOG.md"), "utf8");
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(
    folded,
    [
      "# Changelog",
      "",
      "## Unreleased",
      "",
      `## [${next}] - ${today}`,
      "",
      "### Added",
      "",
      "- Added feature.",
      "",
      "### Changed",
      "",
      "- Bare bullet entry.",
      "",
      "### Fixed",
      "",
      "- Existing fix with [details][ref].",
      "",
      "- Fragment fix.",
      "",
      "```md",
      "## Not a release heading",
      "```",
      "",
      "[ref]: https://example.com/ref",
      "",
    ].join("\n"),
  );
  assert.equal(run("check-versions.mjs").status, 0, run("check-versions.mjs").stderr);
  const notes = run("release-notes.mjs", `v${next}`);
  assert.equal(notes.status, 0, notes.stderr);
  assert.ok(notes.stdout.includes("- Added feature."));
  assert.ok(notes.stdout.includes("- Bare bullet entry."));
  assert.ok(notes.stdout.includes("[ref]: https://example.com/ref"));

  // A changelog.d symlink directory itself is rejected fail-closed.
  rmSync(join(dir, "changelog.d"), { recursive: true });
  mkdirSync(join(dir, "real-changelog-d"));
  symlinkSync("real-changelog-d", join(dir, "changelog.d"), "dir");
  assert.equal(run("check-versions.mjs").status, 1);

  // CRLF line endings are preserved by foldChangelog.
  assert.equal(typeof versionScript.foldChangelog, "function");
  assert.equal(typeof checkVersions.checkChangelogFragments, "function");
  const crlf =
    "# Changelog\r\n\r\n## Unreleased\r\n\r\n## [0.1.0] - 2026-11-24\r\n\r\n### Fixed\r\n\r\n- Old.\r\n";
  const out = versionScript.foldChangelog(
    crlf,
    [{ path: "changelog.d/x.md", sections: [{ name: "Fixed", body: "- New." }] }],
    "0.2.0",
    "2026-12-18",
  );
  assert.ok(out.includes("\r\n## [0.2.0] - 2026-12-18\r\n"));
  assert.ok(!/(?<!\r)\n/.test(out));
});

test("version.mjs refuses folding when CHANGELOG.md is missing or already has target version", (t) => {
  const dir = temporary(t);
  copyRepository(dir);
  const run = (script, ...args) =>
    spawnSync(process.execPath, [join(dir, "scripts", script), ...args], { encoding: "utf8" });
  const next = nextMinor(read(dir, "package.json").version);
  mkdirSync(join(dir, "changelog.d"), { recursive: true });
  writeFileSync(join(dir, "changelog.d/note.md"), "- A note.\n");

  const existingChangelog = [
    "# Changelog",
    "",
    "## Unreleased",
    "",
    `## [${next}] - 2026-12-18`,
    "",
    "### Fixed",
    "",
    "- Already there.",
    "",
  ].join("\n");
  writeFileSync(join(dir, "CHANGELOG.md"), existingChangelog);
  const beforePkg = readFileSync(join(dir, "package.json"), "utf8");
  const dup = run("version.mjs", next);
  assert.equal(dup.status, 1);
  assert.equal(readFileSync(join(dir, "package.json"), "utf8"), beforePkg);
  assert.deepEqual(readdirSync(join(dir, "changelog.d")), ["note.md"]);

  rmSync(join(dir, "CHANGELOG.md"));
  const missing = run("version.mjs", next);
  assert.equal(missing.status, 1);
  assert.equal(readFileSync(join(dir, "package.json"), "utf8"), beforePkg);
  assert.deepEqual(readdirSync(join(dir, "changelog.d")), ["note.md"]);

  // If CHANGELOG.md rename fails mid-batch, package.json rolls back and fragments remain.
  mkdirSync(join(dir, "CHANGELOG.md"));
  const blocked = run("version.mjs", next);
  assert.equal(blocked.status, 1);
  assert.equal(readFileSync(join(dir, "package.json"), "utf8"), beforePkg);
  assert.deepEqual(readdirSync(join(dir, "changelog.d")), ["note.md"]);
});

test("nextMinor is above every version of its minor", () => {
  for (const version of ["0.0.0", "0.1.0", "0.1.0-rc.1", "1.9.3", "1.10.0-beta.2"]) {
    assert.equal(compareVersions(nextMinor(version), version), 1, version);
  }
  assert.equal(nextMinor("1.9.3"), "1.10.0");
});

test("SemVer precedence follows the SemVer 2.0.0 example", () => {
  const ordered = [
    "1.0.0-alpha",
    "1.0.0-alpha.1",
    "1.0.0-alpha.beta",
    "1.0.0-beta",
    "1.0.0-beta.2",
    "1.0.0-beta.11",
    "1.0.0-rc.1",
    "1.0.0",
    "1.0.1",
    "1.1.0",
    "2.0.0",
    "10.0.0",
  ];
  for (let i = 0; i < ordered.length; i += 1) {
    assert.equal(compareVersions(ordered[i], ordered[i]), 0);
    for (let j = i + 1; j < ordered.length; j += 1) {
      assert.equal(compareVersions(ordered[i], ordered[j]), -1, `${ordered[i]} < ${ordered[j]}`);
      assert.equal(compareVersions(ordered[j], ordered[i]), 1, `${ordered[j]} > ${ordered[i]}`);
    }
  }
});

test("the CLIs change the copy, refuse bad input and fail on disagreement", (t) => {
  const dir = temporary(t);
  copyRepository(dir);
  const run = (script, ...args) =>
    spawnSync(process.execPath, [join(dir, "scripts", script), ...args], { encoding: "utf8" });

  assert.equal(run("check-versions.mjs").status, 0);
  const before = readFileSync(join(dir, "package-lock.json"), "utf8");
  for (const args of [[], ["banana"], ["0.1.0", "0.2.0"], ["--help"]]) {
    const result = run("version.mjs", ...args);
    assert.notEqual(result.status, 0, args.join(" "));
    assert.equal(readFileSync(join(dir, "package-lock.json"), "utf8"), before);
  }

  const next = nextMinor(read(dir, "package.json").version);
  const bumped = run("version.mjs", next);
  assert.equal(bumped.status, 0, bumped.stderr);
  assert.ok(bumped.stdout.startsWith(`Homer is now ${next} (was `), bumped.stdout);
  // A release needs its CHANGELOG section: the release pull request turns
  // Unreleased into it and opens a new, empty Unreleased.
  const missing = run("check-versions.mjs");
  assert.equal(missing.status, 1);
  assert.ok(missing.stderr.includes(`no "## [${next}] - YYYY-MM-DD" section`), missing.stderr);
  const changelog = readFileSync(join(dir, "CHANGELOG.md"), "utf8");
  const unreleased = releaseNotes(changelog, "Unreleased");
  writeFileSync(
    join(dir, "CHANGELOG.md"),
    changelog.replace("## Unreleased\n", `## Unreleased\n\n## [${next}] - 2026-11-24\n`),
  );
  assert.equal(run("check-versions.mjs").status, 0, run("check-versions.mjs").stderr);
  const notes = run("release-notes.mjs", `v${next}`);
  assert.equal(notes.status, 0, notes.stderr);
  assert.equal(notes.stdout, unreleased);
  assert.notEqual(run("release-notes.mjs", "v99.0.0").status, 0);

  const pkg = read(dir, "packages/shared-contracts/package.json");
  write(dir, "packages/shared-contracts/package.json", { ...pkg, version: "0.0.0" });
  const failed = run("check-versions.mjs");
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /packages\/shared-contracts\/package\.json: version is "0\.0\.0"/);
});
