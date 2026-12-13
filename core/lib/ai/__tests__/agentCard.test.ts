import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBasenameAgentCard,
  buildPlatformAgentCard,
} from "../agentCard.ts";
import { DEFAULT_AI_CONFIG } from "../config.ts";
import type { ResolvedProfileSnapshot } from "../tools/types.ts";

function makeSnapshot(
  overrides: Partial<ResolvedProfileSnapshot> = {}
): ResolvedProfileSnapshot {
  return {
    domainName: "jesse.base.eth",
    displayName: "Jesse Pollak",
    subtitle: "Creator of Base",
    bio: "Building an open global onchain economy on Base.",
    skills: "Base, Ethereum, Builder",
    notice: "",
    avatar: "https://example.com/avatar.png",
    resolvedAddress: "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9",
    registryOwner: "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9",
    wallets: {
      evm: "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9",
      solana: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
      bitcoin: "bc1qpvsvcfzvz59h02hcuvc8y8jj385r2mlhnkt654",
    },
    socials: {
      "com.twitter": "jessepollak",
      "xyz.farcaster": "jessepollak",
      "com.github": "jessepollak",
    },
    links: [
      { type: "simple link", title: "Base.org", url: "https://base.org" },
    ],
    aiConfig: {
      ...DEFAULT_AI_CONFIG,
      agentName: "Jesse Agent",
      customSkills: [
        {
          id: "sk-1",
          command: "/base-vision",
          label: "Base Vision",
          summary: "Explain the Base roadmap",
          instructions: "Summarize Base's roadmap concisely.",
          promptTemplate: "What is Base's vision?",
        },
      ],
    },
    ...overrides,
  };
}

test("buildBasenameAgentCard emits valid A2A schema with canonical URLs and zero basetree.xyz", () => {
  const card = buildBasenameAgentCard(
    makeSnapshot(),
    "https://basetree.app"
  );

  assert.equal(card.schemaVersion, "1.0");
  assert.equal(card.protocol, "a2a");
  assert.equal(card.name, "Jesse Agent");
  assert.equal(card.basename, "jesse.base.eth");
  assert.equal(card.capabilities.mcp, true);
  assert.equal(card.capabilities.llmsTxt, true);
  assert.equal(card.capabilities.nonCustodial, true);
  assert.equal(
    card.endpoints.agentCard,
    "https://basetree.app/api/agent/jesse.base.eth/agent.json"
  );
  assert.equal(
    card.endpoints.mcp,
    "https://basetree.app/api/agent/jesse.base.eth/mcp"
  );
  assert.equal(
    card.endpoints.llmsTxt,
    "https://basetree.app/jesse.base.eth/llms.txt"
  );
  assert.equal(card.identity.wallets.solana, "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU");
  assert.equal(card.identity.wallets.bitcoin, "bc1qpvsvcfzvz59h02hcuvc8y8jj385r2mlhnkt654");

  const customSkill = card.skills.find((s) => s.command === "/base-vision");
  assert.ok(customSkill, "Owner custom skill should appear in A2A agent card");
  assert.ok(customSkill.tags.includes("owner-custom"));

  const serialized = JSON.stringify(card);
  assert.equal(serialized.includes("basetree.xyz"), false);
});

test("buildPlatformAgentCard returns valid directory templates without expired domain", () => {
  const card = buildPlatformAgentCard("https://basetree.app");
  assert.equal(card.protocol, "a2a");
  assert.equal(card.url, "https://basetree.app");
  assert.equal(
    card.endpointTemplates.mcp,
    "https://basetree.app/api/agent/{basename}/mcp"
  );
  assert.equal(JSON.stringify(card).includes("basetree.xyz"), false);
});

test("agent discovery defaults to basetree.app and preserves configured origins", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(buildPlatformAgentCard().url, "https://basetree.app");
    assert.equal(
      buildBasenameAgentCard(makeSnapshot()).endpoints.agentCard,
      "https://basetree.app/api/agent/jesse.base.eth/agent.json"
    );
    process.env.NEXT_PUBLIC_SITE_URL = "https://preview.example.com/";
    assert.equal(buildPlatformAgentCard().url, "https://preview.example.com");
    assert.equal(buildPlatformAgentCard("https://explicit.example.com/").url, "https://explicit.example.com");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});
