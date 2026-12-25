/**
 * Pure mapping of GitHub workflow_job webhooks and read-only Actions enrichment.
 * The caller MUST authenticate the original webhook bytes before calling this.
 * No effects, API calls, Actor Identity Bindings, or runner assignments occur here.
 */
import { BUILD_VERSION } from "@zs-home/shared-contracts/workers";
import { isPlainRecord, utc, validRepo } from "./validation.js";

export interface GitHubJobContext {
  repositoryId: number;
  repository: string;
  collectedAt: string;
  deliveryId: string;
}

export interface GitHubProviderActor {
  id: number;
  login: string;
}

export interface GitHubJobObservation {
  version: 1;
  repositoryId: number;
  repository: string;
  workflowRunId: number;
  jobId: number;
  runAttempt: number | null;
  workflowId: number | null;
  jobName: string;
  status: "queued" | "in_progress" | "completed";
  conclusion: string | null;
  headSha: string | null;
  runnerId: number | null;
  runnerGroupId: number | null;
  createdAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  originalActor: GitHubProviderActor | null;
  triggeringActor: GitHubProviderActor | null;
  evidenceUrl: string;
  provenance: {
    sourceSystem: "github";
    sourceObjectId: string;
    sourceUrl: string;
    collector: "homer-github-workflow-job";
    /** The Build Version of the code that mapped the job. */
    collectorVersion: string;
    collectedAt: string;
    deliveryId: string;
  };
}

export type GitHubJobMappingResult =
  | { outcome: "mapped"; observation: GitHubJobObservation }
  | { outcome: "ignored"; reason: "unsupported_action" }
  | { outcome: "refused"; reason: string };

export type GitHubJobEnrichmentResult =
  | { outcome: "enriched"; observation: GitHubJobObservation }
  | { outcome: "refused"; reason: string };

function object(value: unknown): Record<string, unknown> | null {
  return isPlainRecord(value) ? value : null;
}
function id(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
function optionalUtc(value: unknown): value is string | null {
  return value === null || utc(value);
}
function optionalId(value: unknown): value is number | null {
  return value === null || id(value);
}
/**
 * A runner or runner group id. GitHub sends `0` for a job no runner has been
 * assigned to yet: that is Unknown (`null`), not an id. `undefined` means invalid.
 */
function runnerRef(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === 0) return null;
  return id(value) ? value : undefined;
}
function bounded(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= max &&
    [...value].every((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
  );
}
function optionalSha(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && /^[a-f0-9]{40}$/.test(value));
}
const conclusions = new Set([
  "success",
  "failure",
  "cancelled",
  "timed_out",
  "neutral",
  "skipped",
  "action_required",
  "stale",
]);
function optionalConclusion(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && conclusions.has(value));
}
function actor(value: unknown): GitHubProviderActor | null | undefined {
  if (value === null) return null;
  const v = object(value);
  if (
    !v ||
    !id(v.id) ||
    typeof v.login !== "string" ||
    !/^[A-Za-z0-9-]+(?:\[bot\])?$/.test(v.login) ||
    v.login.length > 100
  )
    return undefined;
  return { id: v.id, login: v.login };
}
function jobUrl(repository: string, runId: number, jobId: number): string {
  return `https://github.com/${repository}/actions/runs/${runId}/job/${jobId}`;
}

function validStatus(value: unknown): value is GitHubJobObservation["status"] {
  return value === "queued" || value === "in_progress" || value === "completed";
}

function jobTimes(job: Record<string, unknown>) {
  const createdAt = job.created_at ?? null;
  const startedAt = job.started_at ?? null;
  const completedAt = job.completed_at ?? null;
  if (!optionalUtc(createdAt) || !optionalUtc(startedAt) || !optionalUtc(completedAt)) return null;
  return { createdAt, startedAt, completedAt };
}

type JobTimes = Pick<GitHubJobObservation, "createdAt" | "startedAt" | "completedAt">;

function consistentState(
  status: GitHubJobObservation["status"],
  conclusion: string | null,
  { createdAt, startedAt, completedAt }: JobTimes,
): boolean {
  const completed = status === "completed";
  if (completed !== (completedAt !== null) || completed !== (conclusion !== null)) return false;
  if (status === "queued" && startedAt !== null) return false;
  let previous = -Infinity;
  for (const timestamp of [createdAt, startedAt, completedAt]) {
    if (timestamp === null) continue;
    const instant = Date.parse(timestamp);
    if (instant < previous) return false;
    previous = instant;
  }
  return true;
}

