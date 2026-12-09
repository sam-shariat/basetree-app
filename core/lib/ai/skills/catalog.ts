import type { BasenameAiConfig, OwnerSkillDef } from "../config";

export type ChatSkillCategory = "identity" | "onchain" | "web" | "action" | "custom";

export interface ChatSkillItem {
  id: string;
  command: string;
  label: string;
  category: ChatSkillCategory;
  summary: string;
  instructions: string;
  promptTemplate: string;
  needsInput: boolean;
  placeholder?: string;
  requiredTool?: keyof BasenameAiConfig["enabledTools"];
  isCustom?: boolean;
  /** Optional x402 Base USDC monetization metadata */
  x402Enabled?: boolean;
  priceUsdc?: string;
}

export const BUILTIN_CHAT_SKILLS: readonly ChatSkillItem[] = [
  {
    id: "profile-intro",
    command: "/intro",
    label: "Profile Brief",
    category: "identity",
    summary: "Who this Basename is, what they build, and their main links & socials.",
    instructions:
      "Give a crisp, well-structured brief on this Basename (bio, skills, focus). Call show_profile_blocks so the visitor gets clickable links and socials inline.",
    promptTemplate: "Give me a quick overview of this profile and show their links & socials.",
    needsInput: false,
    requiredTool: "show_profile_blocks",
  },
  {
    id: "recent-activity",
    command: "/activity",
    label: "Recent Activity Digest",
    category: "identity",
    summary: "Scan recent X posts, Farcaster casts, GitHub commits, and 5-chain on-chain txs.",
    instructions:
      "Call query_recent_activity immediately and synthesize what this person has been working on across X/Farcaster, GitHub, and multichain on-chain activity.",
    promptTemplate: "What has this builder been doing recently across socials, GitHub, and on-chain?",
    needsInput: false,
    requiredTool: "query_wallet_transactions",
  },
  {
    id: "recent-txs",
    command: "/txs",
    label: "Multichain Transactions",
    category: "onchain",
    summary: "Inspect recent transactions across Base, Ethereum, Arbitrum, Optimism, and Polygon.",
    instructions:
      "Call query_wallet_transactions (chain: all) and explain what this wallet has been doing across chains in plain English.",
    promptTemplate: "Check recent multichain on-chain transactions for this wallet and summarize what they have been doing.",
    needsInput: false,
    requiredTool: "query_wallet_transactions",
  },
  {
    id: "multichain-balances",
    command: "/holdings",
    label: "DeBank Portfolio",
    category: "onchain",
    summary: "Full EVM portfolio from DeBank: net worth, wallet tokens, and DeFi protocol positions.",
    instructions:
      "Call query_wallet_balances (powered by DeBank) and summarize total net worth, top wallet tokens, and DeFi protocol positions cleanly. Never report $0 if DeBank returns an error.",
    promptTemplate: "Show this wallet's full multichain DeBank portfolio (tokens and DeFi positions).",
    needsInput: false,
    requiredTool: "query_wallet_balances",
  },
  {
    id: "token-price",
    command: "/price",
    label: "Token Price",
    category: "onchain",
    summary: "Live USD spot price, 24h change, and market cap for any Base or crypto token.",
    instructions:
      "Call query_token_price for the requested token and summarize the current price and 24h move concisely.",
    promptTemplate: "Check the live price of ",
    needsInput: true,
    placeholder: "e.g. ETH, AERO, DEGEN, BTC",
    requiredTool: "query_wallet_balances",
  },
  {
    id: "nft-showcase",
    command: "/nfts",
    label: "NFTs & Basenames",
    category: "onchain",
    summary: "Explore NFTs and .base.eth domains held by this wallet.",
    instructions:
      "Call query_wallet_nfts on Base and highlight notable NFTs, collections, and Basenames held by this address.",
    promptTemplate: "Show me the NFTs and Basenames held by this wallet on Base.",
    needsInput: false,
    requiredTool: "query_wallet_nfts",
  },
  {
    id: "web-research",
    command: "/research",
    label: "Web Research",
    category: "web",
    summary: "Search the live web for recent news, repos, talks, or background with citations.",
    instructions:
      "Call web_search with a focused query combining the Basename / display name and the user's question. Cite verified sources concisely.",
    promptTemplate: "Search the web for ",
    needsInput: true,
    placeholder: "topic, project, or recent news…",
    requiredTool: "web_search",
  },
  {
    id: "send-usdc",
    command: "/pay",
    label: "Send USDC / ETH",
    category: "action",
    summary: "Open an inline multichain USDC or ETH checkout card right in chat.",
    instructions:
      "Call prepare_payment (default USDC on Base, or using the amount/chain/token the visitor specified) so the interactive checkout card appears in chat.",
    promptTemplate: "Pay 10 USDC on Base",
    needsInput: true,
    placeholder: "e.g. 25 USDC on Base or 0.01 ETH",
    requiredTool: "prepare_payment",
  },
  {
    id: "deal-desk-intro",
    command: "/hire",
    label: "Send Deal Brief / Intro",
    category: "action",
    summary: "Submit a verified collaboration, audit, advisory, or hiring brief directly to this owner's Deal Desk.",
    instructions:
      "Ask for any missing scope/budget/contact details if none were provided, then call prepare_intro_request so the interactive Verified Deal Brief card appears in chat.",
    promptTemplate: "I'd like to collaborate / hire you for: ",
    needsInput: true,
    placeholder: "e.g. Smart contract audit, $3k USDC, Telegram @handle",
  },
];

