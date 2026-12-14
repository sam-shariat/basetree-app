import { knowledgeBlocks } from "../blocks/knowledge.ts";
import type { ResolvedProfileSnapshot } from "./tools/types.ts";
import { buildSkillsForProfile } from "./skills/catalog.ts";
import { buildSocialProfileUrl, formatSocialDisplayValue } from "../socials.ts";

function cleanOrigin(rawOrigin?: string): string {
  return (rawOrigin || process.env.NEXT_PUBLIC_SITE_URL || "https://basetree.app")
    .trim()
    .replace(/\/+$/, "");
}

function sanitizeLine(raw?: string | null): string {
  if (!raw) return "";
  return String(raw).replace(/\r?\n+/g, " ").trim();
}

export function buildBasenameLlmsTxt(
  profile: ResolvedProfileSnapshot,
  siteOrigin?: string
): string {
  const origin = cleanOrigin(siteOrigin);
  const encodedName = encodeURIComponent(profile.domainName);
  const display = sanitizeLine(profile.displayName) || profile.domainName;
  const subtitle = sanitizeLine(profile.subtitle);
  const bio = sanitizeLine(profile.bio);
  const skillsTags = sanitizeLine(profile.skills);

  const lines: string[] = [];
  lines.push(`# ${display} (${profile.domainName})`);
  lines.push("");

  if (bio) {
    lines.push(`> ${bio}`);
    lines.push("");
  } else {
    lines.push(
      `> Verified on-chain Basename profile on Base (${profile.domainName}).`
    );
    lines.push("");
  }

  lines.push("## Identity");
  lines.push(`- Basename: ${profile.domainName}`);
  lines.push(`- Profile URL: ${origin}/${encodedName}`);
  if (subtitle) lines.push(`- Role / Location: ${subtitle}`);
  if (skillsTags) lines.push(`- Skills: ${skillsTags}`);
  if (profile.resolvedAddress) {
    lines.push(`- Base / EVM Address: ${profile.resolvedAddress}`);
  }
  if (
    profile.registryOwner &&
    profile.registryOwner.toLowerCase() !==
      profile.resolvedAddress?.toLowerCase()
  ) {
    lines.push(`- Basename Owner: ${profile.registryOwner}`);
  }
  lines.push("");

  const evmWallet = profile.wallets?.evm || profile.resolvedAddress;
  const solWallet = profile.wallets?.solana;
  const btcWallet = profile.wallets?.bitcoin;
  if (evmWallet || solWallet || btcWallet) {
    lines.push("## Receiving Wallets");
    if (evmWallet) lines.push(`- EVM (Base / Ethereum / L2s): ${evmWallet}`);
    if (solWallet) lines.push(`- Solana: ${solWallet}`);
    if (btcWallet) lines.push(`- Bitcoin: ${btcWallet}`);
    lines.push("");
  }

  const socialEntries = Object.entries(profile.socials || {}).filter(
    ([, val]) => Boolean(val && String(val).trim())
  );
  if (socialEntries.length > 0) {
    lines.push("## Verified Socials");
    for (const [key, val] of socialEntries) {
      const handle = formatSocialDisplayValue(val);
      const url = buildSocialProfileUrl(key, val);
      if (url) {
        lines.push(`- ${key}: [${handle}](${url})`);
      } else {
        lines.push(`- ${key}: ${handle}`);
      }
    }
    lines.push("");
  }

  const validLinks = knowledgeBlocks(profile.links || []).filter((l) => l && (l.title || l.url));
  if (validLinks.length > 0) {
    lines.push("## Links & Blocks");
    for (const link of validLinks.slice(0, 25)) {
      const title = sanitizeLine(link.title || link.type || "Link");
      const url = sanitizeLine(link.url);
      if (url && /^https?:\/\//i.test(url)) {
        lines.push(`- [${title}](${url}) (${sanitizeLine(link.type || "link")})`);
      } else if (url) {
        lines.push(`- ${title}: ${url}`);
      } else {
        lines.push(`- ${title} (${sanitizeLine(link.type || "block")})`);
      }
    }
    lines.push("");
  }

  const agentSkills = buildSkillsForProfile(profile.aiConfig);
  if (agentSkills.length > 0) {
    lines.push("## Agent Skills");
    for (const skill of agentSkills) {
      lines.push(`- \`${skill.command}\` (${skill.label}): ${sanitizeLine(skill.summary)}`);
    }
    lines.push("");
  }

  lines.push("## Page content retrieval");
  lines.push("Use the read-only MCP tools list_profile_blocks and read_profile_block to retrieve published content with stable IDs and citations. PDF extraction is not available; document links remain accessible.");
  lines.push("");
  lines.push("## Machine-Readable Agent Endpoints");
  lines.push(`- A2A Agent Card: ${origin}/api/agent/${encodedName}/agent.json`);
  lines.push(`- Read-Only MCP Server (JSON-RPC 2.0): ${origin}/api/agent/${encodedName}/mcp`);
  lines.push(`- Interactive Chat API: ${origin}/api/ai/chat`);
  lines.push("");

  return lines.join("\n");
}
