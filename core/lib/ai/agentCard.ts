import type { ResolvedProfileSnapshot } from "./tools/types.ts";
import { buildSkillsForProfile } from "./skills/catalog.ts";
import { buildSocialProfileUrl, formatSocialDisplayValue } from "../socials.ts";

export interface A2AAgentSkill {
  id: string;
  name: string;
  command: string;
  description: string;
  tags: string[];
  examples?: string[];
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
  return (rawOrigin || process.env.NEXT_PUBLIC_SITE_URL || "https://basetree.online")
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

  const catalogSkills = buildSkillsForProfile(profile.aiConfig);
  const skills: A2AAgentSkill[] = catalogSkills.map((s) => ({
    id: s.id,
    name: s.label,
    command: s.command,
    description: s.summary,
    tags: [s.category, ...(s.isCustom ? ["owner-custom"] : ["builtin"])],
    examples: s.promptTemplate ? [s.promptTemplate] : undefined,
  }));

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
      linksCount: Array.isArray(profile.links) ? profile.links.length : 0,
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
