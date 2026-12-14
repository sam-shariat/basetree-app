import test from "node:test";
import assert from "node:assert/strict";
import { createBlock, configuredPaymentRecipient, detectBlockType, moveBlockTo, publicAssetUrl, BLOCK_LABELS } from "../builder.ts";
import { BLOCK_TYPES } from "../model.ts";

test("every supported block type has a consumer label and safe editable defaults", () => {
  const blocks = BLOCK_TYPES.map(type => createBlock(type, "0xrecipient"));
  assert.equal(new Set(blocks.map(block => block.id)).size, blocks.length);
  for (const block of blocks) { assert.ok(BLOCK_LABELS[block.type]); assert.equal(typeof block.content, "string"); }
  assert.equal(blocks.find(block => block.type === "payment button")?.styles?.eth, "0xrecipient");
  assert.throws(() => createBlock("unavailable"));
});
test("new payment defaults use the configured receiving wallet and never infer from a manager", () => {
  const receiving = `0x${"2".repeat(40)}`;
  assert.equal(configuredPaymentRecipient({ wallets: { eth: receiving } }), receiving);
  assert.equal(configuredPaymentRecipient({ wallets: [{ key: "evm", value: receiving }] }), receiving);
  assert.equal(configuredPaymentRecipient({ wallets: { eth: "invalid" } }), "");
  assert.equal(configuredPaymentRecipient({ owner: `0x${"1".repeat(40)}` } as any), "");
});
test("explicit movement preserves identity, content and boundaries", () => {
  const blocks = [createBlock("text paragraph"), createBlock("simple link"), createBlock("pdf document")];
  assert.deepEqual(moveBlockTo(blocks, blocks[0].id, 2).map(block => block.id), [blocks[1].id, blocks[2].id, blocks[0].id]);
  assert.throws(() => moveBlockTo(blocks, blocks[0].id, -1));
  assert.throws(() => moveBlockTo(blocks, "missing", 0));
  assert.equal(blocks[0].type, "text paragraph");
});
test("URL suggestions preserve the user's URL and never match lookalike domains", () => {
  assert.equal(detectBlockType("https://youtube.com/watch?v=AbC"), "youtube video");
  assert.equal(detectBlockType("https://youtube.com.evil.example/watch?v=AbC"), "simple link");
  assert.equal(detectBlockType("https://example.com/Work.PDF?Token=Case"), "pdf document");
  assert.equal(detectBlockType("https://x.com/owner/status/123"), "tweet");
  assert.equal(detectBlockType("javascript:alert(1)"), "simple link");
  assert.equal(publicAssetUrl("ipfs://bafkreitest"), "/api/ipfs/bafkreitest");
  assert.equal(publicAssetUrl("https://example.com/Case"), "https://example.com/Case");
});
