import {
  BASENAME_REGISTRATION_MARKUP_BPS,
  FREE_COPILOT_LIMIT,
  FREE_CUSTOM_SKILLS_LIMIT,
  FREE_MONTHLY_CHAT_LIMIT,
  PRO_ANNUAL_USDC,
  PRO_COPILOT_LIMIT,
  PRO_CUSTOM_SKILLS_LIMIT,
  PRO_CUSTOM_TOOLS_LIMIT,
  PRO_MONTHLY_CHAT_LIMIT,
  PRO_MONTHLY_USDC,
  getPlanEntitlements,
} from "../billing/plans.ts";
import { buildSocialProfileUrl } from "../socials.ts";

function cleanOrigin(origin: string): string {
  return String(origin || "https://basetree.app").trim().replace(/\/+$/, "");
}

export function buildRootLlmsTxt(originInput = "https://basetree.app"): string {
  const origin = cleanOrigin(originInput);
  return [
    `# BaseTree`,
    ``,
    `> On-chain AI profile & identity studio for Base domains (\`.base.eth\` Basenames). Every profile lives directly in Base Mainnet PublicResolver records (\`xyz.basetree.*\` with IPFS overflow) and exposes an interactive AI agent, multichain checkout, A2A Agent Card, read-only MCP endpoint, and \`x402\` paid skills.`,
    ``,
    `## Key Pages`,
    `- Home & Live Agent Demo: ${origin}/`,
    `- Claim a Basename (0% platform fee): ${origin}/app`,
    `- Explore Featured Basename Agents: ${origin}/explore`,
    `- Structured Pricing & Plan Limits: ${origin}/pricing.md`,
    `- Manage Owned Basenames (Studio): ${origin}/names`,
    ``,
    `## Machine-Readable Protocols`,
    `- Platform Agent Card Directory (A2A): ${origin}/.well-known/agent.json`,
    `- Per-Basename Context (\`llms.txt\`): ${origin}/{name}.base.eth/llms.txt`,
    `- Per-Basename A2A Agent Card: ${origin}/api/agent/{name}.base.eth/agent.json`,
    `- Per-Basename Read-Only MCP (JSON-RPC 2.0): ${origin}/api/agent/{name}.base.eth/mcp`,
    ``,
    `## Live Example Profiles`,
    `- ${origin}/basetree.base.eth ([llms.txt](${origin}/basetree.base.eth/llms.txt))`,
    `- ${origin}/0xsamy.base.eth ([llms.txt](${origin}/0xsamy.base.eth/llms.txt))`,
    `- ${origin}/jesse.base.eth ([llms.txt](${origin}/jesse.base.eth/llms.txt))`,
    ``,
    `## Trust Boundaries`,
    `- Non-custodial: users explicitly confirm every Base transaction in their wallet with ERC-8021 Base Builder Code (\`bc_5fe0nhow\`).`,
    `- External MCP endpoints are strictly read-only.`,
    `- All token transfers verify ERC-20 \`decimals()\` on-chain before encoding calldata.`,
  ].join("\n");
}

