/**
 * Admin routes for the Curator Profile catalog. Contract: specs/knowledge-loop/spec.md, "Curator
 * Profile". Every route needs the admin Access audience. No route records a Qualification: only
 * the Qualification dry run may, through the store.
 */
import type { JWTVerifyGetKey } from "jose";
import {
  MAX_CURATOR_PROFILE_BYTES,
  type CuratorProfileSnapshot,
  type ProfileChange,
  type ProfileRefusal,
} from "@zs-home/curator-runner/profiles";
import type { AccessConfig } from "./access.js";
import {
  adminPrincipal,
  escapeHtml,
  expectedRevision,
  readJsonBody,
  readOnlyPage,
} from "./catalog-http.js";
import { buildProfileSwitchedEvent, type SwitchEventPort } from "./curator-profile-events.js";
import type { CuratorProfileCatalogObject } from "./curator-profile-store.js";
import { json } from "./http.js";

export const CURATOR_PROFILES_PATH = "/v1/admin/curator/profiles";
export const CURATOR_PROFILES_ACTIVE_PATH = "/v1/admin/curator/profiles/active";
export const CURATOR_PROFILES_VIEW_PATH = "/v1/admin/curator/profiles/view";
export const curatorProfilePaths: ReadonlySet<string> = new Set([
  CURATOR_PROFILES_PATH,
  CURATOR_PROFILES_ACTIVE_PATH,
  CURATOR_PROFILES_VIEW_PATH,
]);

export interface CuratorProfilesEnv extends AccessConfig {
  CURATOR_PROFILES: DurableObjectNamespace<CuratorProfileCatalogObject>;
}

const REFUSAL_STATUS: Readonly<Record<ProfileRefusal, number>> = {
  revision_conflict: 409,
  invalid_profiles: 400,
  too_many_profiles: 400,
  duplicate_profile: 400,
  harness_unknown: 400,
  provider_unsupported: 400,
  catalog_too_large: 413,
  active_profile_removed: 409,
  active_profile_changed: 409,
  unknown_profile: 400,
  already_active: 409,
  profile_not_qualified: 409,
  invalid_qualification: 400,
  stale_qualification: 409,
};

/** The active option, or null, at the snapshot's catalog revision. */
function activeBody(snapshot: CuratorProfileSnapshot) {
  return {
    revision: snapshot.revision,
    profile: snapshot.profiles.find((profile) => profile.id === snapshot.active) ?? null,
  };
}

