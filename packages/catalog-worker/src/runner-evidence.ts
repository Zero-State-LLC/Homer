import type { GitHubJobObservation } from "@zs-home/github-sync";
import { json } from "./http.js";
import { jobAttemptPage } from "./runner-ui.js";
import { isRunner, parseHeartbeatBudgetMs, type RunnerFleetObject } from "./runner-store.js";
import type { RunnerEnv } from "./runner-http.js";

export const jobAttemptPath = "/v1/admin/runners/job-attempt";

interface JobIdentity {
  repositoryId: number;
  workflowRunId: number;
  jobId: number;
}

function readId(value: string | null): number | null {
  if (value === null || !/^[1-9][0-9]{0,15}$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

export function jobIdentityFrom(url: URL): JobIdentity | null {
  if (url.search.length > 128) return null;
  const params = url.searchParams;
  if ([...params].length !== 3) return null;
  const repositoryId = readId(params.get("repositoryId"));
  const workflowRunId = readId(params.get("workflowRunId"));
  const jobId = readId(params.get("jobId"));
  return repositoryId && workflowRunId && jobId ? { repositoryId, workflowRunId, jobId } : null;
}

interface JobEvidenceReceipt {
  readonly sequence: number;
  readonly deliveryId: string;
  readonly receivedAt: string;
  readonly payloadSha256: string;
  readonly evidenceKey: string;
}

interface JobEvidenceHistory {
  readonly state: GitHubJobObservation["status"] | "unknown";
  readonly observation: GitHubJobObservation | null;
  readonly receipts: readonly JobEvidenceReceipt[];
  readonly conflicts: readonly string[];
  readonly historyTruncated: boolean;
}

/** Trusted, read-only adapter. Catalog owns its future read model (ADR 013). */
export interface JobEvidenceReader {
  readJob(repositoryId: number, workflowRunId: number, jobId: number): Promise<JobEvidenceHistory>;
}

type RunnerLifecycle = Exclude<ReturnType<RunnerFleetObject["lifecycle"]>, string>;

interface CurrentRunner {
  readonly machineId: string;
  readonly alias: string;
  readonly configRevision: number;
  readonly desiredState: RunnerLifecycle["desiredState"];
  readonly hostFreshness: RunnerLifecycle["observation"]["freshness"];
  readonly host: RunnerLifecycle["observation"]["latest"];
  readonly operator: RunnerLifecycle["history"][number] | undefined;
}

export interface JobAttemptDetail {
  readonly identity: JobIdentity;
  readonly currentRunner: CurrentRunner | null;
  readonly observation: GitHubJobObservation | null;
  readonly receipts: readonly JobEvidenceReceipt[];
  readonly conflicts: readonly string[];
  readonly historyTruncated: boolean;
}

async function currentRunner(
  env: RunnerEnv,
  job: GitHubJobObservation | null,
): Promise<CurrentRunner | null> {
  if (!job?.runnerId || !env.CATALOG_NAME?.trim() || !env.MAPPING_CATALOG || !env.RUNNER_FLEET)
    return null;
  try {
    const mappings = env.MAPPING_CATALOG.get(env.MAPPING_CATALOG.idFromName(env.CATALOG_NAME));
    const snapshot = await mappings.read();
    if (
      !snapshot.repositories.some(
        (mapping) =>
          mapping.enabled &&
          mapping.repositoryId === job.repositoryId &&
          mapping.repository === job.repository,
      )
    )
      return null;

    const fleet = env.RUNNER_FLEET.get(env.RUNNER_FLEET.idFromName(env.CATALOG_NAME));
    const { config } = await fleet.read();
    const matches = config.machines.filter(
      (candidate) =>
        isRunner(candidate) &&
        candidate.runnerId === job.runnerId &&
        candidate.repository === job.repository,
    );
    const machine = matches.length === 1 ? matches[0] : undefined;
    if (!machine) return null;
    const budget = parseHeartbeatBudgetMs(env.RUNNER_HEARTBEAT_BUDGET_SECONDS);
    const lifecycle = await fleet.lifecycle(machine.id, budget);
    if (typeof lifecycle === "string" || lifecycle.configRevision !== config.revision) return null;
    return {
      machineId: machine.id,
      alias: machine.alias,
      configRevision: lifecycle.configRevision,
      desiredState: lifecycle.desiredState,
      hostFreshness: lifecycle.observation.freshness,
      host: lifecycle.observation.latest,
      operator: lifecycle.history.at(-1),
    };
  } catch {
    return null;
  }
}

export async function jobAttemptResponse(identity: JobIdentity, env: RunnerEnv): Promise<Response> {
  const reader = env.JOB_EVIDENCE_READER;
  if (!reader) return json({ error: "job_evidence_unavailable" }, 503);

  const { repositoryId, workflowRunId, jobId } = identity;
  let history: JobEvidenceHistory;
  try {
    history = await reader.readJob(repositoryId, workflowRunId, jobId);
  } catch {
    return json({ error: "job_evidence_unavailable" }, 503);
  }

  const receiptKey = `github:workflow_job:${repositoryId}/${workflowRunId}/${jobId}`;
  const observation =
    history.state === "unknown" || history.historyTruncated || history.conflicts.length
      ? null
      : history.observation;
  if (
    history.receipts.length > 200 ||
    history.receipts.some(
      (receipt) => !receipt || receipt.evidenceKey !== `${receiptKey}/${receipt.deliveryId}`,
    ) ||
    (observation &&
      (observation.repositoryId !== repositoryId ||
        observation.workflowRunId !== workflowRunId ||
        observation.jobId !== jobId ||
        observation.status !== history.state ||
        !/^Zero-State-LLC\/(?![.]{1,2}$)[A-Za-z0-9._-]{1,100}$/.test(observation.repository) ||
        observation.evidenceUrl !==
          `https://github.com/${observation.repository}/actions/runs/${workflowRunId}/job/${jobId}`))
  ) {
    return json({ error: "job_evidence_unavailable" }, 503);
  }
  return jobAttemptPage({
    ...history,
    observation,
    identity,
    currentRunner: await currentRunner(env, observation),
  });
}
