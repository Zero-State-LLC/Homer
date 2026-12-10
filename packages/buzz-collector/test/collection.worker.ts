import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { expect, it, vi } from "vitest";
import { collectBuzzChannel, nostrEventId, type BuzzChannelRun } from "../src/index.js";

const channel = "00000000-0000-4000-8000-000000000001";
const startedAt = 1795449600;
const cursor = startedAt - 100;
const metadata = { kind: 39000, tags: [["d", channel]] };
const key = schnorr.keygen();
function signed(created_at: number) {
  const body = {
    pubkey: bytesToHex(key.publicKey),
    kind: 9,
    tags: [["h", channel]],
    created_at,
    content: "private fixture",
  };
  const id = nostrEventId(body);
  return { ...body, id, sig: bytesToHex(schnorr.sign(hexToBytes(id), key.secretKey)) };
}
const newest = signed(startedAt - 10);
const older = signed(cursor - 50);

function relay(...pages: unknown[][]) {
  return vi.fn(async function* () {
    for (const page of pages) yield Promise.resolve(page);
  });
}

function run(overrides: Partial<BuzzChannelRun> = {}) {
  return {
    channel,
    startedAt,
    cursor,
    relayOrigin: "https://relay.example.test",
    catalog: {
      version: 1,
      revision: 1,
      channels: [{ channel, label: "test", enabled: true, flagChannel: false }],
    },
    metadata,
    pages: relay([newest]),
    append: () => Promise.resolve({ outcome: "appended" as const }),
    ...overrides,
  } satisfies BuzzChannelRun;
}

it("queries the overlap once and counts mixed pages without leaking text", async () => {
  const pages = relay(
    [newest, { ...newest, sig: "0".repeat(128) }],
    [older, newest, signed(startedAt + 601)],
  );
  const input = run({
    pages,
    append: (event) => {
      expect(JSON.stringify(event)).not.toContain("private fixture");
      return Promise.resolve({
        outcome: event.provenance.sourceObjectId === newest.id ? "duplicate" : "appended",
      });
    },
  });
  expect(await collectBuzzChannel(input)).toEqual({
    ok: true,
    cursor: newest.created_at,
    appended: 1,
    duplicate: 2,
    refused: { bad_signature: 1, future_timestamp: 1 },
  });
  expect(pages).toHaveBeenCalledExactlyOnceWith({
    kinds: [9],
    "#h": [channel],
    since: cursor - 600,
  });
});

it("caps admitted clock skew and clamps the overlap at the epoch", async () => {
  const pages = relay([signed(startedAt + 600)]);
  expect(await collectBuzzChannel(run({ cursor: 0, pages }))).toMatchObject({
    ok: true,
    cursor: startedAt,
  });
  expect(pages).toHaveBeenCalledWith(expect.objectContaining({ since: 0 }));
});

it("holds the cursor for empty, old or refused-only pages", async () => {
  for (const page of [[], [older], [signed(startedAt + 601)]]) {
    expect(
      await collectBuzzChannel(
        run({
          pages: relay(page),
        }),
      ),
    ).toMatchObject({ ok: true, cursor });
  }
});

it("does not query hidden, disabled, missing or malformed channels", async () => {
  for (const changes of [
    { metadata: { kind: 39000, tags: [...metadata.tags, ["hidden"]] } },
    { metadata: null },
    { catalog: null },
    { catalog: { version: 1, revision: 1, channels: [] } },
    {
      catalog: {
        version: 1,
        revision: 1,
        channels: [{ channel, label: "test", enabled: false, flagChannel: false }],
      },
    },
  ]) {
    const pages = relay([newest]);
    expect(await collectBuzzChannel(run({ ...changes, pages }))).toMatchObject({
      ok: false,
      cursor,
    });
    expect(pages).not.toHaveBeenCalled();
  }
});

it("replays after a later page fails without exposing the relay error", async () => {
  const pages = async function* () {
    yield* relay([newest])();
    throw new Error("private fixture");
  };
  expect(await collectBuzzChannel(run({ pages }))).toEqual({
    ok: false,
    cursor,
    reason: "relay_failed",
  });
  expect(
    await collectBuzzChannel(run({ append: () => Promise.resolve({ outcome: "duplicate" }) })),
  ).toMatchObject({ ok: true, cursor: newest.created_at, duplicate: 1 });
});

it("holds the original cursor on a ledger failure after a successful append", async () => {
  for (const outcome of ["conflict", "refused", "throw"] as const) {
    let count = 0;
    const result = await collectBuzzChannel(
      run({
        pages: relay([newest, older]),
        append: () => {
          if (++count === 1) return Promise.resolve({ outcome: "appended" });
          if (outcome === "throw") throw new Error("private fixture");
          return Promise.resolve({ outcome });
        },
      }),
    );
    expect(result).toEqual({ ok: false, cursor, reason: "ledger_failed" });
  }
});

it("refuses invalid run state before any query", async () => {
  for (const changes of [
    { startedAt: NaN },
    { cursor: -1 },
    { cursor: startedAt + 1 },
    { relayOrigin: "http://relay.example.test" },
  ]) {
    const pages = relay([]);
    expect(await collectBuzzChannel(run({ ...changes, pages }))).toMatchObject({
      ok: false,
      reason: "invalid_context",
    });
    expect(pages).not.toHaveBeenCalled();
  }
});