function validObservation(value: unknown): value is GitHubJobObservation {
  if (
    !isPlainRecord(value) ||
    value.version !== 1 ||
    !id(value.repositoryId) ||
    !validRepo(value.repository) ||
    !id(value.workflowRunId) ||
    !id(value.jobId) ||
    value.evidenceUrl !== jobUrl(value.repository, value.workflowRunId, value.jobId) ||
    !optionalId(value.runAttempt) ||
    !optionalId(value.workflowId) ||
    !bounded(value.jobName, 200) ||
    !optionalSha(value.headSha) ||
    !optionalId(value.runnerId) ||
    !optionalId(value.runnerGroupId)
  )
    return false;
  const { status, conclusion, createdAt, startedAt, completedAt, provenance } = value;
  return (
    value.originalActor !== undefined &&
    value.triggeringActor !== undefined &&
    actor(value.originalActor) !== undefined &&
    actor(value.triggeringActor) !== undefined &&
    validStatus(status) &&
    optionalConclusion(conclusion) &&
    optionalUtc(createdAt) &&
    optionalUtc(startedAt) &&
    optionalUtc(completedAt) &&
    consistentState(status, conclusion, { createdAt, startedAt, completedAt }) &&
    isPlainRecord(provenance) &&
    provenance.sourceSystem === "github" &&
    provenance.sourceObjectId === String(value.jobId) &&
    provenance.sourceUrl === value.evidenceUrl &&
    provenance.collector === "homer-github-workflow-job" &&
    bounded(provenance.collectorVersion, 128) &&
    utc(provenance.collectedAt) &&
    bounded(provenance.deliveryId, 128)
  );
}

function matchesActor(
  observed: GitHubProviderActor | null,
  current: GitHubProviderActor | null,
): boolean {
  return observed === null || (observed.id === current?.id && observed.login === current.login);
}

const refuse = (reason: string): GitHubJobMappingResult => ({ outcome: "refused", reason });

/** Only returns a candidate observation after transport authentication. */
export function mapWorkflowJobWebhook(
  input: unknown,
  context: GitHubJobContext,
): GitHubJobMappingResult {
  if (
    !id(context?.repositoryId) ||
    !validRepo(context?.repository) ||
    !utc(context?.collectedAt) ||
    !bounded(context?.deliveryId, 128)
  )
    return refuse("invalid_context");
  const root = object(input);
  const repository = object(root?.repository);
  if (
    !root ||
    !repository ||
    repository.id !== context.repositoryId ||
    repository.full_name !== context.repository
  )
    return refuse("repository_mismatch");
  if (!validStatus(root.action)) return { outcome: "ignored", reason: "unsupported_action" };
  const job = object(root.workflow_job);
  const conclusion = job?.conclusion ?? null;
  const headSha = job?.head_sha ?? null;
  if (
    !job ||
    !id(job.id) ||
    !id(job.run_id) ||
    !(job.run_attempt === undefined || optionalId(job.run_attempt)) ||
    !bounded(job.name, 200) ||
    job.status !== root.action ||
    !optionalConclusion(conclusion) ||
    !optionalSha(headSha) ||
    runnerRef(job.runner_id) === undefined ||
    runnerRef(job.runner_group_id) === undefined
  )
    return refuse("invalid_job_evidence");
  const times = jobTimes(job);
  if (!times) return refuse("invalid_job_evidence");
  if (root.action === "completed" && times.completedAt === null)
    return refuse("missing_completion_time");
  if (!consistentState(root.action, conclusion, times)) return refuse("inconsistent_job_state");
  const evidenceUrl = jobUrl(context.repository, job.run_id, job.id);
  if (job.html_url !== evidenceUrl) return refuse("job_url_mismatch");
  return {
    outcome: "mapped",
    observation: {
      version: 1,
      repositoryId: context.repositoryId,
      repository: context.repository,
      workflowRunId: job.run_id,
      jobId: job.id,
      runAttempt: id(job.run_attempt) ? job.run_attempt : null,
      workflowId: null,
      jobName: job.name,
      status: root.action,
      conclusion,
      headSha,
      runnerId: runnerRef(job.runner_id) ?? null,
      runnerGroupId: runnerRef(job.runner_group_id) ?? null,
      ...times,
      originalActor: null,
      triggeringActor: null,
      evidenceUrl,
      provenance: {
        sourceSystem: "github",
        sourceObjectId: String(job.id),
        sourceUrl: evidenceUrl,
        collector: "homer-github-workflow-job",
        collectorVersion: BUILD_VERSION,
        collectedAt: context.collectedAt,
        deliveryId: context.deliveryId,
      },
    },
  };
}

/**
 * Bind read-only GET workflow-run and GET job API records to one exact webhook job.
 * Preserve unbound GitHub actor IDs, never infer Homer Attribution from display names.
 * The caller handles authorization, HTTP pagination/rate limits and append receipts.
 */
