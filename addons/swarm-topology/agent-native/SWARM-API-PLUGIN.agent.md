# SWARM-API-PLUGIN.agent.md

unit: N810
goal_tag: Homer/G3
api_version: "1.0.0"
status: integration-contract
human_guide: ../SWARM-API-PLUGIN-GUIDE.md
bundle_spec: SPEC-SWARM-STANDALONE.md
bundle_contract: contract.swarm-standalone.candidate.json
globals: window.SwarmTopology, window.__topologyFeed
throw_policy: fail_closed_no_throw
network_on_import_and_mount: 0

## SwarmTopologySnapshot

schema_version: 1
kind: "SwarmTopologySnapshot"
root_keys (closed): schema_version, kind, source, provenance_mode, observation_utc, freshness, nodes, edges, events
source: staged_demo | live_api
provenance_mode: static_pin | live_feed
staged_demo provenance: static_pin
live feed provenance: live_feed
staged_demo null observation_utc => freshness "unknown"
freshness_values: current | stale | unknown
freshness_scope: root, every node, every edge, every event
status_values: active | degraded | standby | disconnected | unknown
node_keys (closed): id, label, kind, status, freshness
node_kind_values: ingress | broker | worker | store | external | gate
edge_keys (closed): source, target, edge_kind, declared, observed, status, freshness
edge_id: "source:target:edge_kind" (colon-joined, no extra fields)
declared, observed: boolean
event_keys (closed): id, kind, observation_utc, subject_id, summary, freshness
event_kind_values: node | edge | feed
event_subject: node => subject_id is a node id; edge => subject_id is an edge id; feed => subject_id is null
integrity: node id unique, edge id unique, event id unique, every edge source and target equals a node id in the same snapshot
on_violation: fail_closed (I14). Unknown schema_version, failed join, duplicate id, or hygiene hit keeps the last good snapshot or the empty Plain view with badge STAGED DEMO and data-source-badge staged_demo. No throw (I15).
ignored_payload_keys: attestation, badge, source_badge
queue: max_events 128, max_event_bytes 4096 canonical UTF-8, overflow drop_oldest, counter dropped_count

## window.SwarmTopology

VERSION: string "1.0.0" (not a function).
mount(container, opts?) -> void. opts defaults: mode "3d", embedded staged snapshot, useTopologyFeed false. 0 network requests. Reads window.__topologyFeed only when opts.useTopologyFeed === true. WebGL2 missing, context creation failure, or context loss degrades to Plain, keeps snapshot and selection, creates no WebGL1 context, and later setMode("3d") stays Plain until a later successful WebGL2 mount. No throw (I3).
setState(snapshot) -> void. Replaces the view only with a validated snapshot. Does not read attestation from payload JSON. Invalid input is a no-op on the last good snapshot. No throw.
pushEvent(event) -> void. Appends one validated event. Invalid event is dropped. Overflow drops the oldest. No throw.
connectFeed({ url, transport, intervalMs, headers }) -> void. url required. See transport section. Failure opens nothing. No throw.
setMode("3d" | "plain") -> void. Parity toggle. Same snapshot: node ids, edge ids, labels, status, freshness, selection, badge, events. Degrade path does not throw.
registerPlugin(name, hooks) -> void. allowed_hook_keys: onMount, onSnapshot, onEvent, onModeChange, onSelection, onDestroy. Unknown key: reject, install nothing, no throw. Duplicate name: reject the new registration, keep the first, no throw. Hook throw: isolate, skip that call, view keeps running.
destroy() -> void. Close the feed, cancel animation frames, remove listeners, empty the mount. Clears transport attestation. No throw.
fromHomerReport(report, activityEvents?) -> SwarmTopologySnapshot | null. Pure. No network. No throw. Does not call setState. Does not set attestation. null if report is missing, report.kind !== "home.fleet-report/v1", a closed enum is unknown, an id is duplicated, or an edge endpoint is dangling. Caller must skip setState when the result is null.

### fromHomerReport map

report.kind "home.fleet-report/v1"
report.observed_at -> observation_utc (string or null)
report.freshness if in freshness_values else "unknown" -> root freshness
report.nodes[] -> nodes: id, label, kind (or role if kind absent), status, freshness. kind must be a node_kind_value.
report.edges[] -> edges: source, target, edge_kind, declared, observed, status, freshness
activityEvents defaults to report.events or []
each activity item kind "home.activity-event/v3": id, event_kind -> event.kind, observed_at -> observation_utc, subject_id, summary, freshness
output.source = "live_api"
output.provenance_mode = "live_feed"
output.kind = "SwarmTopologySnapshot"
output.schema_version = 1
drop every field that is not a root_key, node_key, edge_key, or event_key
drop private host identity, private labels, and private endpoints before emit
a mapped snapshot alone does not display LIVE API

## window.__topologyFeed

Read iff mount opts.useTopologyFeed === true.
Shape: { kind: "topology-feed-adapter", source: "staged_demo" | "live_api", getSnapshot, subscribe }
getSnapshot() -> validated SwarmTopologySnapshot | null. No network I/O.
subscribe(onEvent) -> unsubscribe. unsubscribe stops delivery and is idempotent. No URL fetch.
source lives on the adapter object, not as a substitute for snapshot.source.
Adapter is not a bundle URL fetch (I6).

## Badge attestation

