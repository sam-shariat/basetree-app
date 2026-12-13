import test from "node:test";
import assert from "node:assert/strict";
import { createHistory, decodeDraft, draftStorageKey, encodeDraft, profileKey, recordDraft, travelDraft } from "../draft.ts";
import { importBlocks } from "../../blocks/model.ts";

const profile = () => ({ name: "owner.base.eth", title: "Owner", links: importBlocks([{ type: "simple link", title: "Work", url: "https://example.com", styles: { order: 0 } }]) });

test("history undo/redo preserves the full draft and changing a branch discards redo", () => {
  const initial = profile();
  const changed = { ...initial, title: "Edited", links: [...initial.links].reverse() };
  let history = recordDraft(createHistory(initial), changed);
  history = travelDraft(history, "undo");
  assert.deepEqual(history.present, initial);
  history = travelDraft(history, "redo");
  assert.deepEqual(history.present, changed);
  history = recordDraft(travelDraft(history, "undo"), { ...initial, title: "Another edit" });
  assert.equal(history.future.length, 0);
  assert.equal(history.revision, 5);
});

test("no-op/default identity changes do not create history or dirty a legacy profile", () => {
  const current = profile();
  const history = createHistory(current);
  const reorderedProperties = { links: current.links, title: current.title, name: current.name };
  assert.equal(profileKey(reorderedProperties), profileKey(current));
  assert.equal(recordDraft(history, reorderedProperties), history);
  assert.equal(profileKey({ ...current, links: current.links.map(({ id, ...rest }) => rest as any) }), profileKey(current));
});

test("draft persistence is versioned, scoped and lossless; incompatible drafts are rejected", () => {
  const initial = profile();
  const scope = "8453:owner.base.eth:0xowner";
  const raw = encodeDraft(scope, initial, { ...initial, title: "Recovered" });
  const stored = decodeDraft(raw, scope, initial.name)!;
  assert.equal(stored.profile.title, "Recovered");
  assert.deepEqual(stored.profile.links, initial.links);
  assert.equal(stored.baseline, profileKey(initial));
  assert.throws(() => decodeDraft(raw, "8453:another.base.eth:0xowner", initial.name));
  assert.throws(() => decodeDraft(raw, scope, "another.base.eth"));
  assert.throws(() => decodeDraft(raw.replace('"version":1', '"version":2'), scope, initial.name));
  assert.throws(() => decodeDraft("broken", scope, initial.name));
  assert.notEqual(draftStorageKey(scope), draftStorageKey("84532:owner.base.eth:0xowner"));
  assert.equal(decodeDraft(null, scope, initial.name), null);
});

test("history snapshots are immutable, bounded and coalescing never loses the first undo", () => {
  const initial = profile();
  let history = recordDraft(createHistory(initial), { ...initial, title: "First" }, true);
  assert.equal(history.past.length, 1);
  initial.links[0].title = "Mutated elsewhere";
  assert.equal(history.past[0].links[0].title, "Work");
  for (let i = 0; i < 60; i++) history = recordDraft(history, { ...history.present, title: String(i) });
  assert.equal(history.past.length, 50);
});


test("typing coalesces only the same text field while reorder and multi-field changes stay atomic", async () => {
  const { typingKey } = await import("../draft.ts");
  const before = profile();
  assert.equal(typingKey(before, { ...before, title: "Typing" }), "title");
  assert.equal(typingKey(before, { ...before, title: "Typing", subtitle: "Another field" }), null);
  const after = { ...before, links: [{ ...before.links[0], title: "Edit" }] };
  assert.equal(typingKey(before, after), "links.0.title");
  assert.equal(typingKey(before, { ...before, links: [] }), null);
  assert.equal(typingKey(before, { ...before, links: [{ ...before.links[0], id: "different" }] }), null);
});

test("publication rejects a stale text baseline and verifies only the records being changed", async () => {
  const { assertPublishedTextBaseline } = await import("../publication.ts");
  const baseline = new Map([["xyz.basetree.links", "ipfs://old"], ["description", "old bio"]]);
  const changed = [{ key: "xyz.basetree.links", value: "ipfs://new" }];
  await assertPublishedTextBaseline(changed, baseline, async key => baseline.get(key));
  await assert.rejects(() => assertPublishedTextBaseline(changed, baseline, async () => "ipfs://changed-on-another-device"), /changed since/);
  await assertPublishedTextBaseline([{ key: "new-record", value: "new" }], baseline, async () => null);
  await assert.rejects(() => assertPublishedTextBaseline(changed, baseline, async () => { throw new Error("RPC unavailable"); }), /RPC unavailable/);
});
