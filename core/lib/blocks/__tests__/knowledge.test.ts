import test from "node:test";
import assert from "node:assert/strict";
import { blockExcerpt, knowledgeBlocks, listPublishedBlocks, readPublishedBlock, visibleBlocks } from "../knowledge.ts";
const blocks = () => [
  { id: "about", type: "text paragraph", title: "About", content: "Published work" },
  { id: "hidden", type: "text paragraph", title: "Hidden", content: "Excluded", hidden: true },
  { id: "excluded", type: "text paragraph", title: "No assistant", content: "Human page only", agentKnowledge: false },
  { type: "simple link", title: "Legacy", url: "https://example.com" },
];
test("public page visibility and assistant knowledge use consistent explicit policies", () => {
  assert.deepEqual(visibleBlocks(blocks()).map(block => block.title), ["About", "No assistant", "Legacy"]);
  assert.deepEqual(knowledgeBlocks(blocks()).map(block => block.title), ["About", "Legacy"]);
  assert.equal(visibleBlocks(blocks())[2].id, visibleBlocks(blocks())[2].id);
  assert.equal(new Set(visibleBlocks([blocks()[3], blocks()[3]]).map(block => block.id)).size, 2);
});
test("published reads provide stable citations and cannot retrieve hidden/excluded blocks", async () => {
  const list = listPublishedBlocks(blocks(), "owner.base.eth");
  assert.equal(list[0].citation, "https://basetree.app/owner.base.eth#block-about");
  assert.equal((await readPublishedBlock(blocks(), "about", "owner.base.eth")).text, "Published work");
  await assert.rejects(() => readPublishedBlock(blocks(), "hidden", "owner.base.eth"));
  await assert.rejects(() => readPublishedBlock(blocks(), "excluded", "owner.base.eth"));
});
test("rich-text extraction preserves nested content and PDFs are explicitly link-only", () => {
  const content = JSON.stringify([{ type: "paragraph", content: [{ type: "text", text: "Parent" }], children: [{ type: "paragraph", content: [{ type: "text", text: "Nested" }] }] }]);
  assert.equal(blockExcerpt({ type: "block", title: "Work", content }).text, "Parent Nested");
  assert.match(blockExcerpt({ type: "pdf document", title: "CV", content: "Must never claim this was parsed" }).status, /extraction_unavailable/);
  assert.equal(blockExcerpt({ type: "block", title: "Broken", content: "invalid" }).status, "unsupported_document");
});
test("content retrieval checks current policy before reading immutable IPFS content", async () => {
  const data = [{ id: "doc", type: "block", title: "Document", content: "ipfs://cid" }];
  let reads = 0;
  const reader = async () => { reads++; return [{ type: "paragraph", content: [{ type: "text", text: "Source content" }] }]; };
  assert.equal((await readPublishedBlock(data, "doc", "owner.base.eth", undefined, reader)).text, "Source content");
  await assert.rejects(() => readPublishedBlock([{ ...data[0], agentKnowledge: false }], "doc", "owner.base.eth", undefined, reader));
  assert.equal(reads, 1);
});
