/**
 * The `curator.profile_switched` Activity Event for one recorded switch. Contract:
 * specs/knowledge-loop/spec.md, "Activity Event additions". Built but not yet appended:
 * `homer-catalog` passes no `SwitchEventPort`, so wiring the Event Ledger is a separate decision.
 */
import {
  BUILD_VERSION,
  validateActivityEvent,
  type ActivityEvent,
} from "@zs-home/shared-contracts/workers";
import type { RecordedSwitch } from "./curator-profile-store.js";

/** Where a built switch event goes. Resolves only once the event is recorded. */
export interface SwitchEventPort {
  append(event: ActivityEvent): Promise<void>;
}

/** The operator's Identity Binding. Without one the event is Unattributed. */
export interface SwitchActorBinding {
  readonly actorId: string;
  readonly actorKind: "human" | "agent";
}

export interface SwitchEventOptions {
  /**
   * The absolute `https://` URL of the read-only view page, with no query or fragment. The event
   * links each revision as `?revision=N` on it.
   */
  readonly viewUrl: string;
  readonly binding?: SwitchActorBinding;
}

/** The same switch always gives the same event, so a retried append is a duplicate. */
export function buildProfileSwitchedEvent(
  recorded: RecordedSwitch,
  options: SwitchEventOptions,
): ActivityEvent {
  const page = URL.parse(options.viewUrl);
  // The raw check also refuses an empty `?` or `#`, which parsing keeps but reports as empty.
  if (
    page?.protocol !== "https:" ||
    /[?#]/.test(options.viewUrl) ||
    page.href !== options.viewUrl
  ) {
    throw new Error("invalid_view_url");
  }
  const view = (revision: number) => `${page.href}?revision=${revision}`;
  const event: ActivityEvent = {
    contract: "home.activity-event/v3",
    eventKey: `homer:curator.profile_switched:${recorded.revision}`,
    kind: "curator.profile_switched",
    occurredAt: recorded.recordedAt,
    actor: {
      sourceAccount: `access:${recorded.principalDigest}`,
      ...(options.binding ?? {}),
    },
    subject: `Curator Profile switched to revision ${recorded.revision}`,
    provenance: {
      sourceSystem: "homer",
      sourceObjectId: `curator-profile/${recorded.revision}`,
      sourceUrl: view(recorded.revision),
      collector: "curator-profile-store",
      collectorVersion: BUILD_VERSION,
      collectedAt: recorded.recordedAt,
    },
    evidence: [
      { label: "before", url: view(recorded.revision - 1) },
      { label: "after", url: view(recorded.revision) },
    ],
  };
  const result = validateActivityEvent(event);
  if (!result.ok) throw new Error(`invalid_switch_event: ${result.errors.join("; ")}`);
  return result.value;
}
