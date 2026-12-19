import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeBindings } from "./catalog-bindings.mjs";

test("every Wrangler binding import gets the NodeNext extension", () => {
  const source = `interface CatalogBindings {
  MAPPING_CATALOG: DurableObjectNamespace<import("./index").MappingCatalogObject>;
  BUZZ_CHANNELS: DurableObjectNamespace<import("./index").BuzzChannelCatalogObject>;
}`;
  assert.equal(
    normalizeBindings(source),
    `interface CatalogBindings {
  MAPPING_CATALOG: DurableObjectNamespace<import("./index.js").MappingCatalogObject>;
  BUZZ_CHANNELS: DurableObjectNamespace<import("./index.js").BuzzChannelCatalogObject>;
}
export { CatalogBindings };
`,
  );
});

test("an unexpected Wrangler import format stops generation", () => {
  assert.throws(
    () => normalizeBindings('type Catalog = import("./other").MappingCatalogObject;'),
    /Unexpected Wrangler bindings format/,
  );
});

test("normalizing again preserves a single CatalogBindings export", () => {
  const source =
    'type Catalog = import("./index").MappingCatalogObject;\nexport { CatalogBindings };\n';
  const expected =
    'type Catalog = import("./index.js").MappingCatalogObject;\nexport { CatalogBindings };\n';
  assert.equal(normalizeBindings(source), expected);
  assert.equal(normalizeBindings(expected), expected);
});
