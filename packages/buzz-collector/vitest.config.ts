import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  plugins: [
    cloudflareTest({
      miniflare: { compatibilityDate: "2026-11-18", compatibilityFlags: ["nodejs_compat"] },
    }),
  ],
  test: { name: "buzz-workers", include: ["packages/buzz-collector/test/**/*.worker.ts"] },
});
