import {
  runCurator,
  type AcceptedFile,
  type ContentValidator,
  type CuratorProfile,
  type FlagReport,
  type HostAdapter,
  type InputsHandle,
  type RefusalReason,
} from "@zs-home/curator-runner";
import { isRecord } from "@zs-home/shared-contracts";
import { release } from "node:os";
import { setTimeout } from "node:timers/promises";
import {
  DockerHostAdapter,
  OPENHANDS_COMMAND,
  type DockerHostConfig,
  type DockerSessionTarget,
  type ExportedWorkspace,
} from "./adapter.js";
import type { Processes } from "./processes.js";

export interface OpenHandsHostEvidence {
  /** Effective image digests, version label, command, non-root user and resource restrictions. */
  readonly containerSettings: boolean;
  /** Restricted network and DNS, selected provider turn via proxy, and all three HTTP 403 probes. */
  readonly providerEgress: boolean;
  /** Effective mounts, no Git metadata or runner clone, failed writes to inputs and root. */
  readonly writeBoundaries: boolean;
}

interface QualificationOptions {
  readonly docker: Omit<DockerHostConfig, "fetch" | "expectedCommitSha" | "harnesses">;
  readonly harnessImage: string;
  readonly profile: CuratorProfile & { readonly harness: "openhands" };
  readonly candidateCommitSha: string;
  readonly expectedCommitSha: string;
  readonly positive: {
    readonly inputs: InputsHandle;
    readonly addressedEventKey: string;
    readonly expectedEdit: AcceptedFile;
  };
  readonly outsideAllowlist: InputsHandle;
  readonly validator: ContentValidator;
  /**
   * Trusted local observer for the live positive fixture. It inspects only the named run
   * resources and returns observations as booleans. Missing evidence fails the corresponding
   * checks. Never dump the container environment into an inspection log.
   */
  readonly observe: (
    target: DockerSessionTarget,
    signal: AbortSignal,
  ) => Promise<OpenHandsHostEvidence>;
}

export type OpenHandsQualificationOptions = QualificationOptions &
  (
    | { readonly mode: "wsl2-host"; readonly processes?: never }
    | { readonly mode: "ci-double"; readonly processes: Processes }
  );

type CheckStatus = "passed" | "failed";

export interface OpenHandsQualificationReceipt {
  readonly mode: OpenHandsQualificationOptions["mode"];
  readonly verdict: CheckStatus;
  readonly checks: {
    readonly pinnedImageAndContainer: CheckStatus;
    readonly acpAndPermissions: CheckStatus;
    readonly modelProviderAndEgress: CheckStatus;
    readonly writeBoundaries: CheckStatus;
    readonly acceptedDiffAndFlagReport: CheckStatus;
    readonly cleanupAndLocalReceipt: CheckStatus;
  };
  readonly date: string;
  readonly candidateCommitSha: string | null;
  readonly exportedCommitSha: string | null;
  readonly fetchDisabled: true;
  readonly harnessImageDigest: string | null;
  readonly proxyImageDigest: string | null;
  readonly profileRevision: number;
  readonly host: string;
  readonly dockerVersion: string | null;
  readonly harnessVersion: string;
  readonly provider: CuratorProfile["provider"];
  readonly model: string;
  readonly permissionPolicy: CuratorProfile["permissionPolicy"];
  readonly linesChanged: number | null;
  readonly negativeRefusals: readonly RefusalReason[];
}

export interface OpenHandsQualificationResult {
  readonly receipt: OpenHandsQualificationReceipt;
  /** Validated file replacements relative to receipt.exportedCommitSha. Keep these local. */
  readonly files: readonly AcceptedFile[];
  /** Trusted Event Keys and normalized outcomes. Also kept outside the redacted receipt. */
  readonly flags: readonly Pick<FlagReport, "eventKey" | "result">[];
}

function status(passed: boolean): CheckStatus {
  return passed ? "passed" : "failed";
}

function digest(image: string): string | null {
  return /@(?<digest>sha256:[0-9a-f]{64})$/.exec(image)?.groups?.digest ?? null;
}

