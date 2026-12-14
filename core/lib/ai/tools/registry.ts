import { runBlockKnowledge } from "../blockKnowledge";
import type { BasenameAiConfig } from "../config";
import {
  runCheckBasenameAvailability,
  runLookupBasename,
  runPrepareIntroRequest,
  runPreparePayment,
  runPrepareSwapPayment,
  runQueryOnChainScore,
  runQueryTokenPrice,
  runQueryWalletBalances,
  runQueryWalletNfts,
  runQueryWalletTransactions,
  runReadProfileLink,
  runShowProfileBlocks,
  runWebSearch,
} from "./builtin";
import { runCustomWebhookTool } from "./customWebhook";
import { runQueryRecentActivity } from "../activity";
import {
  BUILTIN_TOOL_AUTHORITY,
  BuiltinToolName,
  ResolvedProfileSnapshot,
  ToolDefinition,
  ToolExecutionResult,
} from "./types";

const BUILTIN_TOOL_DEFINITIONS: Record<BuiltinToolName, ToolDefinition> = {
  list_profile_blocks: { name: "list_profile_blocks", authority: "read", description: "List the published page content this assistant may use. Returns stable IDs and source citations.", parameters: { type: "object", properties: {} } },
  read_profile_block: { name: "read_profile_block", authority: "read", description: "Read a published page content block by exact ID and cite it. Hidden/excluded content is unavailable. PDFs are link-only; do not claim to have read a PDF.", parameters: { type: "object", properties: { blockId: { type: "string", description: "Block ID from list_profile_blocks" } }, required: ["blockId"] } },
  query_wallet_transactions: {
    name: "query_wallet_transactions",
    authority: BUILTIN_TOOL_AUTHORITY.query_wallet_transactions,
    description:
      "Fetch recent on-chain transactions and ERC-20 token transfers across Base, Ethereum, Arbitrum, Optimism, and Polygon (or a single chain) for this Basename's wallet. Renders a transactions card in chat.",
    parameters: {
      type: "object",
      properties: {
        address: {
          type: "string",
          description: "Optional 0x wallet address. Defaults to this Basename's wallet.",
        },
        chain: {
          type: "string",
          enum: ["all", "base", "ethereum", "arbitrum", "optimism", "polygon"],
          description: "Blockchain network to query, or 'all' to scan all 5 EVM chains in parallel. Default: all.",
        },
        kind: {
          type: "string",
          enum: ["all", "native", "erc20"],
          description: "Transaction type filter. Default: all.",
        },
        limit: {
          type: "number",
          description: "Number of recent transactions to fetch (1-15). Default: 10.",
        },
      },
    },
  },
  query_recent_activity: {
    name: "query_recent_activity",
    authority: BUILTIN_TOOL_AUTHORITY.query_recent_activity,
    description:
      "Check date-verified public activity in the past 30 days (or days: 1–90), newest first: X, Farcaster, GitHub and supported EVM explorers. Reports unavailable sources and incomplete chain coverage. Empty results do not prove inactivity. Renders an Activity Digest card.",
    parameters: {
      type: "object",
      properties: {
        days: { type: "number", description: "Lookback window in days; default 30." },
        address: {
          type: "string",
          description: "Optional 0x EVM address override.",
        },
        xHandle: {
          type: "string",
          description: "Optional X/Twitter handle override.",
        },
        farcasterHandle: {
          type: "string",
          description: "Optional Farcaster handle override.",
        },
        githubHandle: {
          type: "string",
          description: "Optional GitHub handle override.",
        },
      },
    },
  },
  query_wallet_balances: {
    name: "query_wallet_balances",
    authority: BUILTIN_TOOL_AUTHORITY.query_wallet_balances,
    description:
      "Fetch the complete live multichain EVM portfolio (wallet tokens + DeFi protocol positions + USD net worth) exclusively from DeBank for this Basename's wallet (or a specified EVM address). Renders an inline DeBank Portfolio card in chat.",
    parameters: {
      type: "object",
      properties: {
        address: {
          type: "string",
          description: "Optional 0x wallet address. Defaults to this Basename's wallet.",
        },
      },
    },
  },
  query_token_price: {
    name: "query_token_price",
    authority: BUILTIN_TOOL_AUTHORITY.query_token_price,
    description:
      "Get the live USD spot price, 24h change, and market cap for any crypto token (e.g. ETH, BTC, SOL, AERO, DEGEN, BRETT, VIRTUAL, USDC). Renders a Token Price card in chat.",
    parameters: {
      type: "object",
      properties: {
        token: {
          type: "string",
          description: "Token ticker or name (e.g. ETH, AERO, DEGEN).",
        },
      },
      required: ["token"],
    },
  },
  query_wallet_nfts: {
    name: "query_wallet_nfts",
    authority: BUILTIN_TOOL_AUTHORITY.query_wallet_nfts,
    description:
      "List NFTs and Basenames owned by this wallet on Base, Ethereum, Polygon, Arbitrum, or Optimism. Renders an inline NFT gallery card in chat.",
    parameters: {
      type: "object",
      properties: {
        address: {
          type: "string",
          description: "Optional 0x address. Defaults to this Basename's wallet.",
        },
        chain: {
          type: "string",
          enum: ["base", "ethereum", "polygon", "arbitrum", "optimism"],
          description: "Network to inspect. Default: base.",
        },
        limit: {
          type: "number",
          description: "Maximum NFTs to return (1-16). Default: 8.",
        },
      },
    },
  },
  lookup_basename: {
    name: "lookup_basename",
    authority: BUILTIN_TOOL_AUTHORITY.lookup_basename,
    description:
      "Resolve any .base.eth Basename directly from Base L2Resolver (bio, owner, resolved address, socials, links). Renders a Basename profile card in chat.",
    parameters: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "The .base.eth Basename to look up, e.g. jesse.base.eth.",
        },
      },
      required: ["name"],
    },
  },
  check_basename_availability: {
    name: "check_basename_availability",
    authority: BUILTIN_TOOL_AUTHORITY.check_basename_availability,
    description:
      "Check live Base Mainnet registration availability and exact ETH/USD cost (0% BaseTree fee) for any .base.eth Basename, and render an inline Claim & Register Basename card directly in chat.",
    parameters: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Basename label or full name to check, e.g. 'alice' or 'alice.base.eth'.",
        },
        years: {
          type: "number",
          description: "Registration duration in years (1-5). Default: 1.",
        },
      },
      required: ["name"],
    },
  },
  query_onchain_score: {
    name: "query_onchain_score",
    authority: BUILTIN_TOOL_AUTHORITY.query_onchain_score,
    description:
      "Check wallet age and historical transaction footprint on Base and Ethereum.",
    parameters: {
      type: "object",
      properties: {
        address: {
          type: "string",
          description: "Optional 0x address. Defaults to this Basename's wallet.",
        },
      },
    },
  },
  web_search: {
    name: "web_search",
    authority: BUILTIN_TOOL_AUTHORITY.web_search,
    description:
      "Search the live web for recent news, projects, GitHub repos, talks, or background info about this builder, their links, or any Base/crypto topic. Returns cited sources.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Clear web search query.",
        },
      },
      required: ["query"],
    },
  },
  read_profile_link: {
    name: "read_profile_link",
    authority: BUILTIN_TOOL_AUTHORITY.read_profile_link,
    description:
      "Read and extract text from a public HTTPS URL (such as a project website or link listed on this Basename's profile).",
    parameters: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The public https:// URL to read.",
        },
      },
      required: ["url"],
    },
  },
  prepare_payment: {
    name: "prepare_payment",
    authority: BUILTIN_TOOL_AUTHORITY.prepare_payment,
    description:
      "Render an interactive multichain payment or tip card inside chat for paying this Basename in ANY token (USDC, USDT, ETH, DEGEN, AERO, cbBTC, SOL, JUP, BTC, or any 0x contract address) across Base, Ethereum, Arbitrum, Optimism, Polygon, Solana, and Bitcoin. Defaults to USDC on Base.",
    parameters: {
      type: "object",
      properties: {
        amount: {
          type: "string",
          description: "Suggested amount, e.g. '10' for 10 USDT/USDC, '0.01' for ETH, or '0.5' for SOL.",
        },
        token: {
          type: "string",
          description: "Any token symbol or contract address (e.g. 'USDC', 'USDT', 'ETH', 'DEGEN', 'AERO', 'cbBTC', 'SOL', 'JUP', 'BTC'). Default: USDC.",
        },
        chain: {
          type: "string",
          enum: ["base", "ethereum", "arbitrum", "optimism", "polygon", "solana", "bitcoin"],
          description: "Target blockchain network. Default: base.",
        },
        memo: {
          type: "string",
          description: "Optional short thank-you note or payment memo.",
        },
      },
    },
  },
  prepare_swap_payment: {
    name: "prepare_swap_payment",
    authority: BUILTIN_TOOL_AUTHORITY.prepare_swap_payment,
    description:
      "Render an interactive Swap & Pay card powered by LI.FI when the user wants to pay this Basename using a DIFFERENT source token or chain (e.g., 'Swap ETH to pay 10 USDC on Base', 'Pay 25 USDC using DEGEN', or 'Bridge ETH from Arbitrum to pay USDC on Base'). Delivers output directly to the Basename owner in one tx.",
    parameters: {
      type: "object",
      properties: {
        fromToken: {
          type: "string",
          description: "Token the sender is paying with (e.g. 'ETH', 'DEGEN', 'AERO', 'cbBTC', 'USDT'). Default: ETH.",
        },
        fromChain: {
          type: "string",
          enum: ["base", "ethereum", "arbitrum", "optimism", "polygon"],
          description: "Source EVM chain the sender holds the token on. Default: base.",
        },
        toToken: {
          type: "string",
          description: "Token delivered to the Basename owner (e.g. 'USDC', 'ETH'). Default: USDC.",
        },
        toChain: {
          type: "string",
          enum: ["base", "ethereum", "arbitrum", "optimism", "polygon"],
          description: "Destination EVM chain for the recipient. Default: base.",
        },
        amount: {
          type: "string",
          description: "Amount (recipient target when amountMode='to', or spend amount when amountMode='from'). Default: '10'.",
        },
        amountMode: {
          type: "string",
          enum: ["to", "from"],
          description: "'to' means pay exact recipient output (e.g. 10 USDC); 'from' means spend exact input (e.g. 0.01 ETH). Default: to.",
        },
        memo: {
          type: "string",
          description: "Optional short note or payment memo.",
        },
      },
    },
  },
  show_profile_blocks: {
    name: "show_profile_blocks",
    authority: BUILTIN_TOOL_AUTHORITY.show_profile_blocks,
    description:
      "Display a clean interactive card of this Basename's links, blocks, and social profiles directly inside the chat.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  prepare_intro_request: {
    name: "prepare_intro_request",
    authority: BUILTIN_TOOL_AUTHORITY.prepare_intro_request,
    description:
      "Prepare a structured Verified Deal Brief / Intro Request card in chat when a visitor wants to hire, collaborate with, sponsor, invite to speak, or send a formal business inquiry to this Basename owner. Collect category, scope summary, budget, timeline, and contact handle.",
    parameters: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description: "Inquiry type (e.g. Advisory, Smart Contract Audits, Partnerships, Speaking, Hiring).",
        },
        summary: {
          type: "string",
          description: "Clear 1-3 sentence brief describing the scope or collaboration proposal.",
        },
        budget: {
          type: "string",
          description: "Proposed budget or compensation (e.g. '$3,000 USDC', 'Advisor equity', 'TBD').",
        },
        timeline: {
          type: "string",
          description: "Target timeline (e.g. 'Next 2 weeks', 'Q1 2027', 'Flexible').",
        },
        contact: {
          type: "string",
          description: "Visitor's reply handle (Telegram, X, email, or Farcaster).",
        },
        senderName: {
          type: "string",
          description: "Optional name or organization of the visitor.",
        },
      },
      required: ["summary"],
    },
  },
};

