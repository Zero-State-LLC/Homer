# The Swarm · API plug-in guide

Goal-tag: Homer/G3. Unit N810. Human wiring for the standalone bundle. Paired machine contract: `agent-native/SWARM-API-PLUGIN.agent.md`.

## Human TL;DR

- What: Wire Homer live stats into the standalone The Swarm page by a pinned origin or an in-page feed adapter.
- Why: Import and mount ship a staged demo and issue no network request until you connect a feed on purpose.
- Impact: One export flag plus `connectFeed`, `__topologyFeed`, or `registerPlugin` drives the same 3D and Plain view.
- Risk: Snapshot JSON cannot mint a live badge. An unpinned origin, a bad scheme, or poll headers on SSE or WebSocket opens nothing.
- Verify: Badge text and `data-source-badge` match section 6, and a plain mount still shows `STAGED DEMO` with zero feed requests.

## 1. Export the page

The exporter is not copied into the output folder.

```text
swarm_standalone.py export --out <dir> --mode single-file
swarm_standalone.py export --out <dir> --mode modular --connect-origin https://stats.example
```

`single-file` writes one HTML document. `modular` writes `index.html`, `js/swarm-topology.js`, `js/manifest-schema.js`, `js/feed-adapter.js`, `js/renderer-3d.js`, `js/renderer-plain.js`, `js/hud-controls.js`, `css/swarm.css`, and `json/staged-demo.snapshot.json`. That JSON file is an offline artifact. `mount` does not fetch it under `file://` or HTTP. The staged snapshot is inlined in the JS bundle.

Repeat `--connect-origin` once per origin. Each value is a scheme `http:`, `https:`, `ws:`, or `wss:`, a host, and an optional port. No path, query, or fragment. An empty list leaves `connect-src 'none'`. A non-empty list sets `connect-src` to exactly those origins, space-separated, with no `'none'` token.

## 2. Mount

Serve the modular folder from your site origin, or open the single file. The first view is volumetric WebGL2 when the browser can create that context. The control named Plain shows the same snapshot as a list or plane. Missing WebGL2 stays on Plain, keeps the snapshot, and does not throw.

```html
<div id="swarm"></div>
<script src="js/swarm-topology.js"></script>
<script>
  SwarmTopology.mount(document.getElementById("swarm"));
</script>
```

Single-file HTML already mounts. Add a later script only to attach a feed. `SwarmTopology.VERSION` is `1.0.0`.

## 3. Connect a pinned feed

`connectFeed` accepts an explicit URL only. The scheme must be `http:`, `https:`, `ws:`, or `wss:`, and the origin must be one pinned at export. Anything else fails closed, opens nothing, and does not throw.

```js
SwarmTopology.connectFeed({
  url: "https://stats.example/v1/stream",
  transport: "auto",
  intervalMs: 5000
});
```

`transport` is `auto`, `sse`, `ws`, or `poll`. `auto` tries SSE, then WebSocket, then poll. Poll `intervalMs` is an integer from 1000 to 300000. `headers` is a caller-supplied map of strings and is sent only on poll `fetch`. A non-empty `headers` object on `sse` or `ws` fails closed and opens nothing. On `auto`, headers are not attached to EventSource or WebSocket. They are sent only if the attempt falls through to poll.

Point the URL at a public projection from Cloudflare Workers, Projections, or the Fleet Collector. The body is either a `SwarmTopologySnapshot` or a `home.fleet-report/v1` document. Map the report, then replace state:

```js
var snapshot = SwarmTopology.fromHomerReport(report, activityEvents);
if (snapshot) SwarmTopology.setState(snapshot);
```

`fromHomerReport` performs no network I/O and does not throw. Invalid input returns `null` and does not change the view. Map each `home.activity-event/v3` record and append it with `pushEvent`. The queue holds at most 128 events, 4096 UTF-8 bytes each, and drops the oldest on overflow.

## 4. In-page adapter

