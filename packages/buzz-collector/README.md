# Buzz Collector

Maps signed Buzz channel messages to Activity Events (contract version 2). Contract:
the [Buzz spec](../../specs/buzz/spec.md), "Mapping a Buzz event".

```ts
import { mapBuzzEvent } from "@zs-home/buzz-collector";

const result = mapBuzzEvent(relayEvent, {
  relayOrigin: "https://relay.example.test",
  channel: "<channel uuid>",
  collectedAt: "2026-11-23T15:05:00Z",
});
```

## What the mapper checks

In the spec's order, refusing with a reason code at the first failure:

1. The event's shape: 64-character lowercase hex `id` and `pubkey`, a 128-character
   `sig`, a non-negative integer `created_at`, string `content`, string-array `tags`,
   all within size limits, and kind 9 (a channel message).
2. The `id` is the NIP-01 hash of the event, and the signature verifies.
3. Exactly one `h` tag, naming the channel in context.
4. `created_at` no more than ten minutes past `collectedAt`.

A message tagged `["t", "knowledge-flag"]` becomes `knowledge.flagged`; any other
becomes `message.posted`. A NIP-10 `e` tag marked `root`, or else `reply`, makes it a
thread reply, with the root's `buzz://message` link as evidence.

Only metadata and a link leave the mapper. Message text, display names, mentions,
attachments and the raw event never do, and subjects are fixed text.

## Channel allowlist

`BuzzChannelCatalog` loads a fresh, validated snapshot on every use: a revision and,
per channel, its UUID, a label for people, whether it is enabled, and whether it
is a flag channel. `replace` is compare-and-swap, and a stale writer is refused.
`channelAdmission` reads a channel only when it is listed and enabled, and never a
direct message: relay metadata (kind 39000) with the `hidden` tag is refused, and
missing or mismatched metadata fails closed. An empty catalog admits nothing. The
catalog Worker stores it and serves the admin API and a read-only listing.

## Signatures

`mapBuzzEvent` uses the pinned BIP-340 verifier from `@noble/curves`.
`createBuzzMapper` remains available for isolated mapper tests.

## Scheduled collection

The outbound-only `homer-buzz` Worker runs every five minutes. It returns 404
on all HTTP paths. The checked-in configuration disables collection.
See [ADR 014](../../specs/adr/014-homer-buzz-worker.md) and the
[collection contract](../../specs/buzz/spec.md#collection).

Each tick reads public NIP-11 info and the reviewed catalog. Only enabled
channels with relay-signed, matching, non-hidden metadata reach the kind 9
query. The Worker signs the exact POST body using NIP-98, refuses redirects
and makes no federated identity fallback. Pages use the relay's composite
`until` and `before_id` cursor. A non-advancing cursor, 100 full 50-event
pages in one channel, or a response over 8 MiB fails the sweep. Check for a
large initial backlog before activation. A saturated channel needs a reviewed
backfill or a budget change before collection can advance.

The singleton stores the previous successful cursors until every channel
finishes. Replays overlap by ten minutes. Duplicate ledger receipts are safe.
The internal `status()` reports Unix seconds and marks failed or 15-minute-old
runs stale. Logs contain counts and fixed failure codes. Relay policy changes
and collection failures queue Alerts. Sending those Alerts belongs to ZER-115.

## Qualification and rollback

1. Build the workspace and run `npm test --ignore-scripts -- packages/buzz-collector`.
   The Node loopback bridge checks actual request bytes. The Worker suite uses
   disposable keys, local catalog and ledger objects and synthetic responses.
2. On Linux x64 with a local Docker Engine, run `npm run build` and then
   `node packages/buzz-collector/test/rust-relay.mjs` from the repository root.
   The Buzz Rust relay workflow runs the same check. It starts the upstream
   Buzz 0.3.0 release with PostgreSQL 17 and Redis 7 on an internal bridge.
   The test seeds signed synthetic data directly into the migrated database,
   then sends real NIP-98 requests to the private container address. It keeps
   the canonical Host header and publishes no ports. It checks a denied key,
   a hidden channel, tied timestamps, interrupted appends, replay and overlap.
   The ledger here is an in-memory set. The Worker suite covers Durable Objects.
   The test removes its containers, volumes and network on exit. Never supply
   production keys to it.
3. Under the deployment gate, verify the target catalog and ledger script
   names and match `CATALOG_NAME` to the catalog Worker. Provision only the
   admitted Homer identity from ZER-48 as the 32-byte lowercase hex Worker
   secret `BUZZ_HOMER_PRIVATE_KEY`. Never use a teammate's credentials.
4. Enable `BUZZ_COLLECTION_ENABLED` only for an approved environment.
   Confirm a successful sweep, a duplicate on overlap and the expected ledger
   history without logging raw relay data. To stop collection, disable the
   flag and retain the Durable Object and its migration for recovery.
