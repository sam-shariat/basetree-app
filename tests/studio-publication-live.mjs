// Read-only regression against public Base records. Never signs or sends transactions.
import assert from "node:assert/strict";
import { createPublicClient, http, parseAbi, zeroAddress } from "viem";
import { namehash } from "viem/ens";
import { base } from "viem/chains";
import { main_addresses } from "../core/utils/contractAddresses.ts";
import { readResolverText } from "../core/lib/resolverText.ts";
import { loadPublishedTextSnapshot, assertPublishedTextBaseline, SOCIAL_INDEX_RECORD } from "../core/lib/studio/publication.ts";
const client = createPublicClient({ chain: base, transport: http("https://mainnet.base.org", { timeout: 15_000 }), batch: { multicall: true } });
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["basetree.base.eth", "0xsamy.base.eth"];
for (const name of names) {
  assert.match(name, /^[a-z0-9-]+\.base\.eth$/);
  const active = await client.readContract({ address: main_addresses.ENSRegistry, abi: parseAbi(["function resolver(bytes32) view returns (address)"]), functionName: "resolver", args: [namehash(name)] });
  const legacy = main_addresses.PublicResolver;
  const target = active === zeroAddress ? legacy : active;
  const read = key => readResolverText(client, name, key, target);
  const readLegacy = key => readResolverText(client, name, key, legacy);
  const snapshot = await loadPublishedTextSnapshot(["description", "xyz.basetree.styles", "xyz.basetree.links"], read, target.toLowerCase() !== legacy.toLowerCase() ? readLegacy : undefined, { defaultSocialKeys: ["com.github", "com.twitter"], baselineKeys: ["com.github", "com.twitter"] });
  const inherited = snapshot.records.find(record => record.key !== SOCIAL_INDEX_RECORD && record.value !== snapshot.baseline.get(record.key));
  const changes = [{ key: SOCIAL_INDEX_RECORD, value: `${snapshot.socialIndex},com.qa-only` }, ...(inherited ? [{ key: inherited.key, value: "staged QA change; never written" }] : [])];
  const oldBaseline = new Map(snapshot.records.filter(record => record.key !== SOCIAL_INDEX_RECORD).map(record => [record.key, record.value]));
  let oldFalseConflict = false;
  try { await assertPublishedTextBaseline(changes, oldBaseline, read); } catch { oldFalseConflict = true; }
  await assertPublishedTextBaseline(changes, snapshot.baseline, read);
  await assertPublishedTextBaseline(changes.filter(record => snapshot.legacyBaseline.has(record.key)), snapshot.legacyBaseline, readLegacy);
  console.log(JSON.stringify({ name, pass: true, oldFalseConflict, socialIndexTracked: snapshot.baseline.has(SOCIAL_INDEX_RECORD), legacyPolicyTracked: snapshot.legacyBaseline.size > 0, writes: 0 }));
}
