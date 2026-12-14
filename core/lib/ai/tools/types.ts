import type { BasenameAiConfig } from "../config";

export type ToolAuthority = "read" | "compose_no_write" | "client_action";

export type BuiltinToolName =
  | "query_wallet_transactions"
  | "query_recent_activity"
  | "query_wallet_balances"
  | "query_wallet_nfts"
  | "query_token_price"
  | "lookup_basename"
  | "check_basename_availability"
  | "query_onchain_score"
  | "web_search"
  | "read_profile_link"
  | "prepare_payment"
  | "prepare_swap_payment"
  | "prepare_intro_request"
  | "show_profile_blocks"
  | "list_profile_blocks"
  | "read_profile_block";

export const BUILTIN_TOOL_AUTHORITY: Record<BuiltinToolName, ToolAuthority> = {
  query_wallet_transactions: "read",
  query_recent_activity: "read",
  query_wallet_balances: "read",
  query_wallet_nfts: "read",
  query_token_price: "read",
  lookup_basename: "read",
  check_basename_availability: "read",
  query_onchain_score: "read",
  web_search: "read",
  read_profile_link: "read",
  prepare_payment: "client_action",
  prepare_swap_payment: "client_action",
  prepare_intro_request: "client_action",
  show_profile_blocks: "client_action",
  list_profile_blocks: "read",
  read_profile_block: "read",
};

export interface JsonSchemaProperty {
  type: "string" | "number" | "boolean" | "array" | "object";
  description?: string;
  enum?: string[];
  items?: JsonSchemaProperty;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface ToolJsonSchema {
  type: "object";
  properties: Record<string, JsonSchemaProperty>;
  required?: string[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  authority: ToolAuthority;
  parameters: ToolJsonSchema;
}

export interface WebCitation {
  title: string;
  url: string;
}

export interface TxCardItem {
  hash: string;
  timestamp: number;
  direction: "in" | "out" | "self";
  value: string;
  asset: string;
  counterparty: string;
  method?: string;
  chainName?: string;
  chainColor?: string;
  explorerUrl: string;
}

export interface SocialPostCardItem {
  platform: "x" | "farcaster" | "web";
  author: string;
  text: string;
  date?: string;
  url: string;
  likes?: number;
  reposts?: number;
}

export interface GithubEventCardItem {
  type: string;
  repo: string;
  summary: string;
  date?: string;
  url: string;
}

export interface BalanceCardItem {
  chainId: number;
  chainName: string;
  accentColor: string;
  nativeSymbol: string;
  nativeBalance: string;
  usdcBalance: string;
}

export interface NftCardItem {
  name: string;
  collection: string;
  imageUrl: string;
  tokenId: string;
  contractAddress: string;
  explorerUrl: string;
}

export interface PortfolioTokenCardItem {
  symbol: string;
  chainName: string;
  chainColor: string;
  amount: string;
  valueUsd: number;
  logoUrl?: string;
}

export interface PortfolioDefiCardItem {
  protocol: string;
  positionType: string;
  chainName: string;
  chainColor: string;
  tokensLabel: string;
  valueUsd: number;
}

export type ToolCardPayload =
  | {
      kind: "payment";
      recipient: string;
      recipientSolana?: string;
      recipientBitcoin?: string;
      recipientLabel?: string;
      chainId?: number;
      chainKey?: string;
      token?: string;
      tokenAddress?: string;
      tokenDecimals?: number;
      tokenIsNative?: boolean;
      amount?: string;
      memo?: string;
    }
  | {
      kind: "activity";
      freshness?: {
        days: number;
        checkedAt: string;
        address?: string;
        coverage: Array<{ source: string; status: 'recent' | 'none' | 'unavailable' | 'not_connected' }>;
        chainsUnavailable: string[];
        socialFallback?: boolean;
        socialFallbackSources?: string[];
      };
      domain: string;
      xHandle?: string;
      farcasterHandle?: string;
      githubHandle?: string;
      chainsScanned: string[];
      onchain: TxCardItem[];
      social: SocialPostCardItem[];
      github: GithubEventCardItem[];
    }
  | {
      kind: "transactions";
      chain: string;
      address: string;
      items: TxCardItem[];
    }
  | {
      kind: "balances";
      address: string;
      items: BalanceCardItem[];
    }
  | {
      kind: "portfolio";
      address: string;
      totalNetUsd: number;
      walletUsd: number;
      defiUsd: number;
      chainsActive: number;
      tokens: PortfolioTokenCardItem[];
      defi: PortfolioDefiCardItem[];
    }
  | {
      kind: "token_price";
      symbol: string;
      name: string;
      priceUsd: number;
      change24h?: number | null;
      marketCapUsd?: number | null;
      source: string;
    }
  | {
      kind: "nfts";
      chain: string;
      address: string;
      items: NftCardItem[];
    }
  | {
      kind: "links";
      domain: string;
      links: Array<{ title: string; url?: string; type: string }>;
      socials: Array<{ key: string; platform: string; value: string; url?: string }>;
    }
  | {
      kind: "basename";
      name: string;
      display?: string;
      bio?: string;
      avatar?: string;
      resolvedAddress?: string | null;
      owner?: string | null;
      socialsCount: number;
      linksCount: number;
    }
  | {
      kind: "swap_payment";
      recipient: string;
      recipientLabel?: string;
      fromChain: string;
      fromToken: string;
      fromTokenAddress: string;
      fromTokenDecimals: number;
      fromTokenIsNative: boolean;
      toChain: string;
      toToken: string;
      toTokenAddress: string;
      toTokenDecimals: number;
      toTokenIsNative: boolean;
      amount: string;
      amountMode: "to" | "from";
      memo?: string;
    }
  | {
      kind: "basename_availability";
      label: string;
      fullName: string;
      available: boolean;
      years: number;
      durationSeconds: string;
      priceWei: string;
      priceEth: string;
      priceUsd: number | null;
      ethUsdPrice: number | null;
    }
  | {
      kind: "x402_unlock";
      basename: string;
      skillId: string;
      skillCommand: string;
      skillLabel: string;
      skillSummary?: string;
      amountUsdc: string;
      amountAtomic: string;
      payTo: string;
      asset: string;
      chainId: 8453;
      promptText: string;
      verificationError?: string;
    }
  | {
      kind: "deal_brief";
      basename: string;
      recipient: string;
      category: string;
      summary: string;
      budget: string;
      timeline: string;
      contact: string;
      senderName?: string;
      categories: string[];
      introFeeUsdc?: string;
      minBudgetUsd?: number;
    };

export interface ResolvedProfileSnapshot {
  isDraftPreview?: boolean;
  domainName: string;
  displayName: string;
  subtitle: string;
  bio: string;
  skills: string;
  notice: string;
  avatar: string;
  resolvedAddress: string | null;
  registryOwner: string | null;
  wallets?: {
    evm?: string;
    solana?: string;
    bitcoin?: string;
  };
  socials: Record<string, string>;
  links: Array<{
    id?: string;
    hidden?: boolean;
    agentKnowledge?: boolean;
    type: string;
    title: string;
    url?: string;
    content?: string;
    styles?: Record<string, any>;
  }>;
  aiConfig: BasenameAiConfig;
}

export interface ToolExecutionResult {
  ok: boolean;
  /** Compact human-readable trace label shown in the chat step receipt */
  traceSummary: string;
  /** Payload returned to the LLM as the tool result */
  llmOutput: string;
  /** Optional rich interactive card rendered inline in the chat bubble */
  card?: ToolCardPayload;
  /** Optional web citations rendered underneath the assistant message */
  citations?: WebCitation[];
}
