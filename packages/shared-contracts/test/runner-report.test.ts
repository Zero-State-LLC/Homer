import { expect, it } from "vitest";
import { encodeControllerReport } from "@zs-home/shared-contracts/runner-report";

it("reproduces the original receipt and stored bytes regardless of input key order", async () => {
  expect(
    await encodeControllerReport({
      acceptingJobs: null,
      job: "unknown",
      listener: "running",
      observedAt: "2026-11-22T08:00:00.000Z",
      revision: 1,
      operationId: "pilot:1",
      reportId: "00000000-0000-4000-8000-000000000001",
    }),
  ).toEqual({
    encoded:
      '{"reportId":"00000000-0000-4000-8000-000000000001","operationId":"pilot:1","revision":1,"observedAt":"2026-11-22T08:00:00.000Z","listener":"running","job":"unknown","acceptingJobs":null}',
    digest: "b2382ec01419ca132e08888869f887abc7fde9fbebe5c8d3e4daa4ceb4bb28d2",
  });
});