Set `window.__topologyFeed` before mount. The bundle reads it only when `useTopologyFeed` is true. Required shape: `kind` `topology-feed-adapter`, `source` `staged_demo` or `live_api`, `getSnapshot()`, and `subscribe(onEvent)`. `getSnapshot` returns a validated snapshot or `null` and does not fetch. `subscribe` returns `unsubscribe`. Calling `unsubscribe` stops delivery and is safe more than once. The adapter does not fetch a URL.

```js
window.__topologyFeed = {
  kind: "topology-feed-adapter",
  source: "live_api",
  getSnapshot: function () {
    return SwarmTopology.fromHomerReport(latestReport, latestActivity);
  },
  subscribe: function (onEvent) {
    var n = 0;
    var timer = setInterval(function () {
      var snap = window.__topologyFeed.getSnapshot();
      if (!snap) return;
      n += 1;
      onEvent({
        id: "feed-" + n,
        kind: "feed",
        observation_utc: snap.observation_utc,
        subject_id: null,
        summary: "snapshot",
        freshness: snap.freshness
      });
    }, 5000);
    var stopped = false;
    return function unsubscribe() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
    };
  }
};
SwarmTopology.mount(document.getElementById("swarm"), { useTopologyFeed: true });
```

Timer callbacks are functions. Do not pass a string to `setTimeout` or `setInterval`. Feed strings render as text. The bundle source has no `eval`, no `Function` constructor, and no HTML-parsing insertion sinks.

## 5. Register a plugin

```js
SwarmTopology.registerPlugin("stats-hud", {
  onMount: function () {},
  onSnapshot: function () {},
  onEvent: function () {},
  onModeChange: function () {},
  onSelection: function () {},
  onDestroy: function () {}
});
```

Those six hook names are the whole set. Any other key rejects the registration, installs nothing, and does not throw. A duplicate name keeps the first registration and does not throw. A hook that throws is skipped. The view keeps running. `setMode("3d")` or `setMode("plain")` is the Plain switch. `destroy()` closes the feed, cancels animation frames, removes listeners, and empties the mount.

## 6. Honest badge

| Visible text | Attribute | When |
| --- | --- | --- |
| `STAGED DEMO` | `data-source-badge="staged_demo"` | Default mount, staged source, closed or failed feed, or a payload that only claims to be live |
| `LIVE API` | `data-source-badge="live_api"` | Snapshot `source` is `live_api`, `provenance_mode` is `live_feed`, and runtime attestation is `live_api` |

Attestation is a runtime record `{via, value}` kept beside the snapshot. `via: "transport"` is set only after this page's `connectFeed` opens an allowed pinned origin. `via: "adapter"` is set only when mount is calling `window.__topologyFeed` and that object's `source` is `live_api`. Keys named `attestation`, `badge`, or `source_badge` on a snapshot or event are ignored. Closing or failing the feed clears a transport attestation.

## 7. What to publish from Homer

Send a public `home.fleet-report/v1` projection and optional `home.activity-event/v3` lines. Keep stable ids, labels, status, and freshness. Drop private host identity, private labels, and private endpoints before the document reaches the page.

Status is `active`, `degraded`, `standby`, `disconnected`, or `unknown`. Freshness is `current`, `stale`, or `unknown` on the snapshot root, every node, every edge, and every event. A staged demo with a null observation time uses freshness `unknown`. Node kind is `ingress`, `broker`, `worker`, `store`, `external`, or `gate`. Edge identity is the string `source:target:edge_kind`. Node ids, edge ids, and event ids are unique. Every edge endpoint names a node id in the same snapshot.

## 8. Five checks

1. After `mount` with no feed, the badge reads `STAGED DEMO`, `data-source-badge` is `staged_demo`, and the page has issued no feed request.
2. `setState` of a snapshot that sets `source` to `live_api` and forges `attestation` still shows `STAGED DEMO`.
3. `connectFeed` to an origin you did not pass as `--connect-origin`, or to any other scheme, opens nothing and does not throw.
4. After a pinned feed opens, or after mount with a `live_api` adapter, the badge reads `LIVE API` only when snapshot source and provenance match.
5. `destroy()` empties the mount. The next mount is staged until a new live attestation is earned.
