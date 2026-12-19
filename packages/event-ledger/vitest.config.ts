import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  plugins: [
    cloudflareTest({
      main: "./packages/event-ledger/test/worker.ts",
      wrangler: { configPath: "./packages/event-ledger/wrangler.jsonc" },
      miniflare: {
        bindings: { RECOVERY_ENABLED: "true", RESTORE_ENABLED: "true" },
        durableObjects: {
          RECOVERY_LEDGER: { className: "RecoveryLedgerObject", useSQLite: true },
        },
        r2Buckets: ["ARCHIVE_BUCKET"],
      },
    }),
  ],
  test: {
    name: "workers",
    fileParallelism: false,
    include: [
      "packages/event-ledger/test/ledger.test.ts",
      "packages/event-ledger/test/concurrency.test.ts",
      "packages/event-ledger/test/archive.test.ts",
      "packages/event-ledger/test/paged-recovery.test.ts",
    ],
    testTimeout: 30000,
  },
});