/**
 * Curated 1-click skill templates owners can install in BaseTree Studio.
 */
export const OWNER_SKILL_TEMPLATES: readonly Omit<OwnerSkillDef, "id">[] = [
  {
    command: "/collab",
    label: "Collaborate / Hire Me",
    summary: "Share availability, collaboration scope, and how to reach out or book time.",
    instructions:
      "Answer visitor questions about working together, advisory, or collaborations. Highlight relevant skills, past work from the profile, and the best contact link or payment option.",
    promptTemplate: "How can I collaborate with or hire you?",
    needsInput: false,
  },
  {
    command: "/faq",
    label: "Project FAQ",
    summary: "Answer common questions about your flagship project, product, or community.",
    instructions:
      "Act as a concise product concierge. Use the profile links (call read_profile_link if helpful) and owner instructions to answer questions accurately without guessing.",
    promptTemplate: "Tell me about your main project and answer: ",
    needsInput: true,
    placeholder: "Ask a question about the project…",
  },
  {
    command: "/dossier",
    label: "Builder Dossier",
    summary: "Combine on-chain Base activity, NFTs, and live web mentions into one brief.",
    instructions:
      "Run query_wallet_transactions on Base and web_search for this builder's name/handle, then produce a crisp 3-part Builder Dossier: Identity, On-Chain Activity, and Public Footprint.",
    promptTemplate: "Build a full on-chain and web builder dossier for this Basename.",
    needsInput: false,
  },
  {
    command: "/sponsor",
    label: "Sponsor & Tipping",
    summary: "Explain sponsorship options and open a Base USDC checkout card.",
    instructions:
      "Explain how supporters or sponsors can back this creator, then call prepare_payment with USDC on Base so they can send support immediately.",
    promptTemplate: "How can I sponsor or tip you in USDC?",
    needsInput: false,
  },
  {
    command: "/compare",
    label: "Compare Basenames",
    summary: "Look up another .base.eth profile and compare identities side by side.",
    instructions:
      "Call lookup_basename on the requested .base.eth domain and compare their profile, skills, and links with the current Basename.",
    promptTemplate: "Compare this profile with ",
    needsInput: true,
    placeholder: "e.g. jesse.base.eth",
  },
];

/**
 * Merges enabled built-in skills with the Basename owner's custom skills.
 */
export function buildSkillsForProfile(aiConfig?: BasenameAiConfig | null): ChatSkillItem[] {
  const enabledTools = aiConfig?.enabledTools;

  const customItems: ChatSkillItem[] = (aiConfig?.customSkills || []).map((s) => ({
    id: s.id,
    command: s.command,
    label: s.label,
    category: "custom",
    summary: s.summary || "Custom skill configured by this Basename owner.",
    instructions: s.instructions,
    promptTemplate: s.promptTemplate,
    needsInput: Boolean(s.needsInput),
    placeholder: s.placeholder,
    isCustom: true,
    ...(s.x402Enabled && s.priceUsdc
      ? { x402Enabled: true, priceUsdc: s.priceUsdc }
      : {}),
  }));

  const builtinItems = BUILTIN_CHAT_SKILLS.filter((skill) => {
    if (!skill.requiredTool || !enabledTools) return true;
    return enabledTools[skill.requiredTool] !== false;
  });

  // Owner custom skills first so their tailored workflows stand out!
  return [...customItems, ...builtinItems];
}

export function filterSkills(
  skills: readonly ChatSkillItem[],
  query: string,
  category: "all" | ChatSkillCategory = "all"
): ChatSkillItem[] {
  const q = query.trim().toLowerCase().replace(/^\/+/, "");
  return skills.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return (
      item.command.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q)
    );
  });
}
