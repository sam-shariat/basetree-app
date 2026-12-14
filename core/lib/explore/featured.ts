import type { ResolvedProfileSnapshot } from "../ai/tools/types.ts";

export interface FeaturedBasenameSpec {
  domainName: string;
  tagline: string;
  category: string;
}

export interface ExploreAgentCard {
  domainName: string;
  displayName: string;
  bio: string;
  avatar: string;
  category: string;
  skills: string[];
  hasAgent: boolean;
  hasDealDesk: boolean;
  paidSkillsCount: number;
}

export const FEATURED_BASENAMES: FeaturedBasenameSpec[] = [
  {
    domainName: "0xsamy.base.eth",
    category: "Builder & Founder",
    tagline: "Software Engineer building BaseTree & Setova on Base.",
  },
  {
    domainName: "basetree.base.eth",
    category: "Official Studio",
    tagline: "BaseTree's flagship on-chain Basename & live visitor AI console.",
  },
  {
    domainName: "jesse.base.eth",
    category: "Ecosystem",
    tagline: "Building Base to bring the world onchain.",
  },
  {
    domainName: "base.base.eth",
    category: "Network",
    tagline: "Ethereum L2 built by Coinbase for onchain builders.",
  },
  {
    domainName: "brian.base.eth",
    category: "Founder",
    tagline: "Coinbase CEO Basename identity on Base Mainnet.",
  },
  {
    domainName: "pollak.base.eth",
    category: "Builder",
    tagline: "Base Ecosystem Basename on Base L2.",
  },
];

export function snapshotToExploreCard(
  spec: FeaturedBasenameSpec,
  snapshot: ResolvedProfileSnapshot | null
): ExploreAgentCard {
  const fallbackName = spec.domainName.replace(/\.base\.eth$/i, "");
  const displayName = snapshot?.displayName?.trim() || fallbackName;
  const bio = snapshot?.bio?.trim() || spec.tagline;
  const skills = (snapshot?.skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  const customSkills = snapshot?.aiConfig?.customSkills || [];
  const paidSkillsCount = customSkills.filter(
    (s) => s.x402Enabled && s.priceUsdc
  ).length;

  return {
    domainName: spec.domainName,
    displayName,
    bio,
    avatar: snapshot?.avatar || "/logos/logo.png",
    category: spec.category,
    skills,
    hasAgent: snapshot?.aiConfig?.enabled !== false,
    hasDealDesk: Boolean(snapshot?.aiConfig?.dealDesk?.enabled),
    paidSkillsCount,
  };
}