export function enrichWorkflowJob(
  observation: unknown,
  runInput: unknown,
  jobInput: unknown,
): GitHubJobEnrichmentResult {
  if (!validObservation(observation)) return { outcome: "refused", reason: "invalid_observation" };
  const run = object(runInput);
  const job = object(jobInput);
  const runRepo = object(run?.repository);
  if (
    !run ||
    !job ||
    !runRepo ||
    runRepo.id !== observation.repositoryId ||
    runRepo.full_name !== observation.repository ||
    run.id !== observation.workflowRunId ||
    job.run_id !== observation.workflowRunId ||
    job.id !== observation.jobId ||
    !id(run.run_attempt) ||
    !id(run.workflow_id) ||
    (observation.workflowId !== null && observation.workflowId !== run.workflow_id)
  )
    return { outcome: "refused", reason: "enrichment_identity_mismatch" };
  if (job.html_url !== undefined && job.html_url !== observation.evidenceUrl)
    return { outcome: "refused", reason: "job_url_mismatch" };
  if (observation.runAttempt !== null && observation.runAttempt !== run.run_attempt)
    return { outcome: "refused", reason: "enrichment_attempt_mismatch" };
  if (job.run_attempt != null && job.run_attempt !== run.run_attempt)
    return { outcome: "refused", reason: "enrichment_attempt_mismatch" };
  // A rerun keeps the run id and head SHA, so a matching job id does not prove
  // which attempt a job belongs to. Without the attempt from the webhook or the
  // job record, the run's current attempt and triggering actor are not attached.
  if (observation.runAttempt === null && job.run_attempt == null)
    return { outcome: "refused", reason: "enrichment_attempt_unproven" };
  const original = actor(run.actor ?? null);
  const triggering = actor(run.triggering_actor ?? null);
  if (original === undefined || triggering === undefined)
    return { outcome: "refused", reason: "invalid_enrichment_actor" };
  if (
    !matchesActor(observation.originalActor, original) ||
    !matchesActor(observation.triggeringActor, triggering)
  )
    return { outcome: "refused", reason: "enrichment_actor_mismatch" };
  const headSha = run.head_sha ?? null;
  if (
    !optionalSha(headSha) ||
    (observation.headSha !== null && headSha !== observation.headSha) ||
    (job.head_sha !== undefined && (!optionalSha(job.head_sha) || job.head_sha !== headSha))
  )
    return { outcome: "refused", reason: "enrichment_sha_mismatch" };
  const apiRunner = runnerRef(job.runner_id);
  const apiRunnerGroup = runnerRef(job.runner_group_id);
  if (
    apiRunner === undefined ||
    apiRunnerGroup === undefined ||
    (observation.runnerId !== null && apiRunner !== null && apiRunner !== observation.runnerId) ||
    (observation.runnerGroupId !== null &&
      apiRunnerGroup !== null &&
      apiRunnerGroup !== observation.runnerGroupId)
  )
    return { outcome: "refused", reason: "enrichment_runner_mismatch" };
  const times = jobTimes(job);
  if (!times) return { outcome: "refused", reason: "invalid_enrichment_timestamps" };
  const conclusion = job.conclusion ?? null;
  if (!validStatus(job.status) || !optionalConclusion(conclusion))
    return { outcome: "refused", reason: "invalid_enrichment_status" };
  if (
    !consistentState(job.status, conclusion, times) ||
    (observation.status === "completed" &&
      job.status === "completed" &&
      observation.conclusion !== conclusion)
  )
    return { outcome: "refused", reason: "inconsistent_enrichment_state" };
  // Preserve webhook state/timestamps; API is a separate read that can be newer.
  // Do not silently overwrite already admitted immutable Activity Event evidence.
  return {
    outcome: "enriched",
    observation: {
      version: 1,
      repositoryId: observation.repositoryId,
      repository: observation.repository,
      workflowRunId: observation.workflowRunId,
      jobId: observation.jobId,
      runAttempt: run.run_attempt,
      workflowId: run.workflow_id,
      jobName: observation.jobName,
      status: observation.status,
      conclusion: observation.conclusion,
      headSha,
      runnerId: observation.runnerId,
      runnerGroupId: observation.runnerGroupId,
      createdAt: observation.createdAt,
      startedAt: observation.startedAt,
      completedAt: observation.completedAt,
      originalActor: original,
      triggeringActor: triggering,
      evidenceUrl: observation.evidenceUrl,
      provenance: {
        sourceSystem: observation.provenance.sourceSystem,
        sourceObjectId: observation.provenance.sourceObjectId,
        sourceUrl: observation.provenance.sourceUrl,
        collector: observation.provenance.collector,
        collectorVersion: observation.provenance.collectorVersion,
        collectedAt: observation.provenance.collectedAt,
        deliveryId: observation.provenance.deliveryId,
      },
    },
  };
}
