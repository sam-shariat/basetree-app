import test from "node:test";
import assert from "node:assert/strict";
import { applyBlockOperations, BLOCK_TYPES, blockContentKey, encodedJsonBytes, importBlocks, parseRichText, serializeBlocks } from "../model.ts";

const legacy = () => ({ type: "simple link", title: "Portfolio", url: "https://example.com/CaseSensitive", image: "", content: "", extension: { version: 9, untouched: true }, styles: { icon: "custom", order: 0 } });

test("all legacy types and unknown extensions round-trip with stable unique identity", () => {
  const originals = [...BLOCK_TYPES, "future-widget"].map(type => ({ ...legacy(), type }));
  const imported = importBlocks(originals);
  assert.equal(new Set(imported.map(block => block.id)).size, originals.length);
  assert.deepEqual(importBlocks(JSON.parse(JSON.stringify(imported))), imported);
  const output = serializeBlocks(imported);
  output.forEach((block, index) => {
    const { id, ...rest } = block;
    assert.ok(id);
    assert.deepEqual(rest, { ...originals[index], styles: { ...originals[index].styles, order: index } });
  });
  assert.equal(blockContentKey(imported), blockContentKey(originals));
});

test("duplicate-looking records and invalid/duplicate IDs receive separate persistent IDs", () => {
  const imported = importBlocks([legacy(), legacy(), { ...legacy(), id: "same" }, { ...legacy(), id: "same" }]);
  assert.equal(new Set(imported.map(block => block.id)).size, 4);
  assert.deepEqual(importBlocks(imported).map(block => block.id), imported.map(block => block.id));
  assert.throws(() => importBlocks([null]));
});

test("ID operations retain edits through reordering and duplicate without sharing objects", () => {
  const before = importBlocks([legacy(), { ...legacy(), title: "Second" }]);
  const [first, second] = before;
  const after = applyBlockOperations(before, [
    { type: "update", id: first.id, patch: { title: "Edited" } },
    { type: "move", id: first.id },
    { type: "duplicate", id: first.id, newId: "copy" },
  ]);
  assert.deepEqual(after.map(block => block.id), [second.id, first.id, "copy"]);
  assert.equal(after[1].title, "Edited");
  after[2].styles!.icon = "changed";
  assert.notEqual(after[1].styles!.icon, after[2].styles!.icon);
  assert.equal(before[0].title, "Portfolio");
});

test("operation batches fail atomically for stale IDs, bad anchors and identity changes", () => {
  const before = importBlocks([legacy()]);
  const snapshot = JSON.stringify(before);
  assert.throws(() => applyBlockOperations(before, [
    { type: "update", id: before[0].id, patch: { title: "Cannot leak" } },
    { type: "remove", id: "missing" },
  ]));
  assert.throws(() => applyBlockOperations(before, [{ type: "move", id: before[0].id, beforeId: "missing" }]));
  assert.throws(() => applyBlockOperations(before, [{ type: "update", id: before[0].id, patch: { id: "replacement" } }]));
  assert.equal(JSON.stringify(before), snapshot);
});

test("insert/move/remove retain extension fields and legacy order is derived at serialization", () => {
  const before = importBlocks([legacy(), { ...legacy(), title: "Second" }]);
  const inserted = importBlocks([{ ...legacy(), title: "Inserted" }])[0];
  const after = applyBlockOperations(before, [
    { type: "insert", block: inserted, beforeId: before[1].id },
    { type: "move", id: before[1].id, beforeId: before[0].id },
    { type: "remove", id: before[0].id },
  ]);
  assert.deepEqual(after.map(block => block.title), ["Second", "Inserted"]);
  assert.deepEqual(serializeBlocks(after).map(block => block.styles?.order), [0, 1]);
  assert.deepEqual(after[0].extension, before[1].extension);
});

test("rich-text parser preserves nested children and fails safely without changing its input", () => {
  const document = [{ id: "parent", type: "bulletListItem", props: {}, content: [{ type: "text", text: "Parent", styles: {} }], children: [{ id: "child", type: "paragraph", content: [{ type: "text", text: "Child", styles: {} }], props: {} }] }];
  assert.deepEqual(parseRichText(JSON.stringify(document)).document, document);
  for (const invalid of ["not JSON", "{}", "null", "[null]"]) assert.ok(parseRichText(invalid).error);
  assert.equal(parseRichText("").error, null);
  assert.ok(encodedJsonBytes({ text: "é".repeat(2000) }) > JSON.stringify({ text: "é".repeat(2000) }).length);
});

test("unsafe links and incomplete file blocks are reported without deleting legacy data", async () => {
  const { blockValidationErrors } = await import("../model.ts");
  for (const url of ["javascript:alert(1)", "data:text/html,test", "", "https://name:secret@example.com"]) {
    assert.equal(blockValidationErrors([{ ...legacy(), url }]).length, 1);
  }
  for (const url of ["https://example.com/Case", "example.com/Case", "ipfs://bafkreitest", "/api/ipfs/bafkreitest"]) {
    assert.deepEqual(blockValidationErrors([{ ...legacy(), url }]), []);
  }
  assert.deepEqual(blockValidationErrors([{ ...legacy(), type: "future-widget", url: "unknown:legacy" }]), []);
  assert.ok(parseRichText('[{"type":"unsupportedFutureBlock"}]').error);
  assert.ok(parseRichText('[{"type":"paragraph","children":[null]}]').error);
});

test("legacy hydration respects old order metadata without re-sorting subsequent operations", async () => {
  const { importLegacyBlocks } = await import("../model.ts");
  const imported = importLegacyBlocks([{ ...legacy(), title: "Second", styles: { order: 1 } }, { ...legacy(), title: "First", styles: { order: 0 } }]);
  assert.deepEqual(imported.map(block => block.title), ["First", "Second"]);
  const moved = applyBlockOperations(imported, [{ type: "move", id: imported[0].id }]);
  assert.deepEqual(moved.map(block => block.title), ["Second", "First"]);
});

test("publication rejects visible payment blocks without recipients and preserves incomplete hidden content", async () => {
  const { blockValidationErrors } = await import("../model.ts");
  const payment = { type: "payment button", title: "Support", url: "", image: "", content: "", styles: {} };
  assert.match(blockValidationErrors([payment])[0], /receiving EVM wallet/);
  assert.deepEqual(blockValidationErrors([{ ...payment, styles: { eth: `0x${"2".repeat(40)}` } }]), []);
  assert.deepEqual(blockValidationErrors([{ ...payment, hidden: true }]), []);
  assert.deepEqual(blockValidationErrors([{ ...payment, type: "pdf document", title: "Draft PDF", hidden: true }]), []);
});
