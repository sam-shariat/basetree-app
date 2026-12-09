import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAiConfig } from "../config.ts";
import { buildBasenameAgentCard } from "../agentCard.ts";
import type { ResolvedProfileSnapshot } from "../tools/types.ts";

test("normalizeAiConfig preserves valid x402 USDC prices and strips negative/invalid prices", () => {
  const cfg = normalizeAiConfig({
    customSkills: [
      {
        id: "paid-audit",
        command: "/audit",
        label: "Smart Contract Review",
        summary: "Quick security pass",
        instructions: "Review the contract.",
        promptTemplate: "Review my contract: ",
        x402Enabled: true,
        priceUsdc: "$0.5",
      },
      {
        id: "bad-price",
        command: "/bad",
        label: "Broken Pricing",
        summary: "Negative price should fall back to free",
        instructions: "Do stuff",
        promptTemplate: "Run bad",
        x402Enabled: true,
        priceUsdc: "-10",
      },
      {
        id: "free-skill",
        command: "/hello",
        label: "Hello",
        summary: "Free greeting",
        instructions: "Say hi",
        promptTemplate: "Hi",
        x402Enabled: false,
        priceUsdc: "2.00",
      },
    ],
  });

  assert.equal(cfg.customSkills.length, 3);
  assert.equal(cfg.customSkills[0].x402Enabled, true);
  assert.equal(cfg.customSkills[0].priceUsdc, "0.50");

  assert.equal(cfg.customSkills[1].x402Enabled, undefined);
  assert.equal(cfg.customSkills[1].priceUsdc, undefined);

  assert.equal(cfg.customSkills[2].x402Enabled, undefined);
  assert.equal(cfg.customSkills[2].priceUsdc, undefined);

  // Also verify agent.json advertises x402 pricing metadata cleanly
  const snapshot: ResolvedProfileSnapshot = {
    domainName: "0xsamy.base.eth",
    displayName: "Samy",
    subtitle: "Builder",
    bio: "Building BaseTree",
    skills: "Base",
    notice: "",
    avatar: "",
    resolvedAddress: "0x046fC1185e45224325f3191140fd236462574C07",
    registryOwner: "0x046fC1185e45224325f3191140fd236462574C07",
    socials: {},
    links: [],
    aiConfig: cfg,
  };
  const card = buildBasenameAgentCard(snapshot, "https://basetree.online");
  assert.equal(card.capabilities.x402, true);
  const auditSkill = card.skills.find((s) => s.id === "paid-audit");
  assert.equal(auditSkill?.pricing?.protocol, "x402");
  assert.equal(auditSkill?.pricing?.amountUsdc, "0.50");
  assert.equal(auditSkill?.pricing?.amountAtomic, "500000");
  assert.equal(auditSkill?.pricing?.chainId, 8453);
});
