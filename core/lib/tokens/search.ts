import { isAddress } from "viem";

export type SupportedTokenChainKey =
  | "base"
  | "ethereum"
  | "arbitrum"
  | "optimism"
  | "polygon"
  | "solana"
  | "bitcoin";

export interface TokenSearchResult {
  symbol: string;
  name: string;
  address: string; // 0x0000...0000 for native EVM, So111... for native SOL, "native" for BTC
  decimals: number;
  chainKey: SupportedTokenChainKey;
  chainId?: number;
  isNative: boolean;
  logoUrl?: string;
  priceUsd?: number;
  source: "pinned" | "lifi" | "jupiter";
}

export const NATIVE_EVM_ADDRESS =
  "0x0000000000000000000000000000000000000000";
export const NATIVE_SOL_MINT =
  "So11111111111111111111111111111111111111112";

export const CHAIN_KEY_TO_EVM_ID: Record<string, number> = {
  base: 8453,
  ethereum: 1,
  eth: 1,
  arbitrum: 42161,
  arb: 42161,
  optimism: 10,
  op: 10,
  polygon: 137,
  pol: 137,
  matic: 137,
};

export const EVM_ID_TO_CHAIN_KEY: Record<number, SupportedTokenChainKey> = {
  8453: "base",
  1: "ethereum",
  42161: "arbitrum",
  10: "optimism",
  137: "polygon",
};

export function normalizeChainKey(raw?: string | number): SupportedTokenChainKey {
  if (typeof raw === "number") {
    return EVM_ID_TO_CHAIN_KEY[raw] || "base";
  }
  const key = String(raw || "base").trim().toLowerCase();
  if (key === "sol" || key === "solana") return "solana";
  if (key === "btc" || key === "bitcoin") return "bitcoin";
  if (key === "eth" || key === "ethereum" || key === "mainnet" || key === "1") return "ethereum";
  if (key === "arb" || key === "arbitrum" || key === "42161") return "arbitrum";
  if (key === "op" || key === "optimism" || key === "10") return "optimism";
  if (key === "pol" || key === "matic" || key === "polygon" || key === "137") return "polygon";
  return "base";
}

/**
 * Curated instant-hit verified tokens per chain so common tokens (USDC, USDT,
 * ETH, cbBTC, AERO, DEGEN, SOL, JUP, BONK, BTC) resolve in <1ms even if upstream
 * lists are cold or temporarily throttled.
 */
