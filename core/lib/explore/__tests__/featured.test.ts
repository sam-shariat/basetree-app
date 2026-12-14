import test from "node:test";
import assert from "node:assert/strict";
import { FEATURED_BASENAMES, snapshotToExploreCard } from "../featured.ts";
import { DEFAULT_AI_CONFIG } from "../../ai/config.ts";

test("snapshotToExploreCard formats live Basename snapshot cleanly with skills & x402 count", () => {
  const spec = FEATURED_BASENAMES[0];
  const card = snapshotToExploreCard(spec, {
    domainName: spec.domainName,
    displayName: "0xsamy",
    subtitle: "Base",
    bio: "Building onchain agents.",
    skills: "TypeScript, Solidity, AI, Design",
    notice: "",
    avatar: "ipfs://QmAvatar",
    resolvedAddress: null,
    registryOwner: null,
    wallets: {},
    socials: {},
    links: [],
    aiConfig: {
      ...DEFAULT_AI_CONFIG,
      enabled: true,
      customSkills: [
        {
          id: "sk-1",
          command: "/review",
          label: "Code Review",
          summary: "Architecture and Solidity review",
          promptTemplate: "Review this repo",
          instructions: "Review",
          x402Enabled: true,
          priceUsdc: "2.00",
        },
      ],
      dealDesk: { enabled: true, categories: ["Advisory"], introFeeUsdc: "5.00" },
    },
  });

  assert.equal(card.displayName, "0xsamy");
  assert.deepEqual(card.skills, ["TypeScript", "Solidity", "AI"]);
  assert.equal(card.paidSkillsCount, 1);
  assert.equal(card.hasDealDesk, true);
});
