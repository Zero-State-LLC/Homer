import type { TrustedHead } from "@zs-home/event-ledger";
import type { Milestone, ProjectTimeline } from "@zs-home/projections";
import type { ActivityEvent } from "@zs-home/shared-contracts";
import { adminHeaders } from "./admin-headers.js";
import type { TimelineFilters } from "./timeline.js";

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

function link(url: string, label: string): string {
  try {
    if (["http:", "https:"].includes(new URL(url).protocol))
      return `<a href="${escape(url)}" rel="noreferrer">${escape(label)}</a>`;
  } catch {
    /* Invalid source URLs remain text. */
  }
  return escape(label);
}

function displayInstant(instant: string, format: Intl.DateTimeFormat): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return `UTC: ${escape(instant)}`;
  return `<time datetime="${escape(instant)}">${escape(format.format(date))}</time> · UTC: ${escape(instant)}`;
}

function milestoneView(milestone: Milestone, format: Intl.DateTimeFormat): string {
  return `<article>
    <h3>${escape(milestone.subject)}</h3>
    <p>Milestone ID: ${escape(milestone.id)}</p>
    <p>Planned Date: ${escape(milestone.plannedDate ?? "Unknown Date")}</p>
    <p>Actual Date: ${milestone.actualDate ? displayInstant(milestone.actualDate, format) : "Unknown Date"}</p>
    <p>Owner: ${escape(milestone.ownerActorId ?? "Unattributed")}</p>
    <p>Dependencies: ${escape(milestone.dependencies.join(", ") || "None")}</p>
    <p>Evidence: ${milestone.evidence.map((url) => link(url, url)).join(" · ") || "No verified completion evidence"}</p>
  </article>`;
}

function blockerView(blocker: ProjectTimeline["blockers"][number]): string {
  const colon = blocker.id.indexOf(":");
  const sourceSystem = colon > 0 ? blocker.id.slice(0, colon) : "unknown";
  return `<article>
    <h3>${escape(blocker.subject)}</h3>
    <p>Blocker ID: ${escape(blocker.id)}</p>
    <p>Source System: ${escape(sourceSystem)}</p>
    <p>Milestone: ${escape(blocker.milestoneId ?? "Unlinked")}</p>
    <p>${link(blocker.sourceUrl, "Source link")}</p>
  </article>`;
}

function releaseGateView(event: ActivityEvent, format: Intl.DateTimeFormat): string {
  const { actor, provenance } = event;
  const attribution = actor.actorId
    ? `${escape(actor.actorId)} · ${escape(actor.actorKind ?? "unknown")}`
    : "Unattributed";
  return `<article>
    <h3>${escape(event.subject)}</h3>
    <p>Kind: ${escape(event.kind)}</p>
    <p>Source System: ${escape(provenance.sourceSystem)}</p>
    <p>Actor: ${attribution} · Source account: ${escape(actor.sourceAccount)}</p>
    <p>${displayInstant(event.occurredAt, format)}</p>
    <p>Event Key: ${escape(event.eventKey)}</p>
    <details>
      <summary>Evidence and Provenance</summary>
      <p>${link(provenance.sourceUrl, "Source link")} · Source object: ${escape(provenance.sourceObjectId)}</p>
      <p>Collector: ${escape(provenance.collector)} ${escape(provenance.collectorVersion)} · Collected at: ${escape(provenance.collectedAt)}</p>
      ${event.evidence?.map((e) => `<p>${link(e.url, e.label)}</p>`).join("") || "<p>No additional evidence supplied.</p>"}
    </details>
  </article>`;
}

function timelineView(
  timeline: ProjectTimeline,
  head: TrustedHead | null,
  timeZone: string,
): string {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "long",
  });
  return `<p>Verified Event Ledger prefix: ${head?.sequence ?? 0}${head ? ` · ${escape(head.entryDigest)}` : ""}</p>
  ${
    timeline.warnings.length
      ? `<section><h2>Warnings</h2><ul>${timeline.warnings.map((warning) => `<li>${escape(warning)}</li>`).join("")}</ul></section>`
      : ""
  }
  <section><h2>Milestones</h2>
    ${timeline.milestones.map((milestone) => milestoneView(milestone, format)).join("") || "<p>No Milestones in the verified Event Ledger prefix.</p>"}
  </section>
  <section><h2>Active Blockers</h2>
    ${timeline.blockers.map(blockerView).join("") || "<p>No active Blockers in the verified Event Ledger prefix.</p>"}
  </section>
  <section><h2>Release Gates</h2>
    <p>Release Gate evidence preserves its Source System and does not automatically authorize a release.</p>
    ${timeline.releaseGates.map((gate) => releaseGateView(gate, format)).join("") || "<p>No Release Gate evidence in the verified Event Ledger prefix.</p>"}
  </section>`;
}

