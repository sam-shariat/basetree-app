import test from "node:test";
import assert from "node:assert/strict";
import { BLOCK_TYPES } from "../model.ts";
import { BLOCK_PREVIEW_TYPES, hasBlockPreviewType } from "../previewKinds.ts";
import { BLOCK_LABELS } from "../builder.ts";

test("every block type in BLOCK_TYPES has preview coverage and a clean label", () => {
  assert.ok(BLOCK_TYPES.length > 0);
  assert.equal(BLOCK_PREVIEW_TYPES.length, BLOCK_TYPES.length);

  for (const type of BLOCK_TYPES) {
    assert.ok(
      (BLOCK_PREVIEW_TYPES as readonly string[]).includes(type),
      `Missing "${type}" in BLOCK_PREVIEW_TYPES`
    );
    assert.equal(
      hasBlockPreviewType(type),
      true,
      `hasBlockPreviewType("${type}") should return true`
    );
    assert.equal(
      typeof BLOCK_LABELS[type],
      "string",
      `Missing BLOCK_LABELS entry for "${type}"`
    );
    assert.ok(
      BLOCK_LABELS[type].trim().length > 0,
      `Empty BLOCK_LABELS entry for "${type}"`
    );
  }

  assert.equal(hasBlockPreviewType("nonexistent-block-type"), false);
});
