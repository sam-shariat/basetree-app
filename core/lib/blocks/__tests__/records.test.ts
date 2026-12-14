import test from "node:test";
import assert from "node:assert/strict";
import { decodePublishedRecord, isIpfsReference } from "../records.ts";

test("inline blocks retain canonical PDF/image/rich-text IPFS asset references", () => {
  const blocks = [
    { type: "pdf document", title: "CV", url: "ipfs://DocumentCid", image: "", content: "" },
    { type: "ipfs image", title: "Photo", image: "ipfs://ImageCid", url: "", content: "" },
    { type: "block", title: "Work", content: JSON.stringify([{ type: "image", props: { url: "ipfs://ImageCid" } }]) },
  ];
  const raw = JSON.stringify(blocks);
  assert.equal(isIpfsReference(raw), false);
  assert.deepEqual(decodePublishedRecord(raw), { kind: "inline", value: blocks });
});

test("overflow records retain the complete CID path and malformed JSON stays invalid", () => {
  const uri = "ipfs://DocumentCid/links.owner.base.eth";
  assert.deepEqual(decodePublishedRecord(uri), { kind: "ipfs", uri });
  assert.deepEqual(decodePublishedRecord("not JSON ipfs://DocumentCid"), { kind: "invalid" });
  assert.deepEqual(decodePublishedRecord("[broken]"), { kind: "invalid" });
  assert.deepEqual(decodePublishedRecord("[]"), { kind: "inline", value: [] });
  assert.equal(isIpfsReference(undefined), false);
});

test("assistant configuration may mention IPFS without becoming an overflow record", () => {
  const config = { instructions: "Read my ipfs://DocumentCid link", greeting: "Hello" };
  assert.deepEqual(decodePublishedRecord(JSON.stringify(config)), { kind: "inline", value: config });
});