export { TOOL_TRACE_LABELS } from "./labels";

/**
 * Builds the active tool definitions for a given Basename's AI configuration
 * (built-in toggles + owner custom webhook tools).
 */
export function buildActiveToolDefinitions(
  aiConfig: BasenameAiConfig
): ToolDefinition[] {
  const tools: ToolDefinition[] = [];
  const enabled = aiConfig.enabledTools;

  if (enabled.query_wallet_transactions) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.query_wallet_transactions);
    tools.push(BUILTIN_TOOL_DEFINITIONS.query_onchain_score);
  }
  if (enabled.query_wallet_transactions || enabled.web_search) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.query_recent_activity);
  }
  if (enabled.query_wallet_balances) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.query_wallet_balances);
    tools.push(BUILTIN_TOOL_DEFINITIONS.query_token_price);
  }
  if (enabled.query_wallet_nfts) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.query_wallet_nfts);
  }
  if (enabled.lookup_basename) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.lookup_basename);
    tools.push(BUILTIN_TOOL_DEFINITIONS.check_basename_availability);
  }
  if (enabled.web_search) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.web_search);
  }
  if (enabled.read_profile_link) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.read_profile_link);
  }
  if (enabled.prepare_payment) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.prepare_payment);
    tools.push(BUILTIN_TOOL_DEFINITIONS.prepare_swap_payment);
  }
  if (enabled.show_profile_blocks) {
    tools.push(BUILTIN_TOOL_DEFINITIONS.list_profile_blocks, BUILTIN_TOOL_DEFINITIONS.read_profile_block);
    tools.push(BUILTIN_TOOL_DEFINITIONS.show_profile_blocks);
  }
  tools.push(BUILTIN_TOOL_DEFINITIONS.prepare_intro_request);

  for (const custom of aiConfig.customTools || []) {
    const properties: ToolDefinition["parameters"]["properties"] = {};
    const required: string[] = [];
    for (const p of custom.params || []) {
      properties[p.name] = {
        type: "string",
        description: p.description || p.name,
      };
      if (p.required) required.push(p.name);
    }
    tools.push({
      name: custom.name,
      authority: "read",
      description: `${custom.description || `Query ${custom.name}`} (Owner custom read-only API tool)`,
      parameters: {
        type: "object",
        properties,
        ...(required.length > 0 ? { required } : {}),
      },
    });
  }

  return tools;
}

