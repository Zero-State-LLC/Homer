import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { EventLedgerObject } from "./ledger-object.js";
import { checkedHead, exactKeys, MAX_LEDGER_ARCHIVE_BYTES } from "./archive.js";
import { snapshot } from "./canonical.js";
import {
  parseLedgerRecoveryParams,
  runLedgerRecovery,
  type LedgerRecoveryParams,
  type LedgerRecoveryPort,
} from "./recovery-runner.js";
import { backupLedger, recoverLedger, type PagedParams } from "./paged-recovery.js";
export { EventLedgerObject };
type RecoveryParams = LedgerRecoveryParams | PagedParams;
interface RecoveryEnv {
  SOURCE_LEDGER?: DurableObjectNamespace<EventLedgerObject>;
  RECOVERY_LEDGER: DurableObjectNamespace<EventLedgerObject>;
  ARCHIVE_BUCKET: R2Bucket;
  SOURCE_LEDGER_NAME?: string;
  RECOVERY_ENABLED?: string;
  RESTORE_ENABLED?: string;
}
export class LedgerRecoveryWorkflow extends WorkflowEntrypoint<RecoveryEnv, RecoveryParams> {
  async run(event: WorkflowEvent<RecoveryParams>, step: WorkflowStep) {
    if (this.env.RECOVERY_ENABLED !== "true") throw new Error("recovery_disabled");
    if (typeof event.payload === "object" && event.payload !== null && "version" in event.payload)
      return runPagedRecovery(this.env, event.payload, step);
    // Explicit wire contracts preserve the Activity Event's arbitrary JSON data.
    const source = openSource(this.env) as unknown as LedgerRecoveryPort;
    const params = parseLedgerRecoveryParams(event.payload);
    const target = this.env.RECOVERY_LEDGER.get(
      this.env.RECOVERY_LEDGER.idFromName(params.drillId),
    ) as unknown as LedgerRecoveryPort;
    return step.do(
      "verify Event Ledger recovery",
      { retries: { limit: 0, delay: "1 second" }, timeout: "2 minutes" },
      () =>
        runLedgerRecovery(params, source, target, {
          load: async (key) => {
            const object = await this.env.ARCHIVE_BUCKET.get(key);
            if (!object) return null;
            if (object.size > MAX_LEDGER_ARCHIVE_BYTES) throw new Error("ledger_archive_too_large");
            return JSON.parse(await object.text()) as unknown;
          },
          saveIfAbsent: async (key, archive) => {
            await this.env.ARCHIVE_BUCKET.put(key, JSON.stringify(archive), {
              onlyIf: { etagDoesNotMatch: "*" },
              httpMetadata: { contentType: "application/json" },
            });
          },
        }),
    );
  }
}
function parsePagedParams(input: unknown): PagedParams {
  try {
    const params = snapshot(input) as PagedParams;
    if (params.version !== 2) throw new Error();
    const keys = ["version", "mode", "expectedHead"];
    if (params.mode === "backup") {
      exactKeys(params, keys);
    } else {
      exactKeys(params, [...keys, "backupId", "drillId", "expectedDigest"]);
      parseLedgerRecoveryParams(params);
      if (typeof params.backupId !== "string" || !/^[a-f0-9]{64}$/.test(params.backupId))
        throw new Error();
    }
    checkedHead(params.expectedHead);
    return params;
  } catch {
    throw new Error("invalid_ledger_recovery_parameters");
  }
}

export async function runPagedRecovery(env: RecoveryEnv, input: unknown, step: WorkflowStep) {
  if (env.RECOVERY_ENABLED !== "true") throw new Error("recovery_disabled");
  const params = parsePagedParams(input);
  if (params.mode === "backup")
    return backupLedger(params.expectedHead, openSource(env), env.ARCHIVE_BUCKET, step);
  if (params.mode === "restore" && env.RESTORE_ENABLED !== "true")
    throw new Error("recovery_disabled");
  return recoverLedger(params, env.RECOVERY_LEDGER, env.ARCHIVE_BUCKET, step);
}
function openSource(env: RecoveryEnv) {
  const { SOURCE_LEDGER, SOURCE_LEDGER_NAME } = env;
  if (!SOURCE_LEDGER || !SOURCE_LEDGER_NAME) throw new Error("recovery_disabled");
  return SOURCE_LEDGER.get(SOURCE_LEDGER.idFromName(SOURCE_LEDGER_NAME));
}
export default {
  fetch() {
    return new Response(null, { status: 404 });
  },
};
