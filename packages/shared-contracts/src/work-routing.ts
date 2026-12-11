/** Wire identifiers from the Router v1 spec. Preserve case and compare exact bytes. */
export const ROUTING_TECHNICAL_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const ROUTING_VERSION = /^[A-Za-z0-9][A-Za-z0-9._:+/@-]{0,127}$/;
export const ROUTING_MODEL_ID = /^[A-Za-z0-9@][A-Za-z0-9._:+/@-]{0,127}$/;
export const ROUTING_CREDENTIAL_NAME = /^[A-Z][A-Z0-9_]{0,127}$/;

export const ROUTING_CATALOG_VERSION = 1;
export const ROUTING_HARNESS_PROVIDERS = Object.freeze({
  "claude-code": Object.freeze(["anthropic"]),
  codex: Object.freeze(["openai", "local", "cloudflare"]),
  hermes: Object.freeze(["local", "cloudflare", "openai", "anthropic"]),
  "grok-build": Object.freeze(["xai"]),
});
export const ROUTING_PROVIDERS = Object.freeze({
  anthropic: Object.freeze({ kind: "remote", credential: "ANTHROPIC_API_KEY" }),
  openai: Object.freeze({ kind: "remote", credential: "OPENAI_API_KEY" }),
  local: Object.freeze({ kind: "local", credential: null }),
  cloudflare: Object.freeze({ kind: "remote", credential: "CLOUDFLARE_AI_TOKEN" }),
  xai: Object.freeze({ kind: "remote", credential: "XAI_API_KEY" }),
} as const);

export interface RoutingRequest {
  readonly contract?: "home.work-request/v1";
  readonly requestId?: string;
  readonly repository?: string;
  readonly riskTier?: "low" | "medium" | "high";
}
export interface DescriptionEvidence {
  readonly observedAtMs: number;
  readonly credentialInventoryComplete: boolean;
  readonly harnessInventoryComplete: boolean;
  readonly localModelInventoryComplete: boolean;
}
export interface RoutingDescription {
  readonly hostId: string;
  readonly observedAtMs: number;
  readonly containerRuntime: boolean | null;
  readonly restrictsEgress: boolean | null;
  readonly harnesses: readonly {
    harnessId: string;
    installed: boolean | null;
    version: string | null;
  }[];
  readonly credentials: readonly { name: string; available: boolean | null }[];
  readonly localModels: { readonly complete: boolean; readonly modelIds: readonly string[] };
}