export function timelinePage(
  filters: TimelineFilters,
  data?: { timeline: ProjectTimeline; head: TrustedHead | null },
  error?: string,
  status = 200,
): Response {
  const headers = adminHeaders();
  headers.set(
    "Content-Security-Policy",
    headers.get("Content-Security-Policy")!.replace("form-action 'none'", "form-action 'self'"),
  );
  const content = error
    ? `<section role="alert"><h2>Project Timeline unavailable</h2><p>${escape(error)}</p></section>`
    : data
      ? timelineView(data.timeline, data.head, filters.timeZone)
      : '<p role="status">Enter a Project ID to view its Project Timeline.</p>';

  return new Response(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Project Timeline | Homer</title>
  <link rel="stylesheet" href="/v1/workspace/timeline.css">
</head>
<body><main>
  <header>
    <p>Homer · Workspace</p>
    <nav aria-label="Workspace">
      <a href="/v1/workspace/calendar">Activity Calendar</a>
      <a href="/v1/workspace/timeline" aria-current="page">Project Timeline</a>
      <a href="/v1/workspace/fleet">Machine fleet</a>
      <a href="/v1/workspace/my-setup">My setup</a>
    </nav>
    <h1>Project Timeline</h1>
  </header>
  <form method="get" action="/v1/workspace/timeline">
    <fieldset>
      <legend>Timeline filters</legend>
      <div class="filters">
        <label>Project ID<input name="projectId" type="text" placeholder="project:homer" value="${escape(filters.projectId ?? "")}" required></label>
        <label>Display Time Zone<input name="timeZone" type="text" value="${escape(filters.timeZone)}"></label>
      </div>
      <button type="submit">Apply filters</button> <a href="/v1/workspace/timeline">Clear filters</a>
    </fieldset>
  </form>
  <p>Planned Dates are civil dates (YYYY-MM-DD) from Linear and are never shifted across time zones. Actual Dates require verified completion evidence; status alone leaves Actual Date unknown. Unattributed owners and actors are never inferred.</p>
  <p>Source Freshness: Unknown. Collection checkpoints are not available in this view.</p>
  ${content}
</main></body>
</html>`,
    { status, headers },
  );
}

export function timelineStyle(): Response {
  return new Response(
    `:root { color-scheme: dark; font: 17px/1.6 system-ui, sans-serif; }
body { margin: 0; background: #101a25; color: #eef3fa; }
main { max-width: 1100px; margin: auto; padding: clamp(1rem, 4vw, 3rem); overflow-wrap: anywhere; }
a { color: #9dd9ff; }
fieldset, article { min-width: 0; border: 1px solid #536b82; border-radius: 12px; padding: 1rem; margin: 1rem 0; }
article { background: #162638; }
h1 { font-size: clamp(2rem, 6vw, 3.5rem); line-height: 1.1; }
h2 { color: #b4dfed; }
.filters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
label { display: flex; flex-direction: column; }
input, button { font: inherit; min-height: 44px; padding: .45rem; box-sizing: border-box; max-width: 100%; border: 1px solid #93a8bb; border-radius: 5px; }
button { margin-top: 1rem; background: #b4dfed; color: #102332; cursor: pointer; }
a:focus-visible, input:focus-visible, button:focus-visible, summary:focus-visible { outline: 3px solid #ffd477; outline-offset: 3px; }
summary { cursor: pointer; min-height: 44px; }
nav { display: flex; flex-wrap: wrap; gap: .6rem; }
@media (max-width: 650px) { .filters { grid-template-columns: 1fr; } }`,
    { headers: adminHeaders("text/css") },
  );
}
