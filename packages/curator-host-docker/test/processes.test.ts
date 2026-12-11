import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { MAX_PENDING_INPUT_BYTES, nodeProcesses } from "../src/index.js";

describe("real processes", () => {
  test("output is captured without a shell", async () => {
    const result = await nodeProcesses.run(process.execPath, ["-e", "console.log('$HOME')"]);
    expect(result).toEqual({ code: 0, stdout: "$HOME\n", stderr: "" });
  });

  test("a child runs in the folder it is given", async () => {
    const dir = await realpath(await mkdtemp(join(tmpdir(), "curator-cwd-")));
    try {
      const printCwd = ["-e", "process.stdout.write(process.cwd())"];
      const run = await nodeProcesses.run(process.execPath, printCwd, { cwd: dir });
      expect(run.stdout).toBe(dir);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("a time limit ends the child and everything it started", async () => {
    const started = Date.now();
    // The background sleep keeps the output pipe open after bash itself is gone.
    const result = await nodeProcesses.run("/bin/bash", ["-c", "sleep 8 & echo $!; wait"], {
      timeoutMs: 500,
    });
    expect(Date.now() - started).toBeLessThan(1500);
    expect(result.code).toBe(-1);
    const sleeper = Number(result.stdout.trim());
    expect(Number.isSafeInteger(sleeper) && sleeper > 0).toBe(true);
    // A killed process may linger briefly until it is reaped; it must be gone within a second.
    const alive = () => {
      try {
        process.kill(sleeper, 0);
        return true;
      } catch (error) {
        expect((error as NodeJS.ErrnoException).code).toBe("ESRCH");
        return false;
      }
    };
    for (let waited = 0; alive() && waited < 1000; waited += 20) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(alive()).toBe(false);
  });

  test("a child that stops reading its input is killed before the host buffers too much", async () => {
    const child = nodeProcesses.start(process.execPath, ["-e", "setTimeout(() => {}, 30000)"]);
    const line = "x".repeat(64 * 1024) + "\n";
    for (let sent = 0; sent <= MAX_PENDING_INPUT_BYTES * 2; sent += line.length) child.write(line);
    expect(await child.exited).not.toBe(0);
  });
});
