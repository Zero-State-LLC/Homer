import { describe, expect, test } from "vitest";
import { MAX_PENDING_INPUT_BYTES, nodeProcesses } from "../src/index.js";

describe("real processes", () => {
  test("output is captured without a shell", async () => {
    const result = await nodeProcesses.run(process.execPath, ["-e", "console.log('$HOME')"]);
    expect(result).toEqual({ code: 0, stdout: "$HOME\n", stderr: "" });
  });

  test("a child that stops reading its input is killed before the host buffers too much", async () => {
    const child = nodeProcesses.start(process.execPath, ["-e", "setTimeout(() => {}, 30000)"]);
    const line = "x".repeat(64 * 1024) + "\n";
    for (let sent = 0; sent <= MAX_PENDING_INPUT_BYTES * 2; sent += line.length) child.write(line);
    expect(await child.exited).not.toBe(0);
  });

  test("run kills a child ignoring SIGTERM on timeout and reports timedOut", async () => {
    const result = await nodeProcesses.run(
      process.execPath,
      ["-e", "process.on('SIGTERM', () => {}); setTimeout(() => console.log('late'), 1500);"],
      { timeoutMs: 250 },
    );
    expect(result.timedOut).toBe(true);
    expect(result.stdout).toBe("");
  });

  test("start captures bounded stderr and enforces timeoutMs", async () => {
    const child = nodeProcesses.start(
      process.execPath,
      ["-e", "process.stderr.write('boom-stderr'); setTimeout(() => {}, 1500);"],
      { timeoutMs: 250 },
    );
    const code = await child.exited;
    expect(code).not.toBe(0);
    expect(child.timedOut?.()).toBe(true);
    expect(child.stderr?.()).toContain("boom-stderr");
  });
});
