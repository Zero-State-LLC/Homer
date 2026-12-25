import { expect, it, vi } from "vitest";
import { nodeRunner } from "../src/index.js";

it("passes configuration to children without ambient credentials", async () => {
  vi.stubEnv("GH_HOST", "example.test");
  vi.stubEnv("HOMER_LINEAR_API_KEY", "example");
  vi.stubEnv("HOMER_CLOUDFLARE_API_TOKEN", "example");
  vi.stubEnv("OP_SERVICE_ACCOUNT_TOKEN", "example");
  try {
    const child = `
      const names = Object.keys(process.env);
      if (names.some(name => name.startsWith("HOMER_"))) process.exit(1);
      if (names.includes("OP_SERVICE_ACCOUNT_TOKEN")) process.exit(2);
      if (process.env.GH_HOST !== "example.test") process.exit(3);
    `;
    const result = await nodeRunner(process.execPath, ["-e", child]);
    expect(result.code).toBe(0);
  } finally {
    vi.unstubAllEnvs();
  }
});
