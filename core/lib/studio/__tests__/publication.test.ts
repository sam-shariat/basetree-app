import test from "node:test";
import assert from "node:assert/strict";
import { loadPublishedTextSnapshot, assertPublishedTextBaseline, assertPublicationResolver, SOCIAL_INDEX_RECORD } from "../publication.ts";
import { encodeDraft, decodeDraft } from "../draft.ts";
import { readResolverText } from "../../resolverText.ts";

test("recover → change socials → publish includes the existing index in the baseline", async () => {
  const chain = new Map([[SOCIAL_INDEX_RECORD, "com.github"], ["com.github", "original"]]);
  const read = async (key: string) => chain.get(key) || "";
  const snapshot = await loadPublishedTextSnapshot(["description", "com.twitter"], read);
  const published = { name: "owner.base.eth", links: [], socials: { "com.github": "original" } };
  const recovered = decodeDraft(encodeDraft("scope", published, { ...published, socials: { ...published.socials, "com.twitter": "recovered" } }), "scope", published.name)!;
  const changes = [{ key: SOCIAL_INDEX_RECORD, value: Object.keys(recovered.profile.socials).join(",") }, { key: "com.twitter", value: "recovered" }];
  const brokenBaseline = new Map(snapshot.baseline); brokenBaseline.delete(SOCIAL_INDEX_RECORD);
  await assert.rejects(() => assertPublishedTextBaseline(changes, brokenBaseline, read), /changed since/);
  assert.equal(snapshot.baseline.get(SOCIAL_INDEX_RECORD), "com.github");
  assert.equal(snapshot.baseline.get("com.github"), "original");
  await assertPublishedTextBaseline(changes, snapshot.baseline, read);
  // Recovery must not replace the baseline with the recovered/new social index.
  assert.equal(snapshot.baseline.get(SOCIAL_INDEX_RECORD), "com.github");
  chain.set(SOCIAL_INDEX_RECORD, "com.github,com.instagram");
  await assert.rejects(() => assertPublishedTextBaseline(changes, snapshot.baseline, read), /changed since/);
});

test("legacy display values stay separate from the exact write resolver baseline", async () => {
  const target = new Map<string, string>();
  const legacy = new Map([[SOCIAL_INDEX_RECORD, "com.github"], ["description", "Legacy bio"], ["com.github", "owner"]]);
  const read = async (key: string) => target.get(key) || "";
  const readLegacy = async (key: string) => legacy.get(key) || "";
  const snapshot = await loadPublishedTextSnapshot(["description", "description"], read, readLegacy);
  assert.equal(snapshot.records.find(record => record.key === "description")?.value, "Legacy bio");
  assert.equal(snapshot.baseline.get("description"), "");
  assert.equal(snapshot.legacyBaseline.get("description"), "Legacy bio");
  assert.equal(new Set(snapshot.records.map(record => record.key)).size, snapshot.records.length);
  const changes = [{ key: "description", value: "Recovered bio" }];
  await assertPublishedTextBaseline(changes, snapshot.baseline, read);
  await assertPublishedTextBaseline(changes, snapshot.legacyBaseline, readLegacy);
  legacy.set("description", "Changed elsewhere");
  await assert.rejects(() => assertPublishedTextBaseline(changes, snapshot.legacyBaseline, readLegacy), /changed since/);
  target.set("description", "Changed on active resolver");
  await assert.rejects(() => assertPublishedTextBaseline(changes, snapshot.baseline, read), /changed since/);
});

test("snapshot RPC failures propagate instead of creating false empty baselines", async () => {
  await assert.rejects(() => loadPublishedTextSnapshot([], async () => { throw new Error("RPC unavailable"); }), /RPC unavailable/);
  await assert.rejects(() => loadPublishedTextSnapshot([], async () => "", async () => { throw new Error("Legacy unavailable"); }), /Legacy unavailable/);
  assertPublicationResolver("0xAbC", "0xabc");
  assert.throws(() => assertPublicationResolver("0xabc", "0xdef"), /resolver changed/);
  assert.throws(() => assertPublicationResolver(null, "0xabc"), /resolver changed/);
});

test("tracking recoverable social keys does not re-add unlisted contacts to the displayed profile", async () => {
  const chain = new Map([[SOCIAL_INDEX_RECORD, "com.github"], ["com.github", "shown"], ["com.twitter", "unlisted"]]);
  const snapshot = await loadPublishedTextSnapshot([], async key => chain.get(key), undefined, { defaultSocialKeys: ["com.twitter"], baselineKeys: ["com.twitter"] });
  assert.equal(snapshot.records.some(record => record.key === "com.twitter"), false);
  assert.equal(snapshot.baseline.get("com.twitter"), "unlisted");
  const emptyIndex = await loadPublishedTextSnapshot([], async () => "", undefined, { defaultSocialKeys: ["com.github"] });
  assert.equal(emptyIndex.records.some(record => record.key === "com.github"), true);
});

test("strict resolver reads use only the requested contract and never swallow errors", async () => {
  const resolver = `0x${"2".repeat(40)}` as const;
  let requests = 0;
  const client = { readContract: async (request: any) => { requests++; assert.equal(request.address, resolver); assert.equal(request.functionName, "text"); assert.equal(request.args[1], SOCIAL_INDEX_RECORD); return "com.github"; } };
  assert.equal(await readResolverText(client, "owner.base.eth", SOCIAL_INDEX_RECORD, resolver), "com.github");
  assert.equal(requests, 1);
  await assert.rejects(() => readResolverText({ readContract: async () => { throw new Error("Network unavailable: https://rpc.example/private-secret"); } }, "owner.base.eth", SOCIAL_INDEX_RECORD, resolver), error => {
    assert.match((error as Error).message, /Could not read/);
    assert.doesNotMatch((error as Error).message, /private-secret|rpc.example/);
    return true;
  });
  await assert.rejects(() => readResolverText({ readContract: async () => null }, "owner.base.eth", SOCIAL_INDEX_RECORD, resolver), /could not be read/);
});
