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

      const child = nodeProcesses.start(process.execPath, printCwd, { cwd: dir });
      let started = "";
      child.onStdout((chunk) => {
        started += chunk;
      });
      expect(await child.exited).toBe(0);
      expect(started).toBe(dir);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("a child that stops reading its input is killed before the host buffers too much", async () => {
    const child = nodeProcesses.start(process.execPath, ["-e", "setTimeout(() => {}, 30000)"]);
    const line = "x".repeat(64 * 1024) + "\n";
    for (let sent = 0; sent <= MAX_PENDING_INPUT_BYTES * 2; sent += line.length) child.write(line);
    expect(await child.exited).not.toBe(0);
  });
});
