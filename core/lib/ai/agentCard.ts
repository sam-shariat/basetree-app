import { knowledgeBlocks } from "../blocks/knowledge.ts";
import type { ResolvedProfileSnapshot } from "./tools/types.ts";
import { buildSkillsForProfile } from "./skills/catalog.ts";
import { buildSocialProfileUrl, formatSocialDisplayValue } from "../socials.ts";
import {
  X402_BASE_CHAIN_ID,
  X402_BASE_USDC_ADDRESS,
  usdcToAtomicUnits,
} from "../x402/index.ts";

export interface A2AAgentSkillPricing {
  protocol: "x402";
  network: "base";
  chainId: 8453;
  asset: string;
  symbol: "USDC";
  amountUsdc: string;
  amountAtomic: string;
  payTo?: string;
}

export interface A2AAgentSkill {
  id: string;
  name: string;
  command: string;
  description: string;
  tags: string[];
  examples?: string[];
  pricing?: A2AAgentSkillPricing;
}

export interface BasenameAgentCard {
  schemaVersion: "1.0";
  protocol: "a2a";
  name: string;
  basename: string;
  description: string;
  url: string;
  documentationUrl: string;
  version: string;
  provider: {
    organization: string;
    url: string;
  };
  capabilities: {
    streaming: boolean;
    mcp: boolean;
    llmsTxt: boolean;
    multichainPayments: boolean;
    x402: boolean;
    nonCustodial: true;
  };
  endpoints: {
    profile: string;
    chat: string;
    agentCard: string;
    mcp: string;
    llmsTxt: string;
  };
  identity: {
    chain: "base";
    chainId: 8453;
    basename: string;
    displayName: string;
    subtitle?: string;
    avatar?: string;
    resolvedAddress: string | null;
    ownerAddress: string | null;
    wallets: {
      evm?: string;
      solana?: string;
      bitcoin?: string;
    };
    socials: Array<{ key: string; handle: string; url?: string }>;
    linksCount: number;
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: A2AAgentSkill[];
}

function cleanOrigin(rawOrigin?: string): string {
  return (rawOrigin || process.env.NEXT_PUBLIC_SITE_URL || "https://basetree.app")
    .trim()
    .replace(/\/+$/, "");
}

export function buildBasenameAgentCard(
  profile: ResolvedProfileSnapshot,
  siteOrigin?: string
): BasenameAgentCard {
  const origin = cleanOrigin(siteOrigin);
  const encodedName = encodeURIComponent(profile.domainName);
  const agentName =
    profile.aiConfig.agentName?.trim() ||
    `${profile.displayName || profile.domainName} Agent`;

  const description =
    profile.bio?.trim() ||
    profile.aiConfig.greeting?.trim() ||
    `On-chain AI agent for ${profile.domainName} on Base — inspect verified wallets, socials, links, DeBank portfolio, and multichain activity.`;

  const evmWallet =
    profile.wallets?.evm || profile.resolvedAddress || profile.registryOwner || undefined;

  const catalogSkills = buildSkillsForProfile(profile.aiConfig);
  const skills: A2AAgentSkill[] = catalogSkills.map((s) => {
    const isPaid = Boolean(s.x402Enabled && s.priceUsdc);
    return {
      id: s.id,
      name: s.label,
      command: s.command,
      description: s.summary,
      tags: [
        s.category,
        ...(s.isCustom ? ["owner-custom"] : ["builtin"]),
        ...(isPaid ? ["x402", "paid"] : []),
      ],
      examples: s.promptTemplate ? [s.promptTemplate] : undefined,
      ...(isPaid && s.priceUsdc
        ? {
            pricing: {
              protocol: "x402" as const,
              network: "base" as const,
              chainId: X402_BASE_CHAIN_ID,
              asset: X402_BASE_USDC_ADDRESS,
              symbol: "USDC" as const,
              amountUsdc: s.priceUsdc,
              amountAtomic: usdcToAtomicUnits(s.priceUsdc).toString(),
              payTo: evmWallet,
            },
          }
        : {}),
    };
  });

  const socials = Object.entries(profile.socials || {})
    .filter(([, value]) => Boolean(value && String(value).trim()))
    .map(([key, value]) => ({
      key,
      handle: formatSocialDisplayValue(value),
      url: buildSocialProfileUrl(key, value),
    }));

  const wallets = {
    ...(profile.wallets?.evm || profile.resolvedAddress
      ? { evm: profile.wallets?.evm || profile.resolvedAddress || undefined }
      : {}),
    ...(profile.wallets?.solana ? { solana: profile.wallets.solana } : {}),
    ...(profile.wallets?.bitcoin ? { bitcoin: profile.wallets.bitcoin } : {}),
  };

  return {
    schemaVersion: "1.0",
    protocol: "a2a",
    name: agentName,
    basename: profile.domainName,
    description,
    url: `${origin}/${encodedName}`,
    documentationUrl: `${origin}/${encodedName}/llms.txt`,
    version: "1.0.0",
    provider: {
      organization: "BaseTree",
      url: origin,
    },
    capabilities: {
      streaming: true,
      mcp: true,
      llmsTxt: true,
      multichainPayments: Boolean(
        profile.aiConfig.enabledTools.prepare_payment &&
          (wallets.evm || wallets.solana || wallets.bitcoin)
      ),
      x402: skills.some((s) => Boolean(s.pricing)),
      nonCustodial: true,
    },
    endpoints: {
      profile: `${origin}/${encodedName}`,
      chat: `${origin}/api/ai/chat`,
      agentCard: `${origin}/api/agent/${encodedName}/agent.json`,
      mcp: `${origin}/api/agent/${encodedName}/mcp`,
      llmsTxt: `${origin}/${encodedName}/llms.txt`,
    },
    identity: {
      chain: "base",
      chainId: 8453,
      basename: profile.domainName,
      displayName: profile.displayName || profile.domainName,
      subtitle: profile.subtitle || undefined,
      avatar: profile.avatar || undefined,
      resolvedAddress: profile.resolvedAddress,
      ownerAddress: profile.registryOwner,
      wallets,
      socials,
      linksCount: Array.isArray(profile.links) ? knowledgeBlocks(profile.links).length : 0,
    },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["text/markdown", "application/json"],
    skills,
  };
}

export function buildPlatformAgentCard(siteOrigin?: string) {
  const origin = cleanOrigin(siteOrigin);
  return {
    schemaVersion: "1.0",
    protocol: "a2a",
    name: "BaseTree Agent Directory",
    description:
      "On-chain AI profile & identity studio for .base.eth Basenames. Every Basename automatically publishes an A2A Agent Card, read-only MCP endpoint, and llms.txt.",
    url: origin,
    version: "1.0.0",
    provider: {
      organization: "BaseTree",
      url: origin,
    },
    capabilities: {
      streaming: true,
      mcp: true,
      llmsTxt: true,
      multichainPayments: true,
      nonCustodial: true,
    },
    endpointTemplates: {
      profile: `${origin}/{basename}`,
      agentCard: `${origin}/api/agent/{basename}/agent.json`,
      mcp: `${origin}/api/agent/{basename}/mcp`,
      llmsTxt: `${origin}/{basename}/llms.txt`,
    },
  };
}