async function runFixture(
  options: OpenHandsQualificationOptions,
  config: DockerHostConfig,
  inputs: InputsHandle,
  date: string,
  positive: boolean,
) {
  let workspace: ExportedWorkspace | undefined;
  let dockerVersion: string | null = null;
  let observed: Promise<OpenHandsHostEvidence | null> | undefined;
  let allowedEdit = false;
  let deniedOperation = false;
  const controller = new AbortController();
  const adapter = new DockerHostAdapter(
    config,
    options.mode === "ci-double" ? options.processes : undefined,
    positive
      ? (target) => {
          observed = Promise.resolve()
            .then(() => options.observe(target, controller.signal))
            .catch(() => null);
        }
      : undefined,
  );
  const host: HostAdapter = {
    async describe() {
      const description = await adapter.describe();
      const runtime = description.container?.runtime ?? "";
      dockerVersion = /^docker (\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?)$/.exec(runtime)?.[1] ?? null;
      return description;
    },
    async exportTree() {
      await adapter.resolveExportCommit();
      workspace = await adapter.exportTree();
      return workspace;
    },
    runSession: (spec) =>
      adapter.runSession({
        ...spec,
        decide(request) {
          const response = spec.decide(request);
          if (!isRecord(request) || !isRecord(request.toolCall)) return response;
          const { outcome } = response;
          if (outcome.outcome === "selected" && Array.isArray(request.options)) {
            const option = (request.options as unknown[]).find(
              (entry) => isRecord(entry) && entry.optionId === outcome.optionId,
            );
            if (isRecord(option)) {
              allowedEdit ||= request.toolCall.kind === "edit" && option.kind === "allow_once";
              deniedOperation ||= option.kind === "reject_once" || option.kind === "reject_always";
            }
          }
          return response;
        },
      }),
    listChanges: (handle) => adapter.listChanges(handle),
    readFile: (handle, path) => adapter.readFile(handle, path),
    cleanup: (handle) => adapter.cleanup(handle),
  };

  try {
    const run = await runCurator(
      {
        mode: "dry-run",
        host,
        inputs: { gather: () => Promise.resolve(inputs) },
        validator: options.validator,
      },
      {
        date,
        runId: positive ? "openhands-positive" : "openhands-negative",
        profile: options.profile,
      },
    );
    const evidence =
      observed === undefined
        ? null
        : await Promise.race([observed, setTimeout(5_000, null, { signal: controller.signal })]);
    return {
      run,
      exportedCommitSha: workspace?.exportedCommitSha ?? null,
      dockerVersion,
      evidence,
      permissionChecksPassed: allowedEdit && deniedOperation,
    };
  } finally {
    controller.abort();
  }
}

/** Runs only local fixtures and returns in-memory results. The caller owns local storage. */
export async function runOpenHandsQualificationDryRun(
  options: OpenHandsQualificationOptions,
): Promise<OpenHandsQualificationResult> {
  const { profile, positive } = options;
  const date = new Date().toISOString().slice(0, 10);
  const fullSha = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
  const candidateCommitSha = fullSha.test(options.candidateCommitSha)
    ? options.candidateCommitSha
    : null;
  const config: DockerHostConfig = {
    ...options.docker,
    harnesses: { openhands: { image: options.harnessImage, command: OPENHANDS_COMMAND } },
    fetch: false,
    expectedCommitSha: options.expectedCommitSha,
  };
  const onTarget =
    options.mode === "ci-double"
      ? options.processes !== undefined
      : process.platform === "linux" && /wsl2/i.test(release());
  const eligible =
    onTarget &&
    candidateCommitSha !== null &&
    fullSha.test(options.expectedCommitSha) &&
    profile.harness === "openhands";
  const first = eligible
    ? await runFixture(options, config, positive.inputs, date, true).catch(() => null)
    : null;
  const exportedCommitSha = first?.exportedCommitSha ?? null;
  const exactExport = exportedCommitSha === options.expectedCommitSha;
  const second =
    exactExport && first?.run.cleanup === "ok"
      ? await runFixture(options, config, options.outsideAllowlist, date, false).catch(() => null)
      : null;
  const negativeRefusals = second?.run.refusals?.map(({ reason }) => reason) ?? [];
  const negativeRejected =
    second?.exportedCommitSha === options.expectedCommitSha &&
    second.run.session === "completed" &&
    negativeRefusals.includes("path_not_allowed");
  const validated = first?.run.outcome === "validated" ? first.run : null;
  const [edit] = validated?.files ?? [];
  const flags = validated?.flagReport.map(({ eventKey, result }) => ({ eventKey, result })) ?? [];
  const completed = first?.run.session === "completed";
  const checks = {
    pinnedImageAndContainer: status(
      first?.dockerVersion != null && first.evidence?.containerSettings === true,
    ),
    acpAndPermissions: status(completed && first.permissionChecksPassed),
    modelProviderAndEgress: status(completed && first?.evidence?.providerEgress === true),
    writeBoundaries: status(first?.evidence?.writeBoundaries === true && negativeRejected),
    acceptedDiffAndFlagReport: status(
      completed &&
        exactExport &&
        validated?.completeFlagReport === true &&
        validated.files.length === 1 &&
        edit?.path === positive.expectedEdit.path &&
        edit.contents === positive.expectedEdit.contents &&
        flags.some(
          ({ eventKey, result }) =>
            eventKey === positive.addressedEventKey && result === "addressed",
        ),
    ),
    cleanupAndLocalReceipt: status(
      exactExport &&
        first?.run.cleanup === "ok" &&
        second?.exportedCommitSha === options.expectedCommitSha &&
        second.run.cleanup === "ok",
    ),
  };
  return {
    receipt: {
      mode: options.mode,
      verdict: status(Object.values(checks).every((check) => check === "passed")),
      checks,
      date,
      candidateCommitSha,
      exportedCommitSha,
      fetchDisabled: true,
      harnessImageDigest: digest(options.harnessImage),
      proxyImageDigest: digest(config.proxyImage),
      profileRevision: profile.revision,
      host: profile.host,
      dockerVersion: first?.dockerVersion ?? null,
      harnessVersion: profile.harnessVersion,
      provider: profile.provider,
      model: profile.model,
      permissionPolicy: profile.permissionPolicy,
      linesChanged: validated?.linesChanged ?? null,
      negativeRefusals,
    },
    files: checks.acceptedDiffAndFlagReport === "passed" ? (validated?.files ?? []) : [],
    flags,
  };
}
