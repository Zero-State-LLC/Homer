export interface Observation {
  listener: "running" | "stopped" | "unknown";
  job: "busy" | "idle" | "unknown";
  acceptingJobs: boolean | null;
}
export interface Report extends Observation {
  reportId: string;
  operationId: string;
  revision: number;
  observedAt: string;
}
export interface Receipt {
  reportId: string;
  operationId: string;
  receivedAt: string;
  digest: string;
}
/** The stored report bytes and receipt digest specified by the runner controller protocol. */
export async function encodeControllerReport(report: Readonly<Report>) {
  const encoded = JSON.stringify({
    reportId: report.reportId,
    operationId: report.operationId,
    revision: report.revision,
    observedAt: report.observedAt,
    listener: report.listener,
    job: report.job,
    acceptingJobs: report.acceptingJobs,
  });
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(encoded));
  const digest = Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return { encoded, digest };
}
