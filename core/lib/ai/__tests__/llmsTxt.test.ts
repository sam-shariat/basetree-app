import test from "node:test";
import assert from "node:assert/strict";
import { buildBasenameLlmsTxt } from "../llmsTxt.ts";
import { DEFAULT_AI_CONFIG } from "../config.ts";
import type { ResolvedProfileSnapshot } from "../tools/types.ts";

test("buildBasenameLlmsTxt formats identity, wallets, resolved social links & machine endpoints", () => {
  const snapshot: ResolvedProfileSnapshot = {
    domainName: "basetree.base.eth",
    displayName: "BaseTree",
    subtitle: "On-Chain AI Studio",
    bio: "AI-first profile studio for Base domains.",
    skills: "Base, AI, Onchain",
    notice: "",
    avatar: "",
    resolvedAddress: "0x046fC1185e45224325f3191140fd236462574C07",
    registryOwner: "0x046fC1185e45224325f3191140fd236462574C07",
    wallets: {
      evm: "0x046fC1185e45224325f3191140fd236462574C07",
      solana: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    },
    socials: {
      "com.twitter": "basetree_xyz",
      "xyz.farcaster": "basetree",
    },
    links: [{ type: "simple link", title: "App", url: "https://basetree.online" }],
    aiConfig: DEFAULT_AI_CONFIG,
  };

  const md = buildBasenameLlmsTxt(snapshot, "https://basetree.online");

  assert.ok(md.includes("# BaseTree (basetree.base.eth)"));
  assert.ok(md.includes("https://x.com/basetree_xyz"));
  assert.ok(md.includes("https://warpcast.com/basetree"));
  assert.ok(md.includes("Solana: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"));
  assert.ok(
    md.includes("https://basetree.online/api/agent/basetree.base.eth/agent.json")
  );
  assert.ok(
    md.includes("https://basetree.online/api/agent/basetree.base.eth/mcp")
  );
  assert.equal(md.includes("basetree.xyz"), false);
});

test("buildBasenameLlmsTxt handles minimal/empty profile gracefully", () => {
  const empty: ResolvedProfileSnapshot = {
    domainName: "unclaimed.base.eth",
    displayName: "unclaimed",
    subtitle: "",
    bio: "",
    skills: "",
    notice: "",
    avatar: "",
    resolvedAddress: null,
    registryOwner: null,
    wallets: {},
    socials: {},
    links: [],
    aiConfig: DEFAULT_AI_CONFIG,
  };

  const md = buildBasenameLlmsTxt(empty, "https://basetree.online");
  assert.ok(md.includes("# unclaimed (unclaimed.base.eth)"));
  assert.ok(md.includes("## Machine-Readable Agent Endpoints"));
});
