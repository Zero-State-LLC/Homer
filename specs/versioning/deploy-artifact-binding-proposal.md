# Spec amendment proposal — Deploy artifact binding

Author: Zer0StateFry
Date: 2026-11-30
Status: proposed amendment for human review. Not accepted, not built.
Target: [`specs/versioning/spec.md`](../../specs/versioning/spec.md#deploy-a-worker), version 0.1.2 to 0.1.3
Intent: [Versioning and releases](../../docs/intent/versioning-and-releases.md#proposed-outcome), "Deploys name the release". No new intent is needed; this closes a gap inside the accepted one.
Task: ZER-95 (staging deploy receipts)

Links in this file are written as they will read from `specs/versioning/`.

## The gap

The spec's threat model says an untraceable deploy cannot happen. Four things
that decide which bytes run are not yet traced.
[Threat model](../../specs/versioning/spec.md#threat-model)

1. **The Wrangler configuration.** The runbook keeps the environment's
   configuration outside the clone and passes it with `--config`; "its `main`
   points into the clone." Nothing checks that it does. The deploy check never
   reads that file, and the Deploy Receipt does not name it. A configuration
   whose `main` points at another checkout deploys other code under a passing
   check.
   [Runbook step 3](../../docs/deployment/releases.md?plain=1#L95-L104)
2. **The built output.** Workers import other workspace packages through their
   built `dist/`. Git ignores `dist/`, so the clean-tree check does not see it.
   The deploy check reads one generated file, the shared-contracts build info,
   and compares one string. Every other built file is unchecked.
   [Deploy check](../../scripts/deploy-check.mjs#L32-L50) · [`.gitignore`](../../.gitignore#L1-L12)
3. **The upload.** Wrangler bundles and uploads in one command. Nothing
   records which bytes that command sent.
   [Deploy and readback](../../docs/deployment/releases.md?plain=1#L95-L119)
4. **The link between check and receipt.** The receipt has a "Deploy check"
   row that a person types. Nothing ties the receipt to the configuration and
   bytes that were checked and deployed.
   [Receipt format](../../docs/deployment/releases.md#the-deploy-receipt)

No Deploy Receipt exists yet. ZER-95 is open for the first ones. Amending the
format now means the first receipt is already bound and none is reissued.
[Dry run: not done](../../docs/receipts/release-dry-run-v0.1.0-rc.1.md?plain=1#L24-L31)

## Three kinds of evidence

This amendment keeps them apart, in the procedure and on the receipt. One
kind never stands in for another.

| Kind | What it observes | What it does not show |
| --- | --- | --- |
| **Local input checks** | The checkout, the tag, the Build Version, the configuration and the built output, as read on the deploying machine | Which bytes were uploaded. Two matching local checks, one before and one after a deploy, show only that the inputs matched at those two moments |
| **Upload evidence** | The exact modules and upload settings handed to the upload, and the Cloudflare version id the upload returned for them | What the Worker reports once running |
| **Readback evidence** | What the platform and the running Worker report for that version id | How the bytes were produced |

A deploy is **bound** only when all three are present and every join under
"Receipt check" holds. Local input checks alone leave it unbound.

## Proposed amendment

### In "Deploy a Worker", replace the steps

1. **Clean and build.** Check out the tag. Empty every generated-output
   directory: each workspace package's `dist/` and
   `packages/shared-contracts/src/generated/`. Then install dependencies and
   build. The build command used for a deploy does the emptying itself,
   before it builds, so a stale ignored file cannot reach the built output.
2. **Check.** Run
   `scripts/deploy-check.mjs vX.Y.Z --worker <worker> --environment <environment> --config <environment config>`.
   Besides today's refusals, it applies the admission rules below. On a pass
   it prints the local input checks: the Worker, the environment, the
   Wrangler selection, the tag, the commit, the Build Version, the
   built-output digest and the ordered migration operations. It writes
   nothing. The deploy step keeps that output as the **local-check record**.
3. **Prepare one upload.** Using the configuration file and the Wrangler
   selection the approved mapping names, bundle the Worker once into a new
   directory outside the clone and make it read-only. Prepare the upload
   from that directory with bundling switched off, without sending it. Read
   from the prepared upload the **upload module inventory** and the
   **effective upload settings**, both defined below. Apply the admission
   rules again to the configuration as resolved here. Write the **artifact
   manifest**: the Worker, the environment, the Wrangler selection, the tag,
   the Build Version, the built-output digest, the artifact digest, the
   configuration commitment and the ordered migration operations.
4. **Deploy that upload.** Upload and deploy from the same directory, with
   the same configuration file and the same Wrangler selection, bundling
   switched off, the tag as the version tag and the commit as the message.
   Immediately before sending, the deploy step derives the upload module
   inventory and the effective upload settings again and refuses on any
   difference from the artifact manifest. It then writes one **upload
   record**: the Worker, the environment, the Wrangler selection, the
   artifact digest and configuration commitment of what it sent, the tag and
   commit it sent, and the Cloudflare version id from Wrangler's output file.
5. **Read back.** Write one **readback record**: the Worker, the
   environment, the version id read and what was reported for it. For the
   catalog Worker, read `GET /v1/version` through Access. Its
   `workerVersionId` must equal the version id in the upload record, its
   `buildVersion` must equal the Build Version in the artifact manifest, and
   its `workerVersionTag` must be the tag. For every other Worker, view the
   version id from the upload record with `wrangler versions view` and
   confirm its tag and message. The runbook compares the Build Version and
   the tag today; comparing the version id is new.
6. **Write the Deploy Receipt** from the local-check record, the artifact
   manifest, the upload record and the readback record. Step 2's output is
   never copied into the receipt as proof of the deploy.

A deploy with a missing record, or with one failed join under "Receipt
check", is **unbound**. Record it as unbound. It does not count toward the
Release Gate.

[Accepted steps](../../specs/versioning/spec.md?plain=1#L138-L146) · [Runbook deploy and readback](../../docs/deployment/releases.md?plain=1#L95-L119) · [Catalog version response](../../packages/shared-contracts/src/worker-version.ts#L24-L32)

### New subsection: "Admission rules for a deploy"

The check refuses unless every rule holds.

- **Approved mapping.** A committed, reviewed table lists each Worker and
  environment that may be deployed, the committed Wrangler file each uses
  (recovery Workers included), the Wrangler selection, and the Worker name
  expected there. A pair not in the table is refused. The Release Gate's
  expected set of receipts is read from the same table.
- **Wrangler selection.** One configuration file can resolve to different
  Worker names and bindings depending on whether Wrangler reads its top
  level, which it does when no environment is named, or one named
  environment inside it. The approved mapping records which of the two each
  pair uses, and the environment's name when one is named. The admission
  check and the uploader both take the selection from the mapping and from
  nowhere else. The check resolves the configuration with it. The deploy
  step passes the uploader the same file and the same selection. Refused: a
  named environment the file does not define, an ambient value that would
  select an environment, and a selection given by hand that differs from the
  mapping.
- **Configuration.** The file passed as `--config` exists, is a regular file
  and parses. Its resolved Worker name is the mapped name. Its resolved
  `main`, with links followed, is the entry file the mapped committed
  Wrangler file names inside this checkout.
- **Allowed overrides.** The **effective configuration** is the
  configuration as resolved for that selection, with comments removed, in
  canonical JSON. It may differ from the mapped committed file, resolved the
  same way, only in fields on a committed allowlist of environment values.
  Every other field must be equal. A field that changes bundled code (a
  custom build, an alias, a define, a module rule) is never on the
  allowlist.
- **Migration operations.** The ordered list of Durable Object migrations
  equals the committed file's: each tag, in order, and every operation under
  it. Equal tags over different operations are refused.
- **Binding boundary.** The effective bindings grant the Worker nothing
  beyond the binding boundary in force on this head: the accepted ADRs today,
  and #125's per-consumer scopes if they are accepted. Recording a
  configuration's commitment does not show that its grants are allowed; this
  rule does.
- **Built output.** Every workspace package's `dist/` exists and holds only
  regular files and directories.
- **Build Version.** As defined in [The build version](../../specs/versioning/spec.md#the-build-version). `.dirty` and
  `+unknown` are still refused.

[Committed catalog configuration](../../packages/catalog-worker/wrangler.jsonc#L16-L27)

### New subsection: "Digests and encodings"

- **Canonical JSON.** The spec fixes one canonical JSON encoding, RFC 8785
  by default, and every digest below uses it.
- **Listing.** A directory is listed as a canonical JSON array of
  `[path, byte length, sha256]`, one element per regular file, sorted by the
  path's UTF-8 bytes. A path is relative, uses `/`, and is valid UTF-8 with no
  empty, `.` or `..` segment; anything else is refused. JSON string encoding
  makes a path that contains a space, a quote or a line break unambiguous.
- **Built-output digest.** SHA-256 of the listing of every workspace
  package's `dist/`, with paths relative to the repository root. A local input
  check.
- **Upload module inventory.** A canonical JSON array of
  `[module name, content type, byte length, sha256]`, one element per module
  the prepared upload contains, sorted by the module name's UTF-8 bytes. It
  lists what the upload sends and nothing else. A file the bundler leaves in
  the output directory but the upload does not send, such as a generated
  `README.md`, is not in it. A source map is in it only when the upload
  sends one.
- **Artifact digest.** SHA-256 of the upload module inventory. Upload
  evidence. It is not a digest of the output directory.
- **Effective upload settings.** The settings Wrangler sends beside the
  modules, read from the prepared upload and written as canonical JSON: the
  main module, the compatibility values, the bindings, the migrations and
  every other field in that part.
- **Configuration commitment.** A salted commitment to the effective
  configuration and the effective upload settings together. A configuration
  holds guessable values; a plain digest would let a reader confirm a
  guessed hostname or identifier. The encoding is exact:
  - The message is the canonical JSON of an object with exactly three
    members: `scheme`, the string `homer-deploy-configuration-v1`;
    `configuration`, the effective configuration; and `upload`, the
    effective upload settings.
  - The salt is 32 bytes from the operating system's random source, new for
    each deploy and never used twice.
  - The commitment is HMAC-SHA-256 with the salt as the key over the UTF-8
    bytes of the message. It is written as `v1:` followed by 64 lowercase
    hexadecimal characters.
- **Private recomputation.** The salt and the two canonical JSON values stay
  in the operator's private deploy record. The private verifier, which is
  the receipt check run by the person who deploys, reads them, recomputes
  the commitment and compares it with the artifact manifest, the upload
  record and the receipt. A missing salt or a missing value fails the check;
  it is never skipped. CI holds no salt. It runs the same code on fixtures
  that carry their own salts and on one fixed test vector.
- The binding claims that one checkout, one configuration and one prepared
  upload were checked, uploaded and read back together. It does not claim
  that another machine rebuilds the same digest.

### In "The deploy receipt", add to the list

- a **configuration label**: the Worker and environment from the approved
  mapping. Never the configuration's path or file name;
- under *Local input checks*: the Build Version and the built-output digest;
- under *Upload evidence*: the artifact digest, the configuration commitment
  and the ordered migration operations from the artifact manifest, and the
  Cloudflare version id from the upload record;
- under *Readback evidence*: what the receipt already carries, the
  `GET /v1/version` answer including its `workerVersionId`, or the version
  id, tag and message for a Worker without one.

The receipt still carries no account id, hostname, token or Access audience,
and it never carries the salt. Its file name stays
`deploy-<environment>-<worker>-vX.Y.Z.md`, with both names taken from the
approved mapping. The runbook's receipt table gains the same rows under the
same three headings, and its typed `Deploy check` row is removed.

[Receipt fields](../../docs/deployment/releases.md?plain=1#L121-L143)

### In "The Release Gate", amend the fourth item

A Deploy Receipt counts only if it is bound: local input checks, upload
evidence and readback evidence are all present and every join under "Receipt
check" holds. The item is met when every Worker the approved mapping lists
for that environment has a bound receipt for the release. An empty set of
receipts never meets it.

[Release Gate](../../docs/deployment/releases.md?plain=1#L145-L153)

### In "Threat model", add

- **A deploy from other bytes.** One prepared upload is made from the
  verified build, its modules and upload settings are what the upload receives, and
  the receipt names their digest and commitment beside the version id the
  upload returned and the version id read back. A configuration that points
  outside the checkout, resolves under another selection, grants more than
  the binding boundary, or changes a migration's operations is refused.
- **A stale generated file.** The tagged build starts from empty
  generated-output directories. What the check can show afterwards is the
  built-output digest and the upload module inventory, not that the
  emptying ran; the build command is what guarantees it.
- **What stays outside.** The upload record ties the upload command to the
  modules and upload settings prepared for it. It is not the platform's own
  statement of the bytes it stored. If the pinned Wrangler or the platform
  offers a content readback for a version, the spec adds it as readback
  evidence. Until then the receipt says "upload evidence", never
  "platform-attested".

## Receipt check

`docs/receipts/deploy-*.md` gets a check with two parts.

- **Format.** Every required value is present under its heading, and no path,
  hostname or file name appears.
- **Against deployment evidence.** The check takes the receipt, the
  local-check record, the artifact manifest, the upload record, the readback
  record and the approved mapping at the tag. The private verifier also
  takes the private deploy record. It makes the joins in the table below,
  one field at a time. No record is asked for a field it does not hold. A
  missing input, a missing field or one failed join leaves the deploy
  unbound.

| Field | Must be equal in |
| --- | --- |
| Worker and environment | The approved mapping, the local-check record, the artifact manifest, the upload record, the readback record and the receipt's configuration label |
| Wrangler selection | The approved mapping, the local-check record, the artifact manifest and the upload record |
| Tag | The local-check record, the artifact manifest, the upload record (the version tag sent), the readback record (`workerVersionTag`, or the tag viewed) and the receipt |
| Commit | The local-check record, the upload record (the message sent), the receipt, and the readback record of a Worker without a version route (the message viewed) |
| Build Version | The local-check record, the artifact manifest, the receipt, and the catalog Worker's readback record (`buildVersion`). The upload record does not hold it |
| Built-output digest | The local-check record, the artifact manifest and the receipt |
| Artifact digest | The artifact manifest, the upload record and the receipt |
| Configuration commitment | The artifact manifest, the upload record, the receipt, and the value the private verifier recomputes from the private deploy record |
| Effective configuration | The value in the private deploy record satisfies the admission rules against the approved mapping and the committed Wrangler file at the tag |
| Declared migration history | Every tag, in order, with every operation under it: the committed Wrangler file at the tag, the local-check record, the artifact manifest and the receipt (the "ordered migration operations" each of them carries) |
| Sent migration operations | The migration operations the upload sent equal the expected pending steps: the declared steps after the verified pre-deploy migration tag, in order, and no others. The upload record holds both for this join: the migration tag read from the deployed Worker immediately before the upload, and the operations sent. The private deploy record's effective upload settings must show the same operations. The pre-deploy tag must be one of the declared tags. With no deployed Worker, every declared step is pending. With the pre-deploy tag already the latest declared tag, a no-op redeploy, zero steps are pending and zero are sent, recorded as an explicit empty list |
| Cloudflare version id | The upload record, the readback record (the catalog Worker's `workerVersionId`, or the version id viewed) and the receipt. The artifact manifest is written before the upload and does not hold it |

The person who deploys runs the check, with the private deploy record, on
the real receipt before opening the pull request, and the receipt records
that it passed. CI runs it on fixtures.

## The legacy one-argument form

`scripts/deploy-check.mjs vX.Y.Z` keeps today's refusals, exit codes and
tests. Standard output stays byte for byte what the existing test expects.
On a pass it is one line and nothing else:
`Deploy check passed: <tag> at <commit>, Build Version <Build Version>.`
The notice that this was a local version
check, that it made no deploy binding and that it does not satisfy step 2
goes to standard error. On a refusal, standard error still begins with
today's refusal lines, and the notice follows them. `--worker`,
`--environment` and `--config` are given together or not at all; any other
combination is a usage error with exit 2.
[Current CLI](../../scripts/deploy-check.mjs#L125-L140) · [Existing CLI test](../../scripts/deploy-check.test.mjs#L179-L205)

## Test plan

New cases beside the existing ones, using the scratch-repository helper. Each
refusal must name its reason.

| Case | Expected |
| --- | --- |
| Clean tagged checkout, mapped pair, allowed configuration, built `dist/` | Passes; prints the local input checks |
| A stale ignored file in each generated-output directory before the build command | Gone before the build starts; absent from the built-output listing and the upload module inventory |
| Same inputs, run twice | Identical output |
| One byte changed in any `dist/` file; a file added or removed | Built-output digest changes |
| A link or special file under `dist/`; a package with no `dist/` | Refused, naming the path or package |
| File names with a space, a quote and a line break; files created in a different order | Same digest for the same tree; two different trees never share a listing |
| A path that is not valid UTF-8, or has a `..` segment | Refused |
| `--config` missing, a directory, or unparseable | Refused; never treated as absent |
| Worker and environment not in the approved mapping | Refused |
| Resolved Worker name is not the mapped name | Refused |
| One file whose top level and named environment resolve to different names and bindings; mapping says top level | The check and the uploader both use the top level. The same file under the named selection is refused for that pair |
| The check runs under one selection and the uploader is given the other | Refused before upload |
| The mapping names an environment the file does not define; an ambient value selects an environment | Refused |
| Configuration `main` resolves outside the checkout, directly or through a link, or to another entry file inside it | Refused |
| A field outside the override allowlist differs; a custom build, alias or define is present | Refused, naming the field |
| Only allowlisted fields differ; only a comment differs | Passes; the effective configuration is unchanged by the comment |
| Migration tags reordered, one missing or one extra | Refused |
| Same migration tags, one operation changed under a tag | Refused |
| A binding outside the binding boundary | Refused |
| A module byte, a module name or an upload setting changed between manifest and upload | The deploy step refuses before upload |
| A file added to the output directory that the upload does not send, such as `README.md` | Artifact digest unchanged |
| One module byte changed; a module added or removed | Artifact digest changes |
| One upload setting or one effective configuration value changed, same salt | Configuration commitment changes |
| Same values, two salts; the fixed test vector | Two different commitments; the vector's exact `v1:` value |
| Private deploy record missing its salt or a recorded value | The private verifier fails. It does not skip |
| **Both local checks match; no upload record** | **Unbound. The receipt check fails and the Release Gate item stays open** |
| **Both local checks match; the upload record names a different artifact digest** | **Unbound. The receipt check fails and the Release Gate item stays open** |
| Upload record names another Worker, environment or Wrangler selection | Unbound |
| Catalog readback reports another Build Version or tag; another Worker's readback shows another tag or message | Unbound |
| **Two uploads of the same release return two version ids; the receipt names one upload and its readback reports the other** | **Unbound, although Build Version and tag match** |
| **Local checks, manifest and upload record agree; no readback record** | **Unbound. The Release Gate item stays open** |
| **The upload record's configuration commitment differs from the manifest's, or from the recomputed value** | **Unbound** |
| Three declared migration tags; the verified pre-deploy tag is the first | The second and third tags' operations are pending and sent, in order. The join passes |
| **No-op redeploy: the verified pre-deploy tag is already the latest declared tag** | **Zero pending operations, zero sent. The join passes on the explicit empty list, never on a missing field** |
| **The upload sends an operation that is not pending, omits a pending one or sends them out of order; any operation sent on a no-op redeploy** | **Unbound, although the declared history matches the tagged file** |
| The pre-deploy migration tag is missing from the upload record, or is not one of the declared tags | Unbound. It is never treated as a first deploy with every step pending |
| A join asks a record for a field it does not hold | The check reports a defect in the check. It never passes by treating the field as equal |
| A receipt with every value, agreeing with its evidence | The receipt check passes |
| A receipt missing one value, or holding a path, hostname or configuration file name | The format check fails, naming the file and the value |
| Two of three mapped Workers have bound receipts; no receipts at all | The Release Gate item is not met in either case |
| One argument only | Standard output and exit codes identical to today's, and the existing CLI test passes unchanged. Standard error says no deploy binding was made |
| Some but not all of `--worker`, `--environment`, `--config` | Usage error, exit 2 |

Three rules for the suite itself:

- **Dependencies first.** The committed Wrangler files are JSONC, with
  comments and trailing commas. The **Versions** CI step runs before
  dependencies are installed and installs nothing. Cases that need a JSONC
  parser therefore run in a step after dependencies are installed, and the
  real admission check runs there too. The dependency-free cases stay in the
  **Versions** step. If the parser is absent, an admission case fails; it does
  not skip.
- **Not green-but-inert.** The existing cases skip when git is absent. The CI
  log for the pull request must show the new cases executed, and the suite
  fails when CI is set and git is absent. A skipped case is not evidence.
- **Not vacuous.** No Deploy Receipt exists yet, so a receipt check over
  `docs/receipts/deploy-*.md` passes on nothing. It ships with valid and
  invalid fixtures, including the five bold cases above, so that it can fail.

[Existing skip](../../scripts/deploy-check.test.mjs#L72-L76) · [Versions step](../../.github/workflows/ci.yml#L31-L43)

The spec's test matrix gains the same rows in short form.

## Order and overlap

- **Files.** This amendment changes `specs/versioning/spec.md` and
  `docs/deployment/releases.md`, then `scripts/deploy-check.mjs`,
  `scripts/deploy-check.test.mjs` and that test's fixtures, and adds the
  approved mapping and the override allowlist. Any other open change to
  `scripts/deploy-check.test.mjs` or its fixtures overlaps on that file; the
  later one rebases. The deploy check already refuses a missing built Build
  Version, so this amendment does not wait on a change to that refusal.
  [Baseline refusal](../../scripts/deploy-check.mjs#L105-L114)
- **Before** the first staging Deploy Receipt under ZER-95.
- **With [#125](https://github.com/Zero-State-LLC/Homer/pull/125), not apart
  from it.** #125 has no clause on the deploy check or the Deploy Receipt. It
  does govern two things here. It proposes the per-consumer scopes that decide
  which effective bindings are allowed, which the binding-boundary rule
  enforces. It also proposes normative review routing for specs and for
  Markdown under `docs/deployment/` and `docs/receipts/`, which covers every
  document this amendment touches. Either may merge first. Each pull request
  from this amendment follows the review policy in force on its own head.

## Non-goals

- Tagging, deploying, or who may do either.
- Reproducible builds across machines, or signing.
- Deciding the binding boundary or review routing. Those are the ADRs' and
  #125's; this amendment enforces what is accepted.
- Storing environment configurations in the repository.
- Changing `GET /v1/version` or any contract.

## Open choices with defaults

| Choice | Default | Alternative |
| --- | --- | --- |
| How the upload is prepared and deployed | Bundle once into a directory, prepare the upload from it with bundling off, read its modules and upload settings, then deploy from it. Verify each behavior, and that Durable Object migrations still apply, against the pinned Wrangler before specifying | If the pinned Wrangler cannot deploy a prepared artifact, keep one command and label everything before readback as local input checks; the Release Gate item then stays open until an upload observation exists |
| Platform content readback | Add it as readback evidence if the platform offers one | None; the limit stays stated in the threat model |
| Configuration commitment | Salted commitment in the stated encoding, salt in the private deploy record | Plain digest, if a review finds no guessable private value in any environment configuration |
| Wrangler selection for the first staging pair | Top level, with one configuration file per environment | A named environment, recorded in the approved mapping |
| Override allowlist | The smallest set the first staging configuration needs, reviewed field by field | A fixed list in the spec |
| Recovery Workers | Same rules, against their committed recovery Wrangler file | Exempt until their first drill |
| Where the local-check record, artifact manifest, upload record and readback record are kept | The operator's private deploy record, outside the clone; only the receipt is committed | Commit redacted copies beside the receipt |

## Claims

| Claim | Label |
| --- | --- |
| The deploy check reads only the shared-contracts build info from built output, takes exactly one argument, and already refuses a missing built Build Version. | Verified at `fbe8984` in the [built-info reader](../../scripts/deploy-check.mjs#L32-L50), the [CLI](../../scripts/deploy-check.mjs#L125-L140) and the [refusal](../../scripts/deploy-check.mjs#L105-L114). |
| Git ignores `dist/`, so a clean working tree says nothing about it. | Verified in [`.gitignore`](../../.gitignore#L1-L12). |
| The runbook keeps the environment configuration outside the clone, deploys with one `wrangler deploy` command that writes an output file, and reads back the catalog's Build Version and tag, or another Worker's version id, tag and message. | Verified in the [runbook](../../docs/deployment/releases.md?plain=1#L95-L119). |
| The Deploy Receipt lists no configuration, built-output or artifact value. | Verified in [The deploy receipt](../../specs/versioning/spec.md#the-deploy-receipt), the [runbook table](../../docs/deployment/releases.md?plain=1#L121-L143) and the [glossary](../../CONTEXT.md?plain=1#L121-L122). |
| No Deploy Receipt exists yet. | Verified in the [dry-run receipt](../../docs/receipts/release-dry-run-v0.1.0-rc.1.md?plain=1#L24-L31) and `docs/receipts/`. |
| The existing deploy-check tests skip when git is absent, and the **Versions** step runs them before dependencies are installed. | Verified in the [test file](../../scripts/deploy-check.test.mjs#L72-L76) and the [CI step](../../.github/workflows/ci.yml#L31-L43). |
| The committed Wrangler files are JSONC and declare migrations as a tag with operations. | Verified in the [catalog configuration](../../packages/catalog-worker/wrangler.jsonc#L16-L27). |
| The catalog's version response carries `productVersion`, `buildVersion`, `workerVersionId` and `workerVersionTag`. | Verified in the [version response](../../packages/shared-contracts/src/worker-version.ts#L24-L32). |
| The existing CLI test matches the whole success line on standard output and the start of standard error on a refusal. | Verified in the [CLI test](../../scripts/deploy-check.test.mjs#L179-L205). |
| The lockfile pins Wrangler 4.166.0. | Verified in the [lockfile](../../package-lock.json#L4628-L4632). |
| #125 has no deploy-check or Deploy Receipt clause; it proposes per-consumer binding scopes and normative review routing. | Read on the pull request's head `2bb4198` on 2026-11-30; open, not accepted. |
| The pinned Wrangler can bundle to a directory, deploy from it with bundling off, and still apply Durable Object migrations. | Unverified. Verify against the pinned version before specifying; the first open choice says what happens if it cannot. |
| The pinned Wrangler can prepare an upload without sending it, as one settings part and one part per module, and its output directory can hold a file the upload does not send. | Unverified here. Verify against the pinned version before specifying. |
| The pinned Wrangler resolves one file differently for its top level and for a named environment, and which ambient values can select an environment. | Unverified here. Verify against the pinned version before specifying; the spec lists each such value. |
| The pinned Wrangler resolves `main` relative to the configuration file. | Unverified here. Verify when specifying. |
| The platform offers no content readback for an uploaded version. | Unverified. Not relied on either way. |

## Risk lines

- **Blast radius** — one spec, one runbook, `scripts/deploy-check.mjs`, its
  test and fixtures, two small committed tables, and one CI step moved after
  dependency install. No Worker code and no contract.
- **Rollback cost** — two-way door while no receipt exists. Once the first
  bound receipt is merged, the receipt format is a one-way door: later
  receipts must keep its values.
- **Error detection** — a refusal with its reason at check time, the
  inventory and upload-settings recheck before upload, the unbound outcome
  when upload or readback evidence is missing or disagrees, and the receipt
  check in CI and on the real receipt.
- **Proof for a screen** — not applicable.

## Next

On acceptance: amend the spec and the runbook in one docs pull request, then
change the script, its tests and the CI step in a second one under the merge
contract. `CONTEXT.md`'s Deploy Receipt entry gains the new values in that
second pull request, when the behavior exists.
