import { expect, it } from "vitest";
import {
  ROUTING_PROVIDERS,
  ROUTING_HARNESS_PROVIDERS,
  ROUTING_PERMISSION_POLICIES,
} from "@zs-home/shared-contracts/work-routing";
import { PROVIDERS, HARNESS_PROVIDERS, runCurator, type CuratorProfile } from "../src/index.js";

it("keeps the router's v1 catalog in sync with the Curator runner", () => {
  expect(ROUTING_HARNESS_PROVIDERS).toEqual(HARNESS_PROVIDERS);
  expect(ROUTING_PROVIDERS).toEqual(
    Object.fromEntries(
      Object.entries(PROVIDERS).map(([id, provider]) => [
        id,
        {
          kind: provider.local ? "local" : "remote",
          credential: provider.credential,
        },
      ]),
    ),
  );
});

it("admits the catalog permission policies through the runner's request check", async () => {
  const stop = (): never => {
    throw Error("test stops at the host probe");
  };
  const deps = {
    host: {
      describe: stop,
      exportTree: stop,
      runSession: stop,
      listChanges: stop,
      readFile: stop,
      cleanup: stop,
    },
    inputs: { gather: stop },
    validator: { validate: stop },
    publisher: { findByBranch: stop, publish: stop },
  };
  for (const permissionPolicy of [...ROUTING_PERMISSION_POLICIES, "curator-strict"]) {
    // Exercise an out-of-contract runtime input at the same boundary an external caller reaches.
    const profile = {
      revision: 1,
      host: "fixture",
      harness: "codex",
      harnessVersion: "1",
      model: "m",
      provider: "openai",
      permissionPolicy,
    } as CuratorProfile;
    const result = await runCurator(deps, { runId: "fixture", date: "2026-12-10", profile });
    expect(result.code).toBe(
      permissionPolicy === "curator-strict" ? "invalid_request" : "host_failed",
    );
  }
});
