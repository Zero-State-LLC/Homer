# SWARM-ITERATION-UPGRADE.agent.md

unit: N821
goal_tag: Homer/G3
status: change-contract
product: "The Swarm"
api_version_now: "1.0.0"
schema_version_now: 1
throw_policy: fail_closed_no_throw
bundle_spec: ../SPEC-SWARM-STANDALONE.md
api_contract: SWARM-API-PLUGIN.agent.md
paired_contract: contract.swarm-standalone.candidate.json
exporter: swarm_standalone.py

## 1. Module seam map

Facade `window.SwarmTopology` lives in `swarm-topology.js`. Each browser seam loads with no private catalog. The Python exporter is not copied into `out_dir`.

| Seam | File | Owns |
| --- | --- | --- |
| manifest/schema | manifest-schema.js | Closed `SwarmTopologySnapshot`, enums, join `I14-graph-integrity` |
| feed-adapter | feed-adapter.js | `__topologyFeed`, `connectFeed`, `fromHomerReport` |
| renderer-3d | renderer-3d.js | WebGL2 volume, same-frame labels, Space FX, `I3-webgl2-degrade` |
| renderer-plain | renderer-plain.js | Parity list or plane, empty fail-closed Plain view |
| hud-controls | hud-controls.js | `I13-hud-symmetry`, Zen minimize and restore |
| facade | swarm-topology.js | `VERSION` plus mount, setState, pushEvent, connectFeed, setMode, registerPlugin, destroy |
| exporter | swarm_standalone.py | `render_swarm_standalone_html`, `export_bundle` (`single-file` or `modular`), CSP, pinned origins |

Modular files: `index.html`, `js/swarm-topology.js`, `js/manifest-schema.js`, `js/feed-adapter.js`, `js/renderer-3d.js`, `js/renderer-plain.js`, `js/hud-controls.js`, `css/swarm.css`, `json/staged-demo.snapshot.json`. That JSON file is an offline artifact. `mount()` does not fetch it. Import and `mount` issue 0 network requests.

## 2. SemVer and schema evolution

`SwarmTopology.VERSION` is a SemVer string, not a function. Now `1.0.0`.
`SwarmTopologySnapshot.schema_version` is an integer. Now `1`.
Closed root keys: `schema_version`, `kind`, `source`, `provenance_mode`, `observation_utc`, `freshness`, `nodes`, `edges`, `events`.
Ignored payload keys stay only `attestation`, `badge`, `source_badge`. Any other new key is a schema change.
Unknown `schema_version`, failed join, duplicate id, or hygiene hit: keep the last good snapshot, or the empty Plain view with badge `STAGED DEMO` and `data-source-badge="staged_demo"`. No throw (`I15-runtime-fail-closed`).

| Class | schema_version | VERSION | Rule |
| --- | --- | --- | --- |
| patch | unchanged | patch | Bugfix. Closed keys, enums, and signatures unchanged |
| additive minor | unchanged | minor | New optional method or export flag old callers ignore. Closed snapshot sets unchanged. Unknown plugin hook keys still reject |
| breaking | +1 | major | Added, removed, or renamed closed key or enum. Integrity-rule change. Required signature change. Dropping a report kind |
| dual-read | +1 | minor | Only while readers still accept the previous `schema_version` and the notes name the window. Otherwise the bump is major |

A new node kind or node metric key is breaking unless it sits in a named dual-read window. Do not reuse an existing enum member for a new meaning.

## 3. Recipes

### 3.1 Add a node metric or kind

1. Classify with section 2. A new `node_kind_values` member or a new node key bumps `schema_version`.
2. Edit closed sets in `manifest-schema.js` first. Node keys today: `id`, `label`, `kind`, `status`, `freshness`. Kinds today: `ingress`, `broker`, `worker`, `store`, `external`, `gate`.
3. Render the same fields in `renderer-3d.js` and `renderer-plain.js`. Parity covers ordered node ids, edge ids, labels, status, freshness, selection, source badge, and the bounded event list.
4. If Homer is the source, map the field in `feed-adapter.js` `fromHomerReport` in the same change. Pure. No network. No `setState`. No attestation write. An unknown enum returns null.
5. Add one passing fixture on the new schema and one reject that still fail-closes the previous schema (unknown kind or dangling edge).
6. Run section 4 before export or push.

### 3.2 Upgrade Homer feed mappers

Report kind today: `home.fleet-report/v1`. Activity kind today: `home.activity-event/v3`.
`fromHomerReport(report, activityEvents?)` returns a snapshot or null. Null skips `setState`.