/**
 * Authority-checked, repeat-guarded tool executor (Setova pattern).
 */
export async function executeToolSafely(
  name: string,
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot,
  seenCalls: Set<string>
): Promise<ToolExecutionResult> {
  const sig = `${name}:${JSON.stringify(args || {})}`;
  if (seenCalls.has(sig)) {
    return {
      ok: false,
      traceSummary: `Skipped duplicate ${name}`,
      llmOutput: JSON.stringify({
        error: "repeat_guard_blocked",
        note: "This exact tool call already ran in this turn. Use the previous result to answer the user.",
      }),
    };
  }
  seenCalls.add(sig);

  const enabled = profile.aiConfig.enabledTools;

  switch (name) {
    case "list_profile_blocks":
    case "read_profile_block":
      if (!enabled.show_profile_blocks) break;
      return runBlockKnowledge(name, args, profile);
    case "query_wallet_transactions":
      if (!enabled.query_wallet_transactions) break;
      return runQueryWalletTransactions(args, profile);
    case "query_recent_activity":
      if (!enabled.query_wallet_transactions && !enabled.web_search) break;
      return runQueryRecentActivity(args, profile);
    case "query_onchain_score":
      if (!enabled.query_wallet_transactions) break;
      return runQueryOnChainScore(args, profile);
    case "query_wallet_balances":
      if (!enabled.query_wallet_balances) break;
      return runQueryWalletBalances(args, profile);
    case "query_token_price":
      if (!enabled.query_wallet_balances) break;
      return runQueryTokenPrice(args);
    case "query_wallet_nfts":
      if (!enabled.query_wallet_nfts) break;
      return runQueryWalletNfts(args, profile);
    case "lookup_basename":
      if (!enabled.lookup_basename) break;
      return runLookupBasename(args);
    case "check_basename_availability":
      if (!enabled.lookup_basename) break;
      return runCheckBasenameAvailability(args);
    case "web_search":
      if (!enabled.web_search) break;
      return runWebSearch(args);
    case "read_profile_link":
      if (!enabled.read_profile_link) break;
      return runReadProfileLink(args);
    case "prepare_payment":
      if (!enabled.prepare_payment) break;
      return runPreparePayment(args, profile);
    case "prepare_swap_payment":
      if (!enabled.prepare_payment) break;
      return runPrepareSwapPayment(args, profile);
    case "show_profile_blocks":
      if (!enabled.show_profile_blocks) break;
      return runShowProfileBlocks(profile);
    case "prepare_intro_request":
      return runPrepareIntroRequest(args, profile);
    default: {
      const custom = (profile.aiConfig.customTools || []).find(
        (t) => t.name === name
      );
      if (custom) {
        return runCustomWebhookTool(custom, args);
      }
    }
  }

  return {
    ok: false,
    traceSummary: `Tool ${name} unavailable`,
    llmOutput: JSON.stringify({
      error: `Tool "${name}" is disabled or not registered for this Basename.`,
    }),
  };
}
