import test from "node:test";
import assert from "node:assert/strict";
import {
  filterLegitimateNfts,
  isAllowlistedNftContract,
  isSpamNftRecord,
} from "../spamFilter.ts";

test("canonical Basenames contract is preserved even when Alchemy flags contract.isSpam=true", () => {
  const basenameNft = {
    name: "0xsamy.base.eth",
    tokenId: "12345",
    contract: {
      address: "0x03c4738ee98ae44591e1a4a4f3cab6641d95dd9a",
      name: "Basenames",
      isSpam: true,
      spamClassifications: ["LikelySpam"],
    },
  };

  assert.equal(
    isAllowlistedNftContract(basenameNft.contract.address),
    true
  );
  assert.equal(isSpamNftRecord(basenameNft), false);
});

test("phishing airdrop, t.ly, seed bait, and flagged spam NFTs are excluded while clean NFTs stay", () => {
  const rawNfts = [
    {
      name: "0xsamy.base.eth",
      contract: { address: "0x03c4738Ee98aE44591e1A4A4F3CaB6641d95DD9a", isSpam: true },
    },
    {
      name: "Visit t.ly/shibaswap to claim rewards",
      contract: { address: "0x1111111111111111111111111111111111111111", name: "SHIBA VOUCHER", isSpam: true },
    },
    {
      name: "$PEPE AIRDROP: t.me/s/claimspepe",
      contract: { address: "0x2222222222222222222222222222222222222222", isSpam: false },
    },
    {
      name: "# [coyote discover soccer retire police welcome custom arrive front rigid treat appear]",
      contract: { address: "0x3333333333333333333333333333333333333333", isSpam: false },
    },
    {
      name: "pudgyz.com - 233.000$ Drop",
      contract: { address: "0x4444444444444444444444444444444444444444", isSpam: false },
    },
    {
      name: "Onchain Summer Builder #42",
      contract: { address: "0x5555555555555555555555555555555555555555", name: "Base Builders", isSpam: false },
    },
  ];

  const { items, filteredSpamCount } = filterLegitimateNfts(rawNfts);
  assert.equal(filteredSpamCount, 4);
  assert.deepEqual(
    items.map((n) => n.name),
    ["0xsamy.base.eth", "Onchain Summer Builder #42"]
  );
});
