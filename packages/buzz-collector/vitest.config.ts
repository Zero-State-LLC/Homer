import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./packages/buzz-collector/test/wrangler.jsonc" },
      miniflare: { bindings: { BUZZ_HOMER_PRIVATE_KEY: randomBytes(32).toString("hex") } },
    }),
  ],
  test: { name: "buzz-workers", include: ["packages/buzz-collector/test/**/*.worker.ts"] },
});