attribute: data-source-badge
attribute_values: staged_demo | live_api
text: STAGED DEMO | LIVE API
text and attribute match the honest source, not each other's spelling
LIVE API and data-source-badge=live_api require all three: snapshot.source === "live_api", snapshot.provenance_mode === "live_feed", attestation.value === "live_api"
attestation: { via: "transport" | "adapter", value: "live_api" | "staged_demo" }
forgeable_from_payload_json: false
ignore feed or snapshot fields named attestation, badge, source_badge
via transport: set only after connectFeed opens an allowed pinned origin
via adapter: set only when mount is calling window.__topologyFeed and that object's source is "live_api"
cleared_when: the transport closes or errors
staged default: no live attestation; data-source-badge is staged_demo
default mount source: staged_demo. Badge text: STAGED DEMO

## Transport and CSP

connectFeed.transport: auto | sse | ws | poll
auto_order: sse, ws, poll
intervalMs: integer 1000..300000, applies_to poll
url_schemes: http: | https: | ws: | wss:
reject_other_schemes: true. Open nothing.
origin_must_be_pinned: true. Pin set is export connect_origins from repeated --connect-origin.
origin shape: scheme, host, optional port. No path, query, or fragment.
headers: caller-supplied string map. applies_to poll fetch only.
sse or ws with non-empty headers: fail closed, open nothing.
auto: headers not attached to EventSource or WebSocket. Sent only on poll fallback fetch.
csp_base: default-src 'none'; connect-src 'none'; img-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
connect_origins empty => connect-src 'none'
connect_origins non-empty => connect-src is exactly the pinned origins, space-separated, and does not include the 'none' token
modular script-src and style-src: 'self'
single-file script-src and style-src: sha256 of each inline unit
forbid CSP tokens: unsafe-eval, unsafe-inline
dynamic layout: CSS classes or CSSOM only. style attributes forbidden
feed strings: textContent or equivalent escape
forbidden bundle source substrings: eval(, Function(, innerHTML, outerHTML, insertAdjacentHTML, document.write, setTimeout(", setTimeout(', setInterval(", setInterval('
string first argument to setTimeout or setInterval forbidden. Function callbacks allowed (I11).
only bundle network path: connectFeed to a pinned http(s) or ws(s) URL

## Recipes

SSE: `SwarmTopology.connectFeed({ url: "https://stats.example/v1/stream", transport: "sse" })`
WebSocket: `SwarmTopology.connectFeed({ url: "wss://stats.example/v1/stream", transport: "ws" })`
Poll: `SwarmTopology.connectFeed({ url: "https://stats.example/v1/fleet", transport: "poll", intervalMs: 5000, headers: { "accept": "application/json" } })`
In-page: set `window.__topologyFeed = { kind: "topology-feed-adapter", source: "live_api", getSnapshot: function () { return SwarmTopology.fromHomerReport(latestReport, latestActivity); }, subscribe: function (onEvent) { var n = 0; var timer = setInterval(function () { var snap = window.__topologyFeed.getSnapshot(); if (!snap) return; n += 1; onEvent({ id: "feed-" + n, kind: "feed", observation_utc: snap.observation_utc, subject_id: null, summary: "snapshot", freshness: snap.freshness }); }, 5000); var stopped = false; return function () { if (stopped) return; stopped = true; clearInterval(timer); }; } }` then `SwarmTopology.mount(container, { useTopologyFeed: true })`
Homer mapper: `var snapshot = SwarmTopology.fromHomerReport({ kind: "home.fleet-report/v1", observed_at: "2026-12-01T00:00:00Z", freshness: "current", nodes: [{ id: "ingress", label: "Ingress", kind: "ingress", status: "active", freshness: "current" }, { id: "broker", label: "Broker", kind: "broker", status: "active", freshness: "current" }], edges: [{ source: "ingress", target: "broker", edge_kind: "routes", declared: true, observed: true, status: "active", freshness: "current" }] }, [{ kind: "home.activity-event/v3", id: "evt-1", event_kind: "edge", observed_at: "2026-12-01T00:00:00Z", subject_id: "ingress:broker:routes", summary: "observed", freshness: "current" }]); if (snapshot) SwarmTopology.setState(snapshot);`
Export pin: `swarm_standalone.py export --out <dir> --mode single-file|modular [--snapshot <public.json>] [--connect-origin <origin>]...`

## Post-wiring assertions

A1. `SwarmTopology.VERSION === "1.0.0"` and mount, setState, pushEvent, connectFeed, setMode, registerPlugin, destroy, fromHomerReport are functions.
A2. `mount(container)` performs 0 network requests, text is `STAGED DEMO`, and `[data-source-badge]` is `staged_demo`.
A3. `setState` of a snapshot with source `live_api`, provenance_mode `live_feed`, and payload keys attestation, badge, or source_badge leaves `[data-source-badge]` as `staged_demo` while no transport or adapter attestation exists. No throw.
A4. `connectFeed` with a non-pinned origin, a scheme other than http https ws wss, or non-empty headers on sse or ws opens nothing and does not throw. `fromHomerReport` on a bad kind, duplicate id, or dangling edge returns null and does not throw.
A5. After `connectFeed` opens a pinned allowed URL, or after `mount` with `useTopologyFeed: true` and `__topologyFeed.source === "live_api"`, a validated snapshot whose source is `live_api` and provenance_mode is `live_feed` sets text `LIVE API` and `[data-source-badge]` to `live_api`. Mapped edge id equals `source + ":" + target + ":" + edge_kind`. Feed close or error clears a transport attestation back to `staged_demo`.
