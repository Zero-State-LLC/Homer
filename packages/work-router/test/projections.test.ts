import { describe, expect, it } from "vitest";
import { projectHostDescription, projectWorkRequest } from "../src/index.js";

const request = {
  contract: "home.work-request/v1",
  requestId: "WR-2026-12-10-test",
  repository: "Zero-State-LLC/Homer",
  riskTier: "medium",
};
const evidence = {
  observedAtMs: 0,
  credentialInventoryComplete: false,
  harnessInventoryComplete: false,
  localModelInventoryComplete: false,
};
const host = {
  hostId: "Galadriel",
  container: { runtime: "docker", egressAllowlist: true },
  credentials: ["OPENAI_API_KEY", "UNREVIEWED"],
  harnesses: { codex: "1.2.3", custom: "9" },
  localEndpoints: [
    { url: "http://localhost:4000", models: ["z", "@cf/test", "z"] },
    { url: "https://example.com", models: ["remote"] },
    { url: "http://user@localhost", models: ["private"] },
  ],
};
describe("routing input projection", () => {
  it("copies only validated work request members without reading unrelated attributes", () => {
    expect(
      projectWorkRequest({
        ...request,
        get requestedBy() {
          throw Error("ignored");
        },
        pain: "private",
      }),
    ).toEqual(request);
    expect(
      projectWorkRequest({
        ...request,
        repository: "outside/Homer",
        riskTier: "urgent",
        requestId: "wrong",
      }),
    ).toEqual({ contract: request.contract });
    expect(projectWorkRequest(Object.create(request))).toEqual({});
    expect(
      projectWorkRequest({
        ...request,
        get riskTier() {
          throw Error("accessor");
        },
      }),
    ).toEqual({
      contract: request.contract,
      requestId: request.requestId,
      repository: request.repository,
    });
  });
  it("projects only catalog entries and unique loopback model IDs", () => {
    const result = projectHostDescription(
      {
        ...host,
        get owner() {
          throw Error("unused");
        },
      },
      evidence,
    );
    expect(result?.containerRuntime).toBe(true);
    expect(result?.restrictsEgress).toBe(true);
    expect(result?.localModels).toEqual({ complete: false, modelIds: ["@cf/test", "z"] });
    expect(result?.harnesses.find((h) => h.harnessId === "codex")).toEqual({
      harnessId: "codex",
      installed: true,
      version: "1.2.3",
    });
    expect(result?.credentials.find((c) => c.name === "OPENAI_API_KEY")?.available).toBe(true);
    expect(result?.harnesses).toHaveLength(4);
    expect(result?.credentials).toHaveLength(4);
    expect(JSON.stringify(result)).not.toMatch(/private|UNREVIEWED|localhost|example\.com/);
  });
  it("distinguishes verified absence from incomplete inventories and egress probes", () => {
    for (const complete of [true, false]) {
      const result = projectHostDescription(
        { ...host, harnesses: {}, credentials: [], container: { egressAllowlist: false } },
        {
          ...evidence,
          harnessInventoryComplete: complete,
          credentialInventoryComplete: complete,
          localModelInventoryComplete: complete,
        },
      );
      expect(result?.credentials.every((c) => c.available === (complete ? false : null))).toBe(
        true,
      );
      expect(
        result?.harnesses.every(
          (h) => h.installed === (complete ? false : null) && h.version === null,
        ),
      ).toBe(true);
      expect(result?.localModels.complete).toBe(complete);
      expect(result?.restrictsEgress).toBeNull();
    }
    expect(projectHostDescription({ ...host, container: null }, evidence)).toMatchObject({
      containerRuntime: null,
      restrictsEgress: null,
    });
  });
  it("copies the caller's completeness evidence while filtering model observations", () => {
    const endpoints = [
      { url: "http://[::1]", models: ["a", "bad label", "a"] },
      {
        url: "http://localhost",
        get models() {
          throw Error("accessor");
        },
      },
      { url: "malformed", models: ["b"] },
    ];
    for (const complete of [false, true]) {
      const result = projectHostDescription(
        { ...host, localEndpoints: endpoints },
        {
          ...evidence,
          localModelInventoryComplete: complete,
        },
      );
      expect(result?.localModels).toEqual({ complete, modelIds: ["a"] });
    }
  });
  it("rejects invalid host identity, malformed closed evidence and unsafe observations", () => {
    for (const raw of [
      null,
      [],
      { ...host, hostId: ".invalid" },
      {
        ...host,
        get hostId() {
          throw Error("unused");
        },
      },
    ])
      expect(projectHostDescription(raw, evidence)).toBeNull();
    expect(projectHostDescription(host, { ...evidence, observedAtMs: -1 })).toBeNull();
    expect(projectHostDescription(host, { ...evidence, extra: true })).toBeNull();
    expect(
      projectHostDescription(host, {
        ...evidence,
        get observedAtMs() {
          throw Error("unused");
        },
      }),
    ).toBeNull();
  });
});
