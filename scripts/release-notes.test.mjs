import assert from "node:assert/strict";
import { test } from "node:test";
import { releaseNotes } from "./release-notes.mjs";

function changelog(body, definitions) {
  return ["## [1.2.3] - 2026-12-12", "", body, "", ...definitions, ""].join("\n");
}

test("keeps links after unclosed brackets on the same line or a preceding line", () => {
  const body =
    "### Fixed\n\n- The interval [0, 10) uses [bounds].\n- An unmatched [\n- See [limits].";
  const definitions = [
    "[bounds]: https://example.com/bounds",
    "[limits]: https://example.com/limits",
  ];
  assert.equal(
    releaseNotes(changelog(body, definitions), "v1.2.3"),
    [body, "", ...definitions, ""].join("\n"),
  );
});

test("keeps full, collapsed, and shortcut references, including escaped brackets", () => {
  const body = [
    "### Fixed",
    "",
    "- [Nested [description]][manual]",
    "- [Display \\[text\\]][escaped\\]label]",
    "- [shortcut][] and [case\\[fold]",
    "- \\[literal] and \\\\[even]",
  ].join("\n");
  const definitions = [
    "[manual]: https://example.com/manual",
    "[escaped\\]label]: https://example.com/escaped",
    "[shortcut]: https://example.com/shortcut",
    "[CASE\\[FOLD]: https://example.com/case",
    "[even]: https://example.com/even",
  ];
  const unused = "[literal]: https://example.com/unused";
  assert.equal(
    releaseNotes(changelog(body, [...definitions, unused]), "1.2.3"),
    [body, "", ...definitions, ""].join("\n"),
  );
});
