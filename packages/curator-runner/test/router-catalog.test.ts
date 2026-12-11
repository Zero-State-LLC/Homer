import { expect, it } from "vitest";
import {
  ROUTING_PROVIDERS,
  ROUTING_HARNESS_PROVIDERS,
} from "@zs-home/shared-contracts/work-routing";
import { PROVIDERS, HARNESS_PROVIDERS } from "../src/index.js";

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
