import { expect, it } from "vitest";
import { parseRunnerConfig, isRunner } from "../src/runner-protocol.js";

it("reads legacy runners and monitored machines without a Workers runtime", () => {
  const host = { id: "pilot", alias: "Pilot", kind: "pc", os: "linux", architecture: "x64" };
  const runner = {
    ...host,
    runnerId: null,
    repository: "org/repo",
    labels: [],
    desiredState: "maintenance",
  };
  for (const version of [1, 2]) {
    const config = { version, revision: 2, machines: [runner] };
    const parsed = parseRunnerConfig(config);
    expect(parsed).toEqual(config);
    expect(parsed.machines.filter(isRunner)).toHaveLength(1);
  }
  expect(() => parseRunnerConfig({ version: 1, revision: 2, machines: [host] })).toThrow(
    "invalid_config",
  );
  const monitored = parseRunnerConfig({ version: 2, revision: 2, machines: [host] });
  expect(monitored.machines.filter(isRunner)).toHaveLength(0);
});