1. Accepting `vN` while `v1` and `v3` still parse is a minor `VERSION` bump. Bump `schema_version` only when the mapped closed set changes.
2. Removing `v1` or `v3` is a major `VERSION` bump.
3. Map `observed_at` to `observation_utc` (string or null). Map `freshness` through `current|stale|unknown`, else `unknown`. A staged demo with null `observation_utc` uses `freshness: "unknown"`.
4. Nodes: `id`, `label`, `kind` (or `role` when `kind` is absent), `status`, `freshness`. Edges: `source`, `target`, `edge_kind`, `declared`, `observed`, `status`, `freshness`. Edge id is `source:target:edge_kind`.
5. Activity defaults to `report.events` or `[]`. Each item maps `id`, `event_kind` to event `kind` (`node|edge|feed`), `observed_at` to `observation_utc`, `subject_id`, `summary`, `freshness`. Feed events use `subject_id: null`.
6. Drop private identity, private labels, and private endpoints before emit. Queue stays max 128 events, max 4096 canonical UTF-8 bytes, overflow `drop_oldest`, counter `dropped_count`.

### 3.3 Update HUD and VFX seams

1. Chrome edits stay in `hud-controls.js`. Locked ids: `#header-min`, `#header-restore`, `#pipeline-min`, `#pipeline-restore`, `#overlay-min`, `#overlay-restore` (anchor `overlay-bottom-left`), `#map-min`, `#map-restore`, `#index-close`, `#index-restore`, `#inspector-close`, `#inspector-restore`, `#console-close`, `#console-expand`, `#console-restore`.
2. Zen is full minimize: header, overlay, and pipeline minimized together. Every top label and every bottom label hides. Only the small restore controls remain. Minimize never splits a right-side hide from a left-side restore.
3. Each toggle stays persistently visible (opacity greater than 0, not hover-only), at most 28px tall. A pill is at most 140px wide. An icon button is at most 32px wide. No clip at widths 1360–1440px. Supported viewports: width 768–1920px, height at least 600px.
4. Space FX stays in `renderer-3d.js`. Procedural only, zero requests, no external image URL. Off when the control reads `Space FX: Off`, in Plain, and after WebGL2 degradation. A missing toggle is valid.
5. Layout uses CSS classes or CSSOM. No `style` attributes. A chrome-only change is a `VERSION` patch and does not bump `schema_version`.

### 3.4 Regenerate CSP hashes and exports

1. After any HTML, CSS, or JS byte change, run `export_bundle` for both `single-file` and `modular`.
2. Default tokens: `default-src 'none'`, `connect-src 'none'`, `img-src 'none'`, `font-src 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`. No `unsafe-eval`. No `unsafe-inline`.
3. Modular uses `script-src 'self'` and `style-src 'self'`. Single-file sets `script-src` and `style-src` to the exact `sha256-` token of each inline unit. Recompute from the emitted bytes. Do not reuse a stale token.
4. `connect-src` stays `'none'` unless export-time `connect_origins` is non-empty. Pinned origins replace `'none'`. They are not listed beside it. Scheme is `http:`, `https:`, `ws:`, or `wss:`, with host and optional port, and with no path, query, or fragment.
5. Mask each `sha256-` plus base64 token before the word-bounded host-token hygiene pattern, so a hash cannot false-positive.
6. Default title is `The Swarm`.

### 3.5 Rollback

1. Restore the last exported tree whose `VERSION` and `schema_version` match readers still in use.
2. Re-export `single-file` and `modular` so CSP hashes match the restored bytes.
3. Do not teach the renderer to accept an unknown `schema_version`. Newer snapshots fail closed onto the last good snapshot or the empty Plain view.
4. Run section 4 on the restored tree. A rollback that skips the gate is not done.

## 4. Post-change verification gate

All six steps are required, in order. Stop at the first failure. Record pass or fail per step.

1. Hygiene scan. Emitted HTML, JS, CSS, and JSON match the paired-contract forbidden-substring set: case-insensitive private-name needles, the word-bounded host token, private-address patterns, the name-service suffix, and home-path forms, including JSON-escaped forms. Mask hash tokens first.
2. CSP scan. The emitted policy matches section 3.4. A static script or link URL that leaves the bundle fails the scan.
3. No-XSS scan (`I11-no-eval-no-innerhtml`). Forbidden anywhere in the bundle: `eval(`, `Function(`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, and a string first argument to `setTimeout` or `setInterval`. Function-callback timers are allowed. Feed and snapshot strings use `textContent` or an equivalent escape.
4. Contract fixtures. Invariants `I1` through `I15`, one passing staged-default fixture, and the paired-contract single-change rejects (unknown `schema_version`, dangling edge, forged `LIVE API` on staged demo, missing Plain control, external script URL, HUD symmetry rejects).
5. 3D and Plain parity, plus `I3-webgl2-degrade`. Same snapshot in both modes. Missing WebGL2, context-creation failure, or context loss: no throw, no WebGL1 context, sticky Plain until a later successful WebGL2 mount. Selection and snapshot stay.
6. Zen and minimize checks in Chromium. Exercise every `I13-hud-symmetry` control, then Zen. Confirm persistent toggles, the 1360–1440px no-clip band, and the supported viewport set. Index and inspector restore pills dock only in the corner tray.

## Non-goals

No runtime server. No edit to the active v2 topology route. No private catalog copy. No unsolicited telemetry. This unit does not implement the bundle.