/** A read-only listing of one revision. Changes go through the reviewed PUT, never this page. */
export function profileListing(snapshot: CuratorProfileSnapshot): string {
  const rows = snapshot.profiles
    .map((option) => {
      const cells = [
        `<code>${escapeHtml(option.id)}</code>`,
        `${escapeHtml(option.harness)} ${escapeHtml(option.harnessVersion)}`,
        escapeHtml(option.provider),
        `<code>${escapeHtml(option.model)}</code>`,
        `<code>${escapeHtml(option.host)}</code>`,
        `<code>${escapeHtml(option.schedule.cron)}</code> ${escapeHtml(option.schedule.timeZone)}`,
        escapeHtml(option.permissionPolicy),
        String(option.revision),
        option.qualification
          ? `Qualified on ${escapeHtml(option.qualification.passedOn)}`
          : "Not qualified",
        option.id === snapshot.active ? "Active" : "",
      ];
      return `<tr>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;
    })
    .join("");
  const headings = [
    "Profile",
    "Harness",
    "Model Provider",
    "Model",
    "Host",
    "Schedule",
    "Permission policy",
    "Revision",
    "Qualification",
    "Active",
  ];
  const body =
    snapshot.profiles.length === 0
      ? "<p>No Curator Profiles are listed, so no Curator Run is configured.</p>"
      : `<table><caption>Curator Profiles</caption><thead><tr>` +
        headings.map((heading) => `<th scope="col">${heading}</th>`).join("") +
        `</tr></thead><tbody>${rows}</tbody></table>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Curator Profiles | Homer</title>
<link rel="stylesheet" href="/v1/admin/catalog/editor.css"></head>
<body><main><header><p>Homer administration</p><h1>Curator Profiles</h1>
<p>Catalog revision ${snapshot.revision}. Read-only: changes are reviewed and saved through the
catalog API. A switch takes effect at the next Curator Run.</p></header>
${body}
</main></body></html>`;
}

/** `?revision=N`, or null for the latest; undefined when the query is not a revision. */
function viewRevision(url: URL): number | null | undefined {
  const keys = [...url.searchParams.keys()];
  if (keys.length === 0) return null;
  const value = url.searchParams.get("revision");
  if (keys.length !== 1 || value === null || !/^(0|[1-9][0-9]*)$/.test(value)) return undefined;
  const revision = Number(value);
  return Number.isSafeInteger(revision) ? revision : undefined;
}

/** The id in a switch body, `{ "profileId": "<id>" }` and nothing else. */
function switchTarget(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return undefined;
  const value = body as Record<string, unknown>;
  return Object.keys(value).length === 1 && typeof value.profileId === "string"
    ? value.profileId
    : undefined;
}

function changed(result: ProfileChange, body: (snapshot: CuratorProfileSnapshot) => unknown) {
  if (!result.ok) return json({ error: result.reason }, REFUSAL_STATUS[result.reason]);
  return json(body(result.snapshot), 200, result.snapshot.revision);
}

/** `events` is the Event Ledger seam for switches; `homer-catalog` does not pass one yet. */
export async function handleCuratorProfiles(
  request: Request,
  env: CuratorProfilesEnv,
  key?: JWTVerifyGetKey,
  events?: SwitchEventPort,
): Promise<Response> {
  const url = new URL(request.url);
  const view = url.pathname === CURATOR_PROFILES_VIEW_PATH;
  if (request.method !== "GET" && (view || request.method !== "PUT")) {
    return json({ error: "method_not_allowed" }, 405);
  }
  const principal = await adminPrincipal(request, env, key);
  if (principal instanceof Response) return principal;
  const store = env.CURATOR_PROFILES.get(env.CURATOR_PROFILES.idFromName(env.CATALOG_NAME));
  const active = url.pathname === CURATOR_PROFILES_ACTIVE_PATH;

  if (request.method === "GET") {
    const revision = view ? viewRevision(url) : null;
    if (revision === undefined) return json({ error: "invalid_revision" }, 400);
    let snapshot: CuratorProfileSnapshot | null;
    try {
      snapshot = revision === null ? await store.read() : await store.readRevision(revision);
    } catch {
      return json({ error: "catalog_unavailable" }, 503);
    }
    if (snapshot === null) return json({ error: "revision_not_found" }, 404);
    if (view) return readOnlyPage(profileListing(snapshot));
    return json(active ? activeBody(snapshot) : snapshot, 200, snapshot.revision);
  }

  const expected = expectedRevision(request);
  if (expected instanceof Response) return expected;
  const body = await readJsonBody(request, MAX_CURATOR_PROFILE_BYTES);
  if (body instanceof Response) return body;
  if (!active) {
    try {
      return changed(await store.replace(expected, body, principal), (snapshot) => snapshot);
    } catch {
      return json({ error: "catalog_unavailable" }, 503);
    }
  }

  const profileId = switchTarget(body);
  if (profileId === undefined) return json({ error: "invalid_request" }, 400);
  let result: ProfileChange;
  try {
    result = await store.switchActive(expected, profileId, principal);
  } catch {
    return json({ error: "catalog_unavailable" }, 503);
  }
  if (result.ok && events) {
    try {
      const recorded = await store.recordedSwitch(result.snapshot.revision);
      if (recorded === null) throw new Error("switch_not_recorded");
      const viewUrl = new URL(CURATOR_PROFILES_VIEW_PATH, url.origin).href;
      await events.append(buildProfileSwitchedEvent(recorded, { viewUrl }));
    } catch {
      // The switch is committed and its history row can rebuild the same event later.
      return json({ error: "event_append_failed", revision: result.snapshot.revision }, 503);
    }
  }
  return changed(result, activeBody);
}
