import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";

function signalGroup(pid, signal) {
  if (pid === undefined) return false;
  try {
    process.kill(-pid, signal);
    return true;
  } catch (error) {
    if (error.code === "ESRCH") return false;
    throw error;
  }
}

async function stopWorker(child, closed) {
  if (signalGroup(child.pid, "SIGTERM")) {
    const deadline = Date.now() + 3000;
    // Wrangler can exit before its descendants. Check the whole process group.
    while (signalGroup(child.pid, 0)) {
      if (Date.now() >= deadline) {
        signalGroup(child.pid, "SIGKILL");
        break;
      }
      await delay(50);
    }
  }
  await closed;
}

async function waitForReady(child, signal) {
  let stdout = "";
  let stderr = "";
  let spawnError;
  child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
  child.on("error", (error) => (spawnError = error));
  const deadline = Date.now() + 55000;
  while (Date.now() < deadline && child.exitCode === null && child.signalCode === null) {
    signal.throwIfAborted();
    if (spawnError) throw spawnError;
    const ready = stripVTControlCharacters(stdout).match(
      /\bReady on (http:\/\/127\.0\.0\.1:[1-9]\d*)[ \t\r]*\n/,
    );
    if (ready) return ready[1];
    await delay(100, undefined, { signal });
  }
  assert.fail("Local Worker did not start:\n" + stdout + stderr);
}

async function runSmoke(enabled, signal) {
  signal.throwIfAborted();
  const storage = mkdtempSync(join(tmpdir(), "home-smoke-"));
  try {
    const child = spawn(
      process.execPath,
      [
        "node_modules/wrangler/bin/wrangler.js",
        "dev",
        "--local",
        ...(enabled ? ["--define", "__LOCAL_LEDGER_SMOKE__:true"] : []),
        "--config",
        "scripts/ledger-smoke/wrangler.jsonc",
        "--ip",
        "127.0.0.1",
        "--port",
        "0",
        "--inspector-port",
        "0",
        "--persist-to",
        storage,
      ],
      {
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
      },
    );
    const closed = new Promise((resolve) => child.once("close", resolve));
    try {
      const origin = await waitForReady(child, signal);
      const request = (path) =>
        fetch(new URL(path, origin), {
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        });
      if (!enabled) {
        for (const path of ["/health", "/"]) {
          const response = await request(path);
          const body = await response.text();
          assert.equal(response.status, 404, path + ": " + body);
          assert.equal(body, "Not found", path);
        }
        console.log("PASS: smoke endpoint refuses requests without the local compile-time opt-in");
        return;
      }

      const health = await request("/health");
      assert.equal(health.status, 200, await health.text());
      const response = await request("/");
      assert.equal(response.status, 200, await response.clone().text());
      assert.deepEqual(await response.json(), {
        first: "appended",
        retry: "duplicate",
        invalid: "refused",
        entries: 1,
        integrity: true,
      });
      console.log(
        "PASS: plain Wrangler/workerd append, Duplicate, Refused and verified history; no runtime code generation",
      );
    } finally {
      await stopWorker(child, closed);
    }
  } finally {
    rmSync(storage, { recursive: true, force: true });
  }
}

const shutdown = new AbortController();
function interrupt(signal) {
  process.exitCode = signal === "SIGINT" ? 130 : 143;
  shutdown.abort(new Error("Interrupted by " + signal));
}

process.on("SIGINT", interrupt);
process.on("SIGTERM", interrupt);
try {
  await runSmoke(false, shutdown.signal);
  await runSmoke(true, shutdown.signal);
} catch (error) {
  const { aborted, reason } = shutdown.signal;
  if (!aborted || (error !== reason && error.cause !== reason)) throw error;
} finally {
  process.off("SIGINT", interrupt);
  process.off("SIGTERM", interrupt);
}
