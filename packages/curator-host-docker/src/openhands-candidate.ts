import type { ProviderId } from "@zs-home/curator-runner";

export const OPENHANDS_COMMAND = ["openhands", "acp"] as const;

/** Candidate harness mapping injected only during local dry-run qualification. */
export const OPENHANDS_CANDIDATE_HARNESS_PROVIDERS: Readonly<
  Record<string, readonly ProviderId[]>
> = {
  openhands: ["anthropic", "openai", "cloudflare"],
};
