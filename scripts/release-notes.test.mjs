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

test("keeps links after chained undefined brackets and escaped-bracket collapsed links", () => {
  const body = [
    "### Fixed",
    "",
    "- [Outer \\[inner\\]][]",
    "- [first][missing][real]",
    "- [unused-first][second]",
    "- See [target][alias][tail]",
  ].join("\n");
  const definitions = [
    "[outer \\[inner\\]]: https://example.com/outer",
    "[real]: https://example.com/real",
    "[second]: https://example.com/second",
    "[tail]: https://example.com/tail",
  ];
  const unused = [
    "[unused-first]: https://example.com/unused-first",
    "[target]: https://example.com/target",
  ];
  assert.equal(
    releaseNotes(changelog(body, [...definitions, ...unused]), "1.2.3"),
    [body, "", ...definitions, ""].join("\n"),
  );
});

test("ignores bracket tokens inside fenced code blocks and avoids sentinel collisions", () => {
  const body = [
    "### Fixed",
    "",
    "- See [real\\]ref] with literal marker \u0000\u0001.",
    "",
    "```js",
    "const value = items[codeOnly];",
    "```",
  ].join("\n");
  const definitions = ["[real\\]ref]: https://example.com/real"];
  const unused = ["[codeOnly]: https://example.com/code-only"];
  assert.equal(
    releaseNotes(changelog(body, [...definitions, ...unused]), "v1.2.3"),
    [body, "", ...definitions, ""].join("\n"),
  );
});

test("handles CRLF, escaped trailing backslash labels, and mismatched fence lengths", () => {
  const body = [
    "### Fixed",
    "",
    "- See [slash\\\\].",
    "",
    "````md",
    "```",
    "[fenced]: not a link",
    "```",
    "[stillFenced]",
    "````",
    "- See [afterFence].",
  ].join("\n");
  const definitions = [
    "[slash\\\\]: https://example.com/slash",
    "[afterFence]: https://example.com/after",
  ];
  const unused = ["[stillFenced]: https://example.com/fenced"];
  const crlf = changelog(body, [...definitions, ...unused]).replaceAll("\n", "\r\n");
  assert.equal(releaseNotes(crlf, "v1.2.3"), [body, "", ...definitions, ""].join("\n"));
});
