import { expect, it } from "vitest";
import {
  GitHubMappingCatalog,
  parseMappingSnapshot,
  type MappingSnapshot,
  type MappingStore,
} from "../src/catalog.js";

function setup(revision = 0) {
  let current: MappingSnapshot = { version: 1, revision, repositories: [] };
  const store: MappingStore = {
    read() {
      return Promise.resolve(structuredClone(current));
    },
    compareAndSwap(expected, next) {
      if (current.revision !== expected) return Promise.resolve(false);
      current = structuredClone(next);
      return Promise.resolve(true);
    },
  };
  return new GitHubMappingCatalog(store);
}
const entry = { repositoryId: 123, repository: "Zero-State-LLC/example", enabled: true };
const payload = {
  id: 456,
  number: 7,
  state: "closed",
  merged: true,
  merged_at: "2026-11-19T12:34:56Z",
  merge_commit_sha: "a".repeat(40),
  merged_by: { id: 789, login: "account" },
  html_url: "https://github.com/Zero-State-LLC/example/pull/7",
  base: { repo: { id: 123, full_name: entry.repository } },
};

it("updates listings and collection mappings on the next call without rebuilding", async () => {
  const catalog = setup();
  expect((await catalog.map(payload, 123, "2026-11-20T00:00:00Z")).result.outcome).toBe("refused");
  await catalog.replace(0, [entry]);
  const first = await catalog.map(payload, 123, "2026-11-20T00:00:00Z");
  expect(first.result.outcome).toBe("mapped");
  await catalog.replace(1, [{ ...entry, projectId: "project:new" }]);
  const next = await catalog.map(payload, 123, "2026-11-20T00:00:00Z");
  expect(next.revision).toBe(2);
  if (next.result.outcome !== "mapped") throw new Error("refused");
  expect(next.result.event.projectId).toBe("project:new");
  const listing = await catalog.list();
  listing.repositories[0]!.enabled = false;
  expect((await catalog.list()).repositories[0]!.enabled).toBe(true);
  await catalog.replace(2, [{ ...entry, enabled: false }]);
  expect((await catalog.map(payload, 123, "2026-11-20T00:00:00Z")).result.outcome).toBe("refused");
  await catalog.replace(3, []);
  expect((await catalog.list()).repositories).toEqual([]);
});
it("rejects concurrent stale updates and retains the winner", async () => {
  const catalog = setup();
  const results = await Promise.allSettled([catalog.replace(0, [entry]), catalog.replace(0, [])]);
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect((await catalog.list()).revision).toBe(1);
});
it("rejects duplicate, malformed and unsafe snapshots without a partial write", async () => {
  const catalog = setup();
  await expect(
    catalog.replace(0, [
      entry,
      { ...entry, repositoryId: 999, repository: "Zero-State-LLC/EXAMPLE" },
    ]),
  ).rejects.toThrow("duplicate");
  await expect(catalog.replace(0, [{ ...entry, repositoryId: -1 }])).rejects.toThrow("invalid");
  expect((await catalog.list()).revision).toBe(0);
  expect(() => parseMappingSnapshot({ version: 2, revision: 0, repositories: [] })).toThrow(
    "invalid",
  );
});
it("fails closed when the runtime configuration source fails", async () => {
  const catalog = new GitHubMappingCatalog({
    read() {
      return Promise.reject(new Error("unavailable"));
    },
    compareAndSwap() {
      return Promise.resolve(false);
    },
  });
  await expect(catalog.list()).rejects.toThrow("unavailable");
  await expect(catalog.map(payload, 123, "2026-11-20T00:00:00Z")).rejects.toThrow("unavailable");
});

it("rejects sparse Repository lists before storing any revision", async () => {
  const catalog = setup();
  const sparse: (typeof entry)[] = [];
  sparse[1] = entry;
  const inherited = new Array<typeof entry>(1);
  Object.setPrototypeOf(inherited, [entry]);
  for (const repositories of [new Array<typeof entry>(1), sparse, inherited]) {
    await expect(catalog.replace(0, repositories)).rejects.toThrow("invalid_repository_mapping");
  }
  expect(await catalog.list()).toEqual({ version: 1, revision: 0, repositories: [] });
});
it("rejects a Repository accessor before it can change the validated mapping", async () => {
  const catalog = setup();
  let reads = 0;
  const mapping = {
    ...entry,
    get repository() {
      return ++reads === 1 ? entry.repository : "Other/repo";
    },
  };
  await expect(catalog.replace(0, [mapping])).rejects.toThrow("invalid_repository_mapping");
  expect(reads).toBe(0);
});
it("rejects snapshots with inherited fields or an array as the envelope", () => {
  const snapshot = { version: 1, revision: 0, repositories: [entry] };
  for (const value of [Object.create(snapshot), Object.assign([], snapshot)])
    expect(() => parseMappingSnapshot(value)).toThrow("invalid_mapping_snapshot");
});
it("checks the expected revision before attempting arithmetic", async () => {
  const catalog = setup();
  for (const revision of [NaN, Infinity, 0.5, Symbol("revision")])
    await expect(catalog.replace(revision as number, [])).rejects.toThrow(
      "invalid_expected_revision",
    );
});
it.each([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1])(
  "rejects expected revision %i without a safe successor",
  async (revision) => {
    const catalog = setup();
    await expect(catalog.replace(revision, [])).rejects.toThrow("invalid_expected_revision");
    expect((await catalog.list()).revision).toBe(0);
  },
);
it("allows the last safe revision as a replacement", async () => {
  const revision = Number.MAX_SAFE_INTEGER - 1;
  const catalog = setup(revision);
  expect((await catalog.replace(revision, [])).revision).toBe(Number.MAX_SAFE_INTEGER);
});
it("rejects dot segments and caps Repository names at 100 characters", async () => {
  const catalog = setup();
  for (const name of [".", "..", "a".repeat(101)]) {
    await expect(
      catalog.replace(0, [{ ...entry, repository: `Zero-State-LLC/${name}` }]),
    ).rejects.toThrow("invalid_repository_mapping");
  }
  const repository = `Zero-State-LLC/.${"a".repeat(99)}`;
  expect((await catalog.replace(0, [{ ...entry, repository }])).repositories).toEqual([
    { ...entry, repository },
  ]);
});
