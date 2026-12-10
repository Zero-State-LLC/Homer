// Linux + Docker. Only synthetic data enters this disposable upstream relay.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { request } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { schnorr } from "@noble/curves/secp256k1.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { nostrEventId } from "../dist/mapping.js";
import { discover, RELAY, PAGE_SIZE } from "../dist/relay.js";
import { sweep } from "../dist/schedule.js";

// block/buzz 0.3.0, linux/amd64
const image =
  "ghcr.io/block/buzz@sha256:e326a0d99bd0bb1e875673483b12acf1e6c578d4e61b488531c238140d9b13b3";
const network = "homer-" + randomUUID();
const host = new URL(RELAY).host;
const community = randomUUID(),
  visible = randomUUID(),
  hidden = randomUUID();
const relay = schnorr.keygen(),
  member = schnorr.keygen();
const now = Math.floor(Date.now() / 1000);
const env = {
  ...process.env,
  POSTGRES_PASSWORD: randomUUID(),
  BUZZ_RELAY_PRIVATE_KEY: bytesToHex(relay.secretKey),
  RELAY_OWNER_PUBKEY: bytesToHex(schnorr.keygen().publicKey),
};
env.DATABASE_URL = "postgres://postgres:" + env.POSTGRES_PASSWORD + "@db/postgres";
function docker(args, input) {
  return execFileSync("docker", args, {
    env,
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "inherit"],
    timeout: 120000,
  }).trim();
}
function start(name, ...args) {
  docker([
    "run",
    "-d",
    "--network",
    network,
    "--network-alias",
    name,
    "--name",
    network + "-" + name,
    ...args,
  ]);
}
async function ready(service, check) {
  const deadline = Date.now() + 45000;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      if (
        Date.now() >= deadline ||
        docker(["inspect", "--format", "{{.State.Running}}", network + "-" + service]) !== "true"
      )
        throw error;
    }
    await delay(1000);
  }
}
// All variable SQL inputs below are generated here from UUIDs, hex and integers.
const binary = (hex) => "decode('" + hex + "','hex')";
const reader = binary(bytesToHex(member.publicKey));
function seedEvent(channel, kind, tags, content, key, timestamp = now) {
  const event = { kind, tags, created_at: timestamp, content, pubkey: bytesToHex(key.publicKey) };
  const id = nostrEventId(event);
  const sig = bytesToHex(schnorr.sign(hexToBytes(id), key.secretKey));
  return `INSERT INTO events (community_id,id,pubkey,created_at,kind,tags,content,sig,channel_id,d_tag)
    VALUES ('${community}',${binary(id)},${binary(event.pubkey)},to_timestamp(${timestamp}),${kind},'${JSON.stringify(tags)}','${content}',${binary(sig)},'${channel}',${kind === 39000 ? "'" + channel + "'" : "NULL"});`;
}
function seed() {
  const sql = [
    `INSERT INTO communities(id,host) VALUES ('${community}','${host}');
    INSERT INTO relay_members(community_id,pubkey,role) VALUES ('${community}','${bytesToHex(member.publicKey)}','member');`,
  ];
  for (const channel of [visible, hidden]) {
    sql.push(`INSERT INTO channels(community_id,id,name,created_by) VALUES ('${community}','${channel}','${channel}',${reader});
    INSERT INTO channel_members(community_id,channel_id,pubkey,role) VALUES ('${community}','${channel}',${reader},'owner');`);
    const tags = [["d", channel]];
    if (channel === hidden) tags.push(["hidden"]);
    sql.push(seedEvent(channel, 39000, tags, "", relay));
  }
  for (let i = 0; i <= PAGE_SIZE; i++)
    sql.push(seedEvent(visible, 9, [["h", visible]], "synthetic-" + i, member));
  insert(sql);
}
function insert(sql) {
  docker(
    ["exec", "-i", network + "-db", "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres"],
    sql.join("\n"),
  );
}
let address;
let pages = 0;
async function send(req) {
  const url = new URL(req.url);
  assert.equal(url.origin, RELAY);
  assert.ok(["/info", "/query"].includes(url.pathname));
  const body = await req.text();
  if (body && JSON.parse(body)[0].kinds[0] === 9) pages++;
  // Preserve the signed authority. Never resolve its DNS or follow redirects.
  return new Promise((resolve, reject) => {
    const local = request(
      {
        hostname: address,
        port: 3000,
        path: url.pathname,
        method: req.method,
        headers: { ...Object.fromEntries(req.headers), host },
        signal: req.signal,
      },
      (res) => {
        if (res.statusCode !== 200) console.log(url.pathname, res.statusCode);
        resolve(new Response(res, { status: res.statusCode }));
      },
    );
    local.on("error", reject);
    local.end(body);
  });
}
async function qualify() {
  const info = await ready("relay", () => discover(send));
  assert.equal(info.self, bytesToHex(relay.publicKey));
  console.log("Rust relay", info.version);
  const ledger = new Set();
  function run(previous, channel = visible, key = bytesToHex(member.secretKey)) {
    return sweep(previous, now, {
      key,
      send,
      catalog: async () => ({
        version: 1,
        revision: 1,
        channels: [{ channel, label: "test", enabled: true, flagChannel: false }],
      }),
      append: async (event) => {
        if (ledger.has(event.eventKey)) return { outcome: "duplicate" };
        ledger.add(event.eventKey);
        if (ledger.size === PAGE_SIZE) throw Error("interrupted after append");
        return { outcome: "appended" };
      },
    });
  }
  assert.equal(
    (await run(undefined, visible, bytesToHex(schnorr.keygen().secretKey))).state.failure,
    "auth",
  );
  assert.equal((await run(undefined, hidden)).state.failure, "channel");
  assert.equal(pages, 0);
  console.log("Unadmitted key and hidden channel refused before message queries");
  const interrupted = await run();
  assert.equal(interrupted.state.failure, "ledger");
  assert.deepEqual(interrupted.state.cursors, {});
  const replay = await run(interrupted.state);
  assert.equal(replay.state.failure, null);
  assert.deepEqual(replay.totals, { appended: 1, duplicate: PAGE_SIZE, refused: {} });
  assert.equal(replay.state.cursors[visible], now);
  insert([
    seedEvent(visible, 9, [["h", visible]], "late", member, now - 599),
    seedEvent(visible, 9, [["h", visible]], "outside-window", member, now - 601),
    seedEvent(visible, 9, [["h", visible]], "future", member, now + 1200),
  ]);
  const overlap = await run(replay.state);
  assert.equal(overlap.state.failure, null);
  assert.deepEqual(overlap.totals, {
    appended: 1,
    duplicate: PAGE_SIZE + 1,
    refused: { future_timestamp: 1 },
  });
  assert.equal(overlap.state.cursors[visible], now);
  assert.equal(ledger.size, PAGE_SIZE + 2);
  console.log("Tied page, interruption, replay and overlap passed", ledger.size);
}
docker(["network", "create", "--internal", network]);
try {
  start("db", "-e", "POSTGRES_PASSWORD", "postgres:17-alpine");
  start("cache", "redis:7-alpine");
  await ready("db", () =>
    docker(["exec", network + "-db", "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]),
  );
  docker([
    "run",
    "--rm",
    "--network",
    network,
    "-e",
    "DATABASE_URL",
    "--entrypoint",
    "/usr/local/bin/buzz-admin",
    image,
    "migrate",
  ]);
  seed();
  start(
    "relay",
    "-e",
    "DATABASE_URL",
    "-e",
    "REDIS_URL=redis://cache:6379",
    "-e",
    "RELAY_URL=wss://" + host,
    "-e",
    "BUZZ_RELAY_PRIVATE_KEY",
    "-e",
    "RELAY_OWNER_PUBKEY",
    "-e",
    "BUZZ_REQUIRE_RELAY_MEMBERSHIP=true",
    // This query-only fixture has no S3 service for Buzz's Git pack store.
    "-e",
    "BUZZ_GIT_CONFORMANCE_PROBE=false",
    "-e",
    "BUZZ_AUDIT_ENABLED=false",
    "--entrypoint",
    "/usr/local/bin/buzz-relay",
    image,
  );
  // Linux can reach the internal bridge directly. No host ports are published.
  address = docker([
    "inspect",
    "--format",
    "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
    network + "-relay",
  ]);
  assert.match(address, /^\d+\.\d+\.\d+\.\d+$/);
  await qualify();
} catch (error) {
  const { stdout, stderr } = spawnSync("docker", ["logs", "--tail", "20", network + "-relay"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  console.error(
    (stdout + stderr)
      .replaceAll(env.POSTGRES_PASSWORD, "[redacted]")
      .replace(/[0-9a-f]{64,}/gi, "[redacted]"),
  );
  throw error;
} finally {
  for (const name of ["relay", "cache", "db"]) {
    try {
      docker(["rm", "-fv", network + "-" + name]);
    } catch {
      console.warn("Container unavailable", name);
    }
  }
  docker(["network", "rm", network]);
}
