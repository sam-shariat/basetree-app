import test from "node:test";
import assert from "node:assert/strict";
import { studioMetricPayload } from "../metrics.ts";

test("Studio telemetry strips identity, content and arbitrary nested properties", () => {
  const metric = studioMetricPayload("block_inserted", { blockType: "pdf document", count: 1, wallet: "private-wallet", name: "private-name", url: "https://private.example", title: "private-title", message: "private-message", secret: { token: "private-token" } });
  assert.deepEqual(metric, { name: "studio_block_inserted", properties: { blockType: "pdf document", count: 1 } });
  assert.doesNotMatch(JSON.stringify(metric), /private/);
  assert.equal(studioMetricPayload("private-freeform-event"), null);
});

test("Studio telemetry only accepts bounded numeric measures and registered block types", () => {
  assert.deepEqual(studioMetricPayload("publish_completed", { durationMs: Infinity, count: "secret", blockType: "custom-private-content" })?.properties, {});
  assert.deepEqual(studioMetricPayload("publish_completed", { durationMs: -2, count: 100_001 })?.properties, { durationMs: 0, count: 10_000 });
});
