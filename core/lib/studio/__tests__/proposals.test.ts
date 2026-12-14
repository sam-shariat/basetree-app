import test from "node:test";
import assert from "node:assert/strict";
import { applyStudioProposal, draftRevision, parseBlockSuggestions, proposalDiff } from "../proposals.ts";
import type { StudioProposal } from "../proposals.ts";
import { createBlock } from "../../blocks/builder.ts";
const profile = () => ({ name: "owner.base.eth", title: "Owner", bio: "Original bio", socials: {}, aiConfig: { agentName: "Guide" }, links: [{ ...createBlock("text paragraph"), title: "About", content: "My work" }, { ...createBlock("payment button"), styles: { eth: "0xrecipient", size: "md" as const } }] });
function proposal(draft: ReturnType<typeof profile>, kind: StudioProposal["kind"], payload: Record<string, any>): StudioProposal { return { id: crypto.randomUUID(), schemaVersion: 1, basename: draft.name, baseRevision: draftRevision(draft), kind, summary: "Suggestion", payload }; }

test("assistant can suggest payment content without choosing or replacing a recipient", () => {
  const draft = profile();
  const operations = parseBlockSuggestions([{ operation: "insert", blockType: "payment button", title: "Support my work" }], draft);
  const result = applyStudioProposal(draft, proposal(draft, "block_operations", { operations }));
  assert.equal(result.links[2].type, "payment button");
  assert.equal(result.links[2].styles?.eth, undefined);
  assert.equal(result.links[1].styles?.eth, "0xrecipient");
});

test("block suggestions insert/edit/reorder atomically and preserve payment recipients", () => {
  const draft = profile();
  const operations = parseBlockSuggestions([
    { operation: "update", blockId: draft.links[0].id, content: "Clearer copy" },
    { operation: "move", blockId: draft.links[1].id, beforeId: draft.links[0].id },
    { operation: "insert", blockType: "simple link", title: "My work", url: "https://example.com/Work" },
  ], draft);
  const item = proposal(draft, "block_operations", { operations });
  const result = applyStudioProposal(draft, item);
  assert.equal(result.links[0].styles?.eth, "0xrecipient");
  assert.equal(result.links[1].content, "Clearer copy");
  assert.equal(result.links[2].url, "https://example.com/Work");
  assert.equal(draft.links[0].content, "My work");
  assert.ok(proposalDiff(draft, item).some(change => change.includes("Clearer copy")));
  assert.ok(proposalDiff(draft, item).some(change => change.includes("Page order")));
});
test("stale revisions, different names and unknown fields fail closed without modifying the draft", () => {
  const draft = profile();
  const item = proposal(draft, "profile_fields", { bio: "New bio" });
  assert.throws(() => applyStudioProposal({ ...draft, title: "Manual edit" }, item), /changed/);
  assert.throws(() => applyStudioProposal({ ...draft, name: "other.base.eth" }, item), /changed/);
  assert.throws(() => applyStudioProposal(draft, { ...item, payload: { wallets: { evm: "attacker" } } }), /Invalid profile/);
  assert.equal(draft.bio, "Original bio");
});
test("assistant edits cannot change payment recipients, executable settings or unsafe URLs", () => {
  const draft = profile();
  for (const patch of [{ stylesJson: '{"eth":"0xattacker"}' }, { url: "javascript:alert(1)" }, { stylesJson: '{"bg":"url(https://evil.example)"}' }, { wallet: "attacker" }]) {
    assert.throws(() => parseBlockSuggestions([{ operation: "update", blockId: draft.links[1].id, ...patch }], draft));
  }
  assert.throws(() => applyStudioProposal(draft, proposal(draft, "block_operations", { operations: [{ type: "update", id: draft.links[1].id, patch: { styles: { eth: "attacker" } } }] })));
  assert.throws(() => parseBlockSuggestions([{ operation: "remove", blockId: "missing" }], draft));
});
test("all legacy proposal kinds use one revision-aware profile pipeline", () => {
  const draft = profile();
  assert.equal(applyStudioProposal(draft, proposal(draft, "profile_fields", { bio: "Better" })).bio, "Better");
  const social = applyStudioProposal(draft, proposal(draft, "socials_and_links", { socials: { "com.github": "owner" }, links: [{ title: "Work", url: "https://example.com/Case" }, { title: "Again", url: "https://example.com/Case" }] }));
  assert.equal(social.socials["com.github"], "owner");
  assert.equal(social.links.length, draft.links.length + 1);
  assert.equal(applyStudioProposal(draft, proposal(draft, "ai_agent_setup", { greeting: "Welcome", starterPrompts: ["What do you do?"] })).aiConfig.greeting, "Welcome");
  assert.throws(() => applyStudioProposal(draft, proposal(draft, "ai_agent_setup", { apiKey: "secret" })));
});
test("appearance edits merge with existing block settings while visibility remains explicit", () => {
  const draft = profile();
  const operations = parseBlockSuggestions([{ operation: "update", blockId: draft.links[1].id, stylesJson: '{"size":"lg"}', hidden: true }], draft);
  const result = applyStudioProposal(draft, proposal(draft, "block_operations", { operations }));
  assert.equal(result.links[1].styles?.eth, "0xrecipient");
  assert.equal(result.links[1].styles?.size, "lg");
  assert.equal(result.links[1].hidden, true);
});

test("social suggestions cannot overwrite financial or executable resolver records", () => {
  const draft = profile();
  for (const key of ["xyz.basetree.wallets", "xyz.basetree.ai", "xyz.basetree.links", "addr", "owner", "__proto__"]) {
    assert.throws(() => applyStudioProposal(draft, proposal(draft, "socials_and_links", { socials: { [key]: "injected" } })), /Invalid social/);
  }
  for (const url of ["https://", "https://secret:token@example.com", "ipfs://cid/../secret"]) {
    assert.throws(() => parseBlockSuggestions([{ operation: "insert", blockType: "simple link", title: "Unsafe", url }], draft), /valid public/);
  }
});