export const PINNED_TOKENS: Record<SupportedTokenChainKey, TokenSearchResult[]> = {
  base: [
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      decimals: 6,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "USDT",
      name: "Tether USD",
      address: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2",
      decimals: 6,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "ETH",
      name: "Ether",
      address: NATIVE_EVM_ADDRESS,
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: true,
      source: "pinned",
    },
    {
      symbol: "WETH",
      name: "Wrapped Ether",
      address: "0x4200000000000000000000000000000000000006",
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "cbBTC",
      name: "Coinbase Wrapped BTC",
      address: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
      decimals: 8,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "AERO",
      name: "Aerodrome Finance",
      address: "0x940181a94A35A4569E4529A3CDfB74e38FD98631",
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "DEGEN",
      name: "Degen",
      address: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed",
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "BRETT",
      name: "Brett",
      address: "0x532f27101965dd16442E59d40670FaF5eBB142E4",
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "VIRTUAL",
      name: "Virtual Protocol",
      address: "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b",
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "DAI",
      name: "Dai Stablecoin",
      address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
      decimals: 18,
      chainKey: "base",
      chainId: 8453,
      isNative: false,
      source: "pinned",
    },
  ],
  ethereum: [
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      decimals: 6,
      chainKey: "ethereum",
      chainId: 1,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "USDT",
      name: "Tether USD",
      address: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
      decimals: 6,
      chainKey: "ethereum",
      chainId: 1,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "ETH",
      name: "Ether",
      address: NATIVE_EVM_ADDRESS,
      decimals: 18,
      chainKey: "ethereum",
      chainId: 1,
      isNative: true,
      source: "pinned",
    },
    {
      symbol: "WETH",
      name: "Wrapped Ether",
      address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
      decimals: 18,
      chainKey: "ethereum",
      chainId: 1,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "WBTC",
      name: "Wrapped Bitcoin",
      address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
      decimals: 8,
      chainKey: "ethereum",
      chainId: 1,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "DAI",
      name: "Dai Stablecoin",
      address: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
      decimals: 18,
      chainKey: "ethereum",
      chainId: 1,
      isNative: false,
      source: "pinned",
    },
  ],
  arbitrum: [
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      decimals: 6,
      chainKey: "arbitrum",
      chainId: 42161,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "USDT",
      name: "Tether USD",
      address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
      decimals: 6,
      chainKey: "arbitrum",
      chainId: 42161,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "ETH",
      name: "Ether",
      address: NATIVE_EVM_ADDRESS,
      decimals: 18,
      chainKey: "arbitrum",
      chainId: 42161,
      isNative: true,
      source: "pinned",
    },
    {
      symbol: "ARB",
      name: "Arbitrum",
      address: "0x912CE59144191C1204E64559FE8253a0e49E6548",
      decimals: 18,
      chainKey: "arbitrum",
      chainId: 42161,
      isNative: false,
      source: "pinned",
    },
  ],
  optimism: [
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
      decimals: 6,
      chainKey: "optimism",
      chainId: 10,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "USDT",
      name: "Tether USD",
      address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
      decimals: 6,
      chainKey: "optimism",
      chainId: 10,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "ETH",
      name: "Ether",
      address: NATIVE_EVM_ADDRESS,
      decimals: 18,
      chainKey: "optimism",
      chainId: 10,
      isNative: true,
      source: "pinned",
    },
    {
      symbol: "OP",
      name: "Optimism",
      address: "0x4200000000000000000000000000000000000042",
      decimals: 18,
      chainKey: "optimism",
      chainId: 10,
      isNative: false,
      source: "pinned",
    },
  ],
  polygon: [
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      decimals: 6,
      chainKey: "polygon",
      chainId: 137,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "USDT",
      name: "Tether USD",
      address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
      decimals: 6,
      chainKey: "polygon",
      chainId: 137,
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "POL",
      name: "Polygon Ecosystem Token",
      address: NATIVE_EVM_ADDRESS,
      decimals: 18,
      chainKey: "polygon",
      chainId: 137,
      isNative: true,
      source: "pinned",
    },
  ],
  solana: [
    {
      symbol: "USDC",
      name: "USD Coin",
      address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      decimals: 6,
      chainKey: "solana",
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "USDT",
      name: "Tether USD",
      address: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
      decimals: 6,
      chainKey: "solana",
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "SOL",
      name: "Solana",
      address: NATIVE_SOL_MINT,
      decimals: 9,
      chainKey: "solana",
      isNative: true,
      source: "pinned",
    },
    {
      symbol: "JUP",
      name: "Jupiter",
      address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      decimals: 6,
      chainKey: "solana",
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "BONK",
      name: "Bonk",
      address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
      decimals: 5,
      chainKey: "solana",
      isNative: false,
      source: "pinned",
    },
    {
      symbol: "WIF",
      name: "dogwifhat",
      address: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
      decimals: 6,
      chainKey: "solana",
      isNative: false,
      source: "pinned",
    },
  ],
  bitcoin: [
    {
      symbol: "BTC",
      name: "Bitcoin",
      address: "native",
      decimals: 8,
      chainKey: "bitcoin",
      isNative: true,
      source: "pinned",
    },
  ],
};

// 10-minute in-memory per-chain cache (Setova lifi-token-list pattern)
const CACHE_TTL_MS = 10 * 60_000;
const remoteTokenCache = new Map<
  SupportedTokenChainKey,
  { expiresAt: number; tokens: TokenSearchResult[] }
>();