export function buildPricingMarkdown(originInput = "https://basetree.app"): string {
  const origin = cleanOrigin(originInput);
  const free = getPlanEntitlements("free");
  const pro = getPlanEntitlements("pro");

  return [
    `# Pricing — BaseTree`,
    ``,
    `> Source of truth for BaseTree Free and BaseTree Pro allowances. Core on-chain Basename ownership, Studio profile editing, and Basename registration (${BASENAME_REGISTRATION_MARKUP_BPS}% platform fee markup) remain free for everyone.`,
    ``,
    `## Free`,
    `- Price: $0 / month`,
    `- Basename Registration Fee Markup: ${free.basenameMarkupBps}% (standard Base registrar + gas only)`,
    `- Visitor AI Chat Allowance: ${FREE_MONTHLY_CHAT_LIMIT} messages / month per Basename`,
    `- Studio AI Copilot Allowance: ${FREE_COPILOT_LIMIT} drafting sessions / month`,
    `- Custom Agent Skills: up to ${FREE_CUSTOM_SKILLS_LIMIT} custom slash skill`,
    `- Custom API Tools & Webhooks: disabled (${free.customToolsLimit})`,
    `- Paid x402 Skills Platform Fee: ${(free.x402PlatformFeeBps / 100).toFixed(0)}%`,
    `- Includes: Base PublicResolver storage (\`xyz.basetree.*\`), \`agent.json\`, \`llms.txt\`, read-only MCP, any-token EVM/Solana/Bitcoin checkout cards`,
    ``,
    `## BaseTree Pro`,
    `- Price: $${PRO_MONTHLY_USDC} USDC / month | $${PRO_ANNUAL_USDC} USDC / year (Save 27%, paid on Base Mainnet)`,
    `- Basename Registration Fee Markup: ${pro.basenameMarkupBps}%`,
    `- Visitor AI Chat Allowance: ${PRO_MONTHLY_CHAT_LIMIT.toLocaleString("en-US")} messages / month per Basename`,
    `- Studio AI Copilot Allowance: ${PRO_COPILOT_LIMIT} drafting sessions / month`,
    `- Custom Agent Skills: up to ${PRO_CUSTOM_SKILLS_LIMIT} custom slash skills`,
    `- Custom API / Webhook Tools: up to ${pro.customToolsLimit} read-only HTTPS tools`,
    `- Deal Desk Custom Webhooks: enabled (Discord, Slack, JSON endpoints)`,
    `- Paid x402 Skills Platform Fee: ${(pro.x402PlatformFeeBps / 100).toFixed(0)}% (100% direct to creator wallet)`,
    ``,
    `## Links`,
    `- Claim a Basename: ${origin}/app`,
    `- Manage & Upgrade in Studio: ${origin}/names`,
    `- Root Agent Overview: ${origin}/llms.txt`,
  ].join("\n");
}

export interface FaqSchemaInput {
  q: string;
  aText: string;
}

export function buildHomeJsonLd(
  originInput = "https://basetree.app",
  faqs: readonly FaqSchemaInput[] = []
) {
  const origin = cleanOrigin(originInput);
  const graph: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "BaseTree",
      url: origin,
      logo: `${origin}/logos/logo.png`,
      sameAs: [
        "https://x.com/BaseTree_app",
        "https://github.com/sam-shariat/basetree-app",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "BaseTree",
      applicationCategory: "WebApplication",
      operatingSystem: "Web",
      url: origin,
      description:
        "On-chain AI profile studio for Base domains (.base.eth) with A2A Agent Cards, MCP endpoints, multichain checkout, and Base USDC Pro subscriptions.",
      offers: [
        {
          "@type": "Offer",
          name: "BaseTree Free",
          price: "0",
          priceCurrency: "USD",
        },
        {
          "@type": "Offer",
          name: "BaseTree Pro Monthly",
          price: PRO_MONTHLY_USDC,
          priceCurrency: "USD",
        },
        {
          "@type": "Offer",
          name: "BaseTree Pro Annual",
          price: PRO_ANNUAL_USDC,
          priceCurrency: "USD",
        },
      ],
    },
  ];

  if (faqs.length > 0) {
    graph.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.aText,
        },
      })),
    });
  }

  return graph;
}

export function buildProfileJsonLd(input: {
  origin?: string;
  domainName: string;
  displayName?: string;
  bio?: string;
  avatar?: string;
  socials?: Record<string, string>;
  skills?: string;
}) {
  const origin = cleanOrigin(input.origin || "https://basetree.app");
  const profileUrl = `${origin}/${encodeURIComponent(input.domainName)}`;
  const sameAs = Object.entries(input.socials || {})
    .map(([k, v]) => buildSocialProfileUrl(k, String(v || "")))
    .filter((u): u is string => Boolean(u && /^https:\/\//i.test(u)));

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: profileUrl,
    mainEntity: {
      "@type": "Person",
      name: input.displayName || input.domainName,
      alternateName: input.domainName,
      ...(input.bio ? { description: input.bio } : {}),
      ...(input.avatar && /^https:\/\//i.test(input.avatar)
        ? { image: input.avatar }
        : {}),
      url: profileUrl,
      ...(sameAs.length > 0 ? { sameAs } : {}),
      ...(input.skills ? { knowsAbout: input.skills.split(",").map((s) => s.trim()).filter(Boolean) } : {}),
    },
  };
}