async function fetchLifiChainTokens(
  chainKey: SupportedTokenChainKey
): Promise<TokenSearchResult[]> {
  const chainId = CHAIN_KEY_TO_EVM_ID[chainKey];
  if (!chainId) return [];

  const cached = remoteTokenCache.get(chainKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.tokens;
  }

  try {
    const res = await fetch(`https://li.quest/v1/tokens?chains=${chainId}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return cached?.tokens || [];
    const json = await res.json();
    const list: any[] = json?.tokens?.[String(chainId)] || [];
    const tokens: TokenSearchResult[] = list
      .filter((t) => t && t.symbol && t.address && typeof t.decimals === "number")
      .map((t) => {
        const addr = String(t.address);
        const isNative =
          addr.toLowerCase() === NATIVE_EVM_ADDRESS ||
          addr.toLowerCase() === "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
        return {
          symbol: String(t.symbol),
          name: String(t.name || t.symbol),
          address: isNative ? NATIVE_EVM_ADDRESS : addr,
          decimals: Number(t.decimals),
          chainKey,
          chainId,
          isNative,
          logoUrl: typeof t.logoURI === "string" ? t.logoURI : undefined,
          priceUsd: Number.isFinite(Number(t.priceUSD))
            ? Number(t.priceUSD)
            : undefined,
          source: "lifi" as const,
        };
      });

    remoteTokenCache.set(chainKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      tokens,
    });
    return tokens;
  } catch (err) {
    console.warn(`[basetree:tokens] LI.FI fetch failed for ${chainKey}:`, err);
    return cached?.tokens || [];
  }
}

async function fetchJupiterSolanaTokens(): Promise<TokenSearchResult[]> {
  const cached = remoteTokenCache.get("solana");
  if (cached && cached.expiresAt > Date.now()) {
    return cached.tokens;
  }

  try {
    // Jupiter verified token list
    const res = await fetch("https://tokens.jup.ag/tokens?tags=verified", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return cached?.tokens || [];
    const list: any[] = await res.json();
    if (!Array.isArray(list)) return cached?.tokens || [];

    const tokens: TokenSearchResult[] = list
      .filter((t) => t && t.symbol && t.address && typeof t.decimals === "number")
      .map((t) => ({
        symbol: String(t.symbol),
        name: String(t.name || t.symbol),
        address: String(t.address),
        decimals: Number(t.decimals),
        chainKey: "solana" as const,
        isNative: String(t.address) === NATIVE_SOL_MINT,
        logoUrl: typeof t.logoURI === "string" ? t.logoURI : undefined,
        source: "jupiter" as const,
      }));

    remoteTokenCache.set("solana", {
      expiresAt: Date.now() + CACHE_TTL_MS,
      tokens,
    });
    return tokens;
  } catch (err) {
    console.warn("[basetree:tokens] Jupiter fetch failed:", err);
    return cached?.tokens || [];
  }
}

function scoreMatch(token: TokenSearchResult, qLower: string): number {
  const sym = token.symbol.toLowerCase();
  const name = token.name.toLowerCase();
  const addr = token.address.toLowerCase();

  if (addr === qLower) return 1000;
  if (sym === qLower) return token.source === "pinned" ? 950 : 900;
  if (sym.startsWith(qLower)) return token.source === "pinned" ? 750 : 700;
  if (name === qLower) return 650;
  if (name.startsWith(qLower)) return 500;
  if (sym.includes(qLower)) return 350;
  if (name.includes(qLower)) return 250;
  return 0;
}

export async function searchTokens(
  chainInput: string | number,
  query = "",
  limit = 15
): Promise<TokenSearchResult[]> {
  const chainKey = normalizeChainKey(chainInput);
  const pinned = PINNED_TOKENS[chainKey] || [];
  const q = query.trim();
  const qLower = q.toLowerCase();

  if (chainKey === "bitcoin") {
    return pinned;
  }

  // If empty query, return pinned defaults fast (enriched with logos from cache if warm)
  const remote =
    chainKey === "solana"
      ? q
        ? await fetchJupiterSolanaTokens()
        : remoteTokenCache.get("solana")?.tokens || []
      : q
      ? await fetchLifiChainTokens(chainKey)
      : remoteTokenCache.get(chainKey)?.tokens || [];

  // Merge pinned first, dedupe by lowercase address
  const mergedMap = new Map<string, TokenSearchResult>();
  for (const t of pinned) {
    mergedMap.set(t.address.toLowerCase(), { ...t });
  }
  for (const t of remote) {
    const key = t.address.toLowerCase();
    const existing = mergedMap.get(key);
    if (existing) {
      if (!existing.logoUrl && t.logoUrl) existing.logoUrl = t.logoUrl;
      if (existing.priceUsd === undefined && t.priceUsd !== undefined) {
        existing.priceUsd = t.priceUsd;
      }
    } else {
      mergedMap.set(key, t);
    }
  }

  const all = Array.from(mergedMap.values());

  if (!q) {
    return all.slice(0, limit);
  }

  const scored = all
    .map((token) => ({ token, score: scoreMatch(token, qLower) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.token.priceUsd ? 1 : 0) - (a.token.priceUsd ? 1 : 0);
    })
    .slice(0, limit)
    .map((entry) => entry.token);

  // If user pasted a valid 0x contract address not found in LI.FI list, allow custom ERC-20 entry
  if (
    scored.length === 0 &&
    chainKey !== "solana" &&
    isAddress(q)
  ) {
    return [
      {
        symbol: "CUSTOM",
        name: `Token ${q.slice(0, 6)}…${q.slice(-4)}`,
        address: q,
        decimals: 18, // Always verified on-chain via decimals() before transfer
        chainKey,
        chainId: CHAIN_KEY_TO_EVM_ID[chainKey],
        isNative: false,
        source: "lifi",
      },
    ];
  }

  return scored;
}

export async function resolveToken(
  chainInput: string | number,
  tokenQuery: string
): Promise<TokenSearchResult | null> {
  const chainKey = normalizeChainKey(chainInput);
  const q = tokenQuery.trim();
  if (!q) return PINNED_TOKENS[chainKey]?.[0] || null;

  const qUpper = q.toUpperCase();
  if (qUpper === "NATIVE") {
    return (
      PINNED_TOKENS[chainKey]?.find((t) => t.isNative) ||
      PINNED_TOKENS[chainKey]?.[0] ||
      null
    );
  }

  // Fast-path pinned exact match
  const pinnedExact = (PINNED_TOKENS[chainKey] || []).find(
    (t) =>
      t.symbol.toLowerCase() === q.toLowerCase() ||
      t.address.toLowerCase() === q.toLowerCase()
  );
  if (pinnedExact) return pinnedExact;

  const results = await searchTokens(chainKey, q, 5);
  return results[0] || null;
}
