import { safePublicFetch } from "../safePublicFetch";
import { agentFetch as fetch, currentAgentSignal } from "../runtime";
import { knowledgeBlocks } from "../../blocks/knowledge";
import * as cheerio from "cheerio";
import { createPublicClient, formatUnits, http, isAddress } from "viem";
import { arbitrum, base, mainnet, optimism, polygon } from "viem/chains";
import { normalize } from "viem/ens";
import {
  getBasenameAddress,
  getBasenameOwnership,
  getBasenameText,
} from "@/core/lib/ens";
import { main_addresses } from "@/core/utils/contractAddresses";
import {
  DEFAULT_RECORDS,
  DEFAULT_SOCIAL_RECORDS,
  MAIN_TLD,
  SITE_URL,
  getSocialTitle,
} from "@/core/utils/constants";
import { ipfsCheckedUrl } from "@/core/utils";
import { buildSocialProfileUrl, formatSocialDisplayValue } from "@/core/lib/socials";
import { fetchDebankPortfolio } from "@/core/lib/ai/debank";
import { PAYMENT_CHAINS, getPaymentChainByKey } from "@/core/lib/payments";
import { normalizeChainKey, resolveToken } from "@/core/lib/tokens/search";
import { checkBasenameAvailabilityLive } from "@/core/lib/basenames/registrar";
import {
  fetchChainTransactions,
  fetchMultichainTransactions,
} from "@/core/lib/ai/activity";
import {
  createApiHttpError,
  withGeminiKeyFailover,
} from "@/core/lib/ai/geminiKeyPool";
import {
  BalanceCardItem,
  NftCardItem,
  ResolvedProfileSnapshot,
  ToolExecutionResult,
  TxCardItem,
  WebCitation,
} from "./types";
import { validateSafePublicUrl, wrapUntrustedData } from "./untrusted";
import { filterLegitimateNfts } from "@/core/lib/nfts/spamFilter";
import { firecrawlScrapeMarkdown, firecrawlSearch } from "../firecrawl";

const CHAIN_CLIENTS = [
  {
    config: PAYMENT_CHAINS[0], // Base
    chain: base,
    alchemyHost: "base-mainnet",
    publicRpc: "https://mainnet.base.org",
  },
  {
    config: PAYMENT_CHAINS[1], // Ethereum
    chain: mainnet,
    alchemyHost: "eth-mainnet",
    publicRpc: "https://eth.llamarpc.com",
  },
  {
    config: PAYMENT_CHAINS[2], // Arbitrum
    chain: arbitrum,
    alchemyHost: "arb-mainnet",
    publicRpc: "https://arb1.arbitrum.io/rpc",
  },
  {
    config: PAYMENT_CHAINS[3], // Optimism
    chain: optimism,
    alchemyHost: "opt-mainnet",
    publicRpc: "https://mainnet.optimism.io",
  },
  {
    config: PAYMENT_CHAINS[4], // Polygon
    chain: polygon,
    alchemyHost: "polygon-mainnet",
    publicRpc: "https://polygon-rpc.com",
  },
] as const;

const ALCHEMY_NFT_HOSTS: Record<string, { host: string; explorer: string }> = {
  base: {
    host: "base-mainnet.g.alchemy.com",
    explorer: "https://basescan.org/nft/",
  },
  ethereum: {
    host: "eth-mainnet.g.alchemy.com",
    explorer: "https://etherscan.io/nft/",
  },
  polygon: {
    host: "polygon-mainnet.g.alchemy.com",
    explorer: "https://polygonscan.com/nft/",
  },
  arbitrum: {
    host: "arb-mainnet.g.alchemy.com",
    explorer: "https://arbiscan.io/nft/",
  },
  optimism: {
    host: "opt-mainnet.g.alchemy.com",
    explorer: "https://optimistic.etherscan.io/nft/",
  },
};

function resolveTargetAddress(
  inputAddress: unknown,
  profile: ResolvedProfileSnapshot
): string | null {
  if (typeof inputAddress === "string" && isAddress(inputAddress.trim())) {
    return inputAddress.trim();
  }
  return profile.resolvedAddress || profile.registryOwner || null;
}

/**
 * 1. Query recent transactions & ERC-20 transfers across Base, Ethereum, Arbitrum, Optimism, Polygon (or a single chain) via Etherscan V2.
 */
export async function runQueryWalletTransactions(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const address = resolveTargetAddress(args.address, profile);
  if (!address) {
    return {
      ok: false,
      traceSummary: "No wallet address found",
      llmOutput: JSON.stringify({ error: "No EVM address resolved for this Basename." }),
    };
  }

  const chainArg = String(args.chain || "all").toLowerCase();
  const kind = String(args.kind || "all").toLowerCase();
  const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 15);

  const apiKey =
    process.env.BASESCAN_API_KEY ||
    process.env.ETHERSCAN_API_KEY ||
    process.env.NEXT_PUBLIC_BASESCAN_API_KEY ||
    process.env.NEXT_PUBLIC_ETHERSCAN_API_KEY ||
    "";

  if (!apiKey) {
    return {
      ok: false,
      traceSummary: "Explorer API key missing",
      llmOutput: JSON.stringify({
        error: "BASESCAN_API_KEY / ETHERSCAN_API_KEY is not configured on the server.",
      }),
    };
  }

  try {
    let items: TxCardItem[] = [];
    let chainLabel = "Multichain (5 EVM)";

    if (chainArg === "all" || chainArg === "multichain") {
      const multi = await fetchMultichainTransactions(address, 5, limit);
      items = multi.items;
    } else {
      const matched = getPaymentChainByKey(chainArg) || PAYMENT_CHAINS[0];
      chainLabel = matched.name;
      items = await fetchChainTransactions(
        address,
        matched.chainKey,
        kind,
        limit,
        apiKey
      );
    }

    return {
      ok: true,
      traceSummary: `Checked ${items.length} ${chainLabel} transaction${items.length === 1 ? "" : "s"}`,
      llmOutput: JSON.stringify({
        chain: chainLabel,
        address,
        count: items.length,
        transactions: items.map((t) => ({
          chain: t.chainName || chainLabel,
          date: t.timestamp ? new Date(t.timestamp * 1000).toISOString().slice(0, 16) : "unknown",
          direction: t.direction,
          amount: `${t.value} ${t.asset}`,
          method: t.method,
          counterparty: t.counterparty,
          url: t.explorerUrl,
        })),
      }),
      card: {
        kind: "transactions",
        chain: chainLabel,
        address,
        items,
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      traceSummary: `Failed to fetch ${chainArg} transactions`,
      llmOutput: JSON.stringify({ error: err?.message || "Explorer lookup failed." }),
    };
  }
}

/**
 * 2. Query full multichain EVM portfolio (wallet tokens + DeFi positions)
 *    exclusively via Setova's signed DeBank client with retries.
 */
export async function runQueryWalletBalances(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const address = resolveTargetAddress(args.address, profile);
  if (!address) {
    return {
      ok: false,
      traceSummary: "No wallet address found",
      llmOutput: JSON.stringify({
        error: "No EVM address resolved for this Basename.",
      }),
    };
  }

  try {
    const portfolio = await fetchDebankPortfolio(address);
    const fmtAmount = (n: number) =>
      n >= 1000
        ? n.toLocaleString("en-US", { maximumFractionDigits: 2 })
        : n >= 1
        ? n.toFixed(3)
        : n.toPrecision(3);

    const totalFormatted = portfolio.totalNetUsd.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    });

    return {
      ok: true,
      traceSummary: `DeBank portfolio · ${totalFormatted} across ${portfolio.chainsActive} chain${
        portfolio.chainsActive === 1 ? "" : "s"
      }`,
      llmOutput: JSON.stringify({
        source: "debank",
        address: portfolio.address,
        totalNetUsd: Number(portfolio.totalNetUsd.toFixed(2)),
        walletUsd: Number(portfolio.walletUsd.toFixed(2)),
        defiUsd: Number(portfolio.defiUsd.toFixed(2)),
        chainsActive: portfolio.chainsActive,
        topTokens: portfolio.tokens.slice(0, 12).map((t) => ({
          symbol: t.symbol,
          chain: t.chainName,
          amount: fmtAmount(t.amount),
          valueUsd: Number(t.valueUsd.toFixed(2)),
        })),
        defiPositions: portfolio.defi.slice(0, 8).map((d) => ({
          protocol: d.protocol,
          type: d.positionType,
          chain: d.chainName,
          tokens: d.tokensLabel,
          valueUsd: Number(d.valueUsd.toFixed(2)),
        })),
      }),
      card: {
        kind: "portfolio",
        address: portfolio.address,
        totalNetUsd: portfolio.totalNetUsd,
        walletUsd: portfolio.walletUsd,
        defiUsd: portfolio.defiUsd,
        chainsActive: portfolio.chainsActive,
        tokens: portfolio.tokens.slice(0, 10).map((t) => ({
          symbol: t.symbol,
          chainName: t.chainName,
          chainColor: t.chainColor,
          amount: fmtAmount(t.amount),
          valueUsd: t.valueUsd,
          logoUrl: t.logoUrl,
        })),
        defi: portfolio.defi.slice(0, 8).map((d) => ({
          protocol: d.protocol,
          positionType: d.positionType,
          chainName: d.chainName,
          chainColor: d.chainColor,
          tokensLabel: d.tokensLabel,
          valueUsd: d.valueUsd,
        })),
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      traceSummary: "DeBank portfolio temporarily unavailable",
      llmOutput: JSON.stringify({
        source: "debank",
        address,
        totalNetUsd: null,
        error:
          err?.message ||
          "DeBank did not respond after retries. Do NOT report $0 — state clearly that DeBank could not be reached right now.",
      }),
    };
  }
}

/**
 * 2b. Live spot token price + 24h change (CoinGecko / DexScreener public APIs).
 */
const COINGECKO_SYMBOL_MAP: Record<string, { id: string; name: string }> = {
  eth: { id: "ethereum", name: "Ethereum" },
  weth: { id: "ethereum", name: "Ethereum" },
  btc: { id: "bitcoin", name: "Bitcoin" },
  cbbtc: { id: "bitcoin", name: "Coinbase Wrapped BTC" },
  wbtc: { id: "bitcoin", name: "Wrapped Bitcoin" },
  sol: { id: "solana", name: "Solana" },
  usdc: { id: "usd-coin", name: "USD Coin" },
  usdt: { id: "tether", name: "Tether" },
  aero: { id: "aerodrome-finance", name: "Aerodrome Finance" },
  degen: { id: "degen-base", name: "Degen (Base)" },
  brett: { id: "based-brett", name: "Brett" },
  virtual: { id: "virtual-protocol", name: "Virtuals Protocol" },
  link: { id: "chainlink", name: "Chainlink" },
  aave: { id: "aave", name: "Aave" },
  uni: { id: "uniswap", name: "Uniswap" },
  arb: { id: "arbitrum", name: "Arbitrum" },
  op: { id: "optimism", name: "Optimism" },
  pol: { id: "polygon-ecosystem-token", name: "Polygon" },
  matic: { id: "polygon-ecosystem-token", name: "Polygon" },
  hype: { id: "hyperliquid", name: "Hyperliquid" },
  ens: { id: "ethereum-name-service", name: "ENS" },
};

export async function runQueryTokenPrice(
  args: Record<string, any>
): Promise<ToolExecutionResult> {
  const rawToken = String(args.token || "").trim();
  if (!rawToken) {
    return {
      ok: false,
      traceSummary: "Missing token symbol",
      llmOutput: JSON.stringify({ error: "Provide a token symbol or name (e.g. ETH, AERO, DEGEN)." }),
    };
  }

  const key = rawToken.toLowerCase().replace(/^\$/, "");
  const known = COINGECKO_SYMBOL_MAP[key];

  try {
    if (known) {
      const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        known.id
      )}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json();
        const entry = data?.[known.id];
        if (entry && typeof entry.usd === "number") {
          const symbol = key.toUpperCase();
          return {
            ok: true,
            traceSummary: `${symbol} · $${entry.usd.toLocaleString("en-US", { maximumFractionDigits: 4 })}`,
            llmOutput: JSON.stringify({
              symbol,
              name: known.name,
              priceUsd: entry.usd,
              change24h: entry.usd_24h_change ?? null,
              marketCapUsd: entry.usd_market_cap ?? null,
              source: "CoinGecko",
            }),
            card: {
              kind: "token_price",
              symbol,
              name: known.name,
              priceUsd: entry.usd,
              change24h: entry.usd_24h_change ?? null,
              marketCapUsd: entry.usd_market_cap ?? null,
              source: "CoinGecko",
            },
          };
        }
      }
    }

    // Fallback to DexScreener (great for Base ecosystem & long-tail tokens!)
    const dsRes = await fetch(
      `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(rawToken)}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (dsRes.ok) {
      const dsData = await dsRes.json();
      const pairs = Array.isArray(dsData?.pairs) ? dsData.pairs : [];
      const best =
        pairs.find((p: any) => p.chainId === "base" && Number(p.priceUsd) > 0) ||
        pairs.find((p: any) => Number(p.priceUsd) > 0);
      if (best) {
        const priceUsd = Number(best.priceUsd);
        const symbol = String(best.baseToken?.symbol || rawToken.toUpperCase());
        const name = String(best.baseToken?.name || symbol);
        const change24h =
          typeof best.priceChange?.h24 === "number" ? best.priceChange.h24 : null;
        const marketCapUsd =
          typeof best.marketCap === "number"
            ? best.marketCap
            : typeof best.fdv === "number"
            ? best.fdv
            : null;
        return {
          ok: true,
          traceSummary: `${symbol} · $${priceUsd < 1 ? priceUsd.toPrecision(4) : priceUsd.toLocaleString("en-US", { maximumFractionDigits: 4 })}`,
          llmOutput: JSON.stringify({
            symbol,
            name,
            chain: best.chainId,
            priceUsd,
            change24h,
            marketCapUsd,
            source: "DexScreener",
          }),
          card: {
            kind: "token_price",
            symbol,
            name,
            priceUsd,
            change24h,
            marketCapUsd,
            source: `DexScreener (${best.chainId})`,
          },
        };
      }
    }

    return {
      ok: false,
      traceSummary: `No live price found for ${rawToken}`,
      llmOutput: JSON.stringify({
        error: `Could not find a live USD spot price for "${rawToken}".`,
      }),
    };
  } catch (err: any) {
    return {
      ok: false,
      traceSummary: `Price lookup failed for ${rawToken}`,
      llmOutput: JSON.stringify({ error: err?.message || "Price lookup failed." }),
    };
  }
}

const OPENSEA_CHAINS: Record<string, string> = {
  base: "base",
  ethereum: "ethereum",
  polygon: "matic",
  arbitrum: "arbitrum",
  optimism: "optimism",
};

/**
 * 3. Query owned NFTs & Basenames via Alchemy NFT API v3 (+ OpenSea fallback) with spam filtering.
 */
export async function runQueryWalletNfts(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const address = resolveTargetAddress(args.address, profile);
  if (!address) {
    return {
      ok: false,
      traceSummary: "No wallet address found",
      llmOutput: JSON.stringify({ error: "No EVM address resolved for this Basename." }),
    };
  }

  const chainKey = String(args.chain || "base").toLowerCase();
  const cfg = ALCHEMY_NFT_HOSTS[chainKey] || ALCHEMY_NFT_HOSTS.base;
  const chainLabel = chainKey.charAt(0).toUpperCase() + chainKey.slice(1);
  const limit = Math.min(Math.max(Number(args.limit) || 8, 1), 16);

  const alchemyKey =
    process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API || "";
  const openseaKey =
    process.env.OPENSEA_API_KEY || process.env.NEXT_PUBLIC_OPENSEA_API || "";

  if (!alchemyKey && !openseaKey) {
    return {
      ok: false,
      traceSummary: "NFT API key missing",
      llmOutput: JSON.stringify({ error: "ALCHEMY_API_KEY is not configured." }),
    };
  }

  let rawNfts: any[] = [];
  let totalCount = 0;
  let lastError = "";

  if (alchemyKey) {
    try {
      const fetchSize = Math.min(50, Math.max(limit * 4, 30));
      const url = `https://${cfg.host}/nft/v3/${alchemyKey}/getNFTsForOwner?owner=${encodeURIComponent(
        address
      )}&withMetadata=true&pageSize=${fetchSize}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        lastError = `Alchemy HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 140)}` : ""}`;
      } else {
        const data = await res.json();
        rawNfts = Array.isArray(data?.ownedNfts) ? data.ownedNfts : [];
        totalCount = Number(data?.totalCount ?? rawNfts.length);
      }
    } catch (err: any) {
      lastError = err?.message || "Alchemy NFT request failed.";
    }
  }

  if (rawNfts.length === 0 && lastError && openseaKey) {
    try {
      const osChain = OPENSEA_CHAINS[chainKey] || "base";
      const osRes = await fetch(
        `https://api.opensea.io/api/v2/chain/${osChain}/account/${encodeURIComponent(
          address
        )}/nfts?limit=${Math.min(40, Math.max(limit * 3, 20))}`,
        {
          headers: { accept: "application/json", "x-api-key": openseaKey },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (osRes.ok) {
        const osData = await osRes.json();
        const osList = Array.isArray(osData?.nfts) ? osData.nfts : [];
        rawNfts = osList.map((n: any) => ({
          name: n?.name || `#${n?.identifier || ""}`,
          tokenId: String(n?.identifier || ""),
          contract: {
            address: String(n?.contract || ""),
            name: String(n?.collection || "Collection"),
          },
          image: {
            thumbnailUrl: n?.display_image_url || n?.image_url || "",
            cachedUrl: n?.image_url || "",
          },
        }));
        totalCount = rawNfts.length;
        lastError = "";
      }
    } catch {
      // Keep original lastError
    }
  }

  if (rawNfts.length === 0 && lastError) {
    return {
      ok: false,
      traceSummary: `Failed to fetch ${chainLabel} NFTs`,
      llmOutput: JSON.stringify({ error: lastError }),
    };
  }

  const { items: filtered, filteredSpamCount } = filterLegitimateNfts(rawNfts);
  const items: NftCardItem[] = filtered.slice(0, limit).map((nft: any) => {
    const contractAddress = String(nft?.contract?.address || "");
    const tokenId = String(nft?.tokenId || "");
    const imageUrl =
      nft?.image?.thumbnailUrl ||
      nft?.image?.cachedUrl ||
      nft?.image?.pngUrl ||
      "";
    return {
      name: String(
        nft?.name ||
          nft?.raw?.metadata?.name ||
          `${nft?.contract?.name || "NFT"} #${tokenId.slice(0, 6)}`
      ).slice(0, 80),
      collection: String(
        nft?.contract?.openSeaMetadata?.collectionName ||
          nft?.contract?.name ||
          "Collection"
      ).slice(0, 60),
      imageUrl: imageUrl ? ipfsCheckedUrl(imageUrl) : "",
      tokenId,
      contractAddress,
      explorerUrl: contractAddress
        ? `${cfg.explorer}${contractAddress}/${tokenId}`
        : "",
    };
  });

  return {
    ok: true,
    traceSummary: `Found ${items.length} NFT${items.length === 1 ? "" : "s"} on ${chainLabel}`,
    llmOutput: wrapUntrustedData(
      `alchemy_nfts:${chainKey}`,
      JSON.stringify({
        chain: chainLabel,
        address,
        totalCount,
        shownCount: items.length,
        filteredSpamCount,
        nfts: items.map((n) => ({
          name: n.name,
          collection: n.collection,
          contract: n.contractAddress,
          tokenId: n.tokenId,
        })),
      })
    ),
    card: {
      kind: "nfts",
      chain: chainLabel,
      address,
      items,
    },
  };
}

/**
 * 4. Resolve any other `.base.eth` Basename directly on Base L2Resolver.
 */
export async function runLookupBasename(
  args: Record<string, any>
): Promise<ToolExecutionResult> {
  const raw = String(args.name || "").trim().toLowerCase();
  if (!raw) {
    return {
      ok: false,
      traceSummary: "Missing Basename",
      llmOutput: JSON.stringify({ error: "Provide a Basename such as jesse.base.eth." }),
    };
  }

  let domainName: string;
  try {
    domainName = raw.includes(".")
      ? normalize(raw)
      : normalize(`${raw}.${MAIN_TLD}`);
  } catch {
    return {
      ok: false,
      traceSummary: "Invalid Basename",
      llmOutput: JSON.stringify({ error: "Invalid ENS/Basename format." }),
    };
  }

  const resolver = main_addresses.PublicResolver as `0x${string}`;
  const [ownership, customSocialsRaw, linksRaw, ...baseTexts] = await Promise.all([
    getBasenameOwnership(domainName).catch(() => null),
    getBasenameText(domainName, "xyz.basetree.socials", resolver),
    getBasenameText(domainName, "xyz.basetree.links", resolver),
    ...DEFAULT_RECORDS.map((k) => getBasenameText(domainName, k, resolver)),
  ]);

  const recordMap: Record<string, string> = {};
  DEFAULT_RECORDS.forEach((k, idx) => {
    if (baseTexts[idx]) recordMap[k] = baseTexts[idx]!;
  });

  const socialKeys = customSocialsRaw
    ? customSocialsRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : DEFAULT_SOCIAL_RECORDS;
  const socialValues = await Promise.all(
    socialKeys.map(async (k) => ({
      key: k,
      value: await getBasenameText(domainName, k, resolver),
    }))
  );
  const socials: Record<string, string> = {};
  for (const s of socialValues) {
    if (s.value) socials[getSocialTitle(s.key) || s.key] = s.value;
  }

  let linksCount = 0;
  if (linksRaw) {
    try {
      const parsed = JSON.parse(linksRaw);
      if (Array.isArray(parsed)) linksCount = parsed.length;
    } catch {
      linksCount = linksRaw.startsWith("ipfs://") ? 1 : 0;
    }
  }

  const avatar = recordMap.avatar ? ipfsCheckedUrl(recordMap.avatar) : "";

  return {
    ok: true,
    traceSummary: `Resolved ${domainName} on Base`,
    llmOutput: wrapUntrustedData(
      `basename:${domainName}`,
      JSON.stringify({
        name: domainName,
        profileUrl: `${SITE_URL}${domainName}`,
        display: recordMap.display || "",
        location: recordMap.location || "",
        bio: recordMap.description || "",
        skills: recordMap.keywords || "",
        url: recordMap.url || "",
        resolvedAddress: ownership?.resolvedAddress || null,
        owner: ownership?.registryOwner || ownership?.nftOwner || null,
        socials,
      })
    ),
    card: {
      kind: "basename",
      name: domainName,
      display: recordMap.display || domainName.replace(/\.base\.eth$/i, ""),
      bio: recordMap.description || "",
      avatar,
      resolvedAddress: ownership?.resolvedAddress || null,
      owner: ownership?.registryOwner || ownership?.nftOwner || null,
      socialsCount: Object.keys(socials).length,
      linksCount,
    },
  };
}

/**
 * 5. On-chain wallet score / activity summary (Base + Ethereum).
 */
export async function runQueryOnChainScore(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const address = resolveTargetAddress(args.address, profile);
  if (!address) {
    return {
      ok: false,
      traceSummary: "No wallet address found",
      llmOutput: JSON.stringify({ error: "No EVM address resolved." }),
    };
  }

  const apiKey =
    process.env.BASESCAN_API_KEY ||
    process.env.ETHERSCAN_API_KEY ||
    process.env.NEXT_PUBLIC_BASESCAN_API_KEY ||
    process.env.NEXT_PUBLIC_ETHERSCAN_API_KEY ||
    "";

  if (!apiKey) {
    return {
      ok: false,
      traceSummary: "Explorer API key missing",
      llmOutput: JSON.stringify({ error: "BASESCAN_API_KEY not configured." }),
    };
  }

  const fetchCount = async (chainId: string) => {
    const url = `https://api.etherscan.io/v2/api?chainid=${chainId}&module=account&action=txlist&address=${address}&page=1&offset=100&sort=asc&apikey=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    const data = await res.json();
    const list = Array.isArray(data?.result) ? data.result : [];
    const firstTs = list[0]?.timeStamp ? Number(list[0].timeStamp) : null;
    return { txCountSampled: list.length, firstTxDate: firstTs ? new Date(firstTs * 1000).toISOString().slice(0, 10) : null };
  };

  const [baseStats, ethStats] = await Promise.all([
    fetchCount("8453").catch(() => ({ txCountSampled: 0, firstTxDate: null })),
    fetchCount("1").catch(() => ({ txCountSampled: 0, firstTxDate: null })),
  ]);

  return {
    ok: true,
    traceSummary: `Computed on-chain footprint (${baseStats.txCountSampled}+ Base txs)`,
    llmOutput: JSON.stringify({
      address,
      base: baseStats,
      ethereum: ethStats,
    }),
  };
}

function decodeDuckDuckGoHref(rawHref: string): string | null {
  try {
    const trimmed = rawHref.trim();
    if (!trimmed) return null;
    if (trimmed.includes("uddg=")) {
      const full = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
      const parsed = new URL(full);
      const target = parsed.searchParams.get("uddg");
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return null;
  } catch {
    return null;
  }
}

async function searchDuckDuckGoWithImpit(
  query: string
): Promise<{ results: Array<{ title: string; url: string; snippet: string }> }> {
  const { Impit } = await import("impit");
  const impit = new Impit({ browser: "chrome", timeout: 9000 });
  const res = await impit.fetch(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
    {
      signal: currentAgentSignal(),
      headers: {
        "Accept-Language": "en-US,en;q=0.9",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
    }
  );
  if (res.status !== 200) {
    throw new Error(`DuckDuckGo HTTP ${res.status}`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);
  const results: Array<{ title: string; url: string; snippet: string }> = [];
  const seen = new Set<string>();

  $(".result").each((_, el) => {
    if (results.length >= 8) return;
    const anchor = $(el).find(".result__a");
    const title = anchor.text().trim();
    const rawHref = anchor.attr("href") || "";
    const url = decodeDuckDuckGoHref(rawHref);
    const snippet = $(el).find(".result__snippet").text().replace(/\s+/g, " ").trim();
    if (title && url && !seen.has(url)) {
      seen.add(url);
      results.push({ title, url, snippet });
    }
  });

  return { results };
}

/**
 * 6. Live Web Search:
 *    - Primary: DuckDuckGo live web search via `impit` Chrome TLS (works reliably
 *      with zero paid search quota limits and returns clean cited URLs & snippets).
 *    - Optional boost: Gemini Google Search grounding when available (non-429).
 */
export async function runWebSearch(
  args: Record<string, any>
): Promise<ToolExecutionResult> {
  const query = String(args.query || "").trim();
  if (!query) {
    return {
      ok: false,
      traceSummary: "Empty search query",
      llmOutput: JSON.stringify({ error: "Search query is required." }),
    };
  }

  // Tier 1: Live DuckDuckGo HTML search via impit (free)
  let ddgResults: Array<{ title: string; url: string; snippet: string }> = [];
  try {
    const ddg = await searchDuckDuckGoWithImpit(query);
    ddgResults = ddg.results;
    if (ddgResults.length >= 2) {
      const citations: WebCitation[] = ddgResults.slice(0, 6).map((r) => ({
        title: r.title.slice(0, 70),
        url: r.url,
      }));
      return {
        ok: true,
        traceSummary: `Searched web · ${citations.length} sources`,
        llmOutput: wrapUntrustedData(
          `web_search:${query}`,
          JSON.stringify({
            query,
            results: ddgResults.slice(0, 6),
          })
        ),
        citations,
      };
    }
  } catch {
    console.warn("[basetree:web_search] Primary search unavailable; trying Firecrawl fallback.");
  }

  // Tier 2: Cached Firecrawl /v2/search (15m Redis cache)
  try {
    const fcResults = await firecrawlSearch(query, 5);
    if (fcResults && fcResults.length > 0) {
      const merged = [...ddgResults, ...fcResults].filter(
        (item, index, arr) => arr.findIndex((x) => x.url === item.url) === index
      );
      const citations: WebCitation[] = merged.slice(0, 6).map((r) => ({
        title: r.title.slice(0, 70),
        url: r.url,
      }));
      return {
        ok: true,
        traceSummary: `Searched web · ${citations.length} source${citations.length === 1 ? "" : "s"}`,
        llmOutput: wrapUntrustedData(
          `web_search:${query}`,
          JSON.stringify({
            query,
            results: merged.slice(0, 6),
          })
        ),
        citations,
      };
    }
  } catch {
    console.warn("[basetree:web_search] Firecrawl search unavailable; trying Gemini fallback.");
  }

  if (ddgResults.length > 0) {
    const citations: WebCitation[] = ddgResults.slice(0, 6).map((r) => ({
      title: r.title.slice(0, 70),
      url: r.url,
    }));
    return {
      ok: true,
      traceSummary: `Searched web · ${citations.length} source${citations.length === 1 ? "" : "s"}`,
      llmOutput: wrapUntrustedData(
        `web_search:${query}`,
        JSON.stringify({
          query,
          results: ddgResults.slice(0, 6),
        })
      ),
      citations,
    };
  }

  // Tier 3: Gemini native Google Search grounding fallback (works on paid/Vertex keys)
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  try {
    const result = await withGeminiKeyFailover(model, async (apiKey) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Search the web and summarize the most factual, up-to-date findings for: "${query}". Include concrete dates, names, and links where available. Keep it concise (max 250 words).`,
                },
              ],
            },
          ],
          tools: [{ googleSearch: {} }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 500,
          },
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw createApiHttpError(
          `Gemini web search HTTP ${res.status}: ${text.slice(0, 200)}`,
          res.status,
          res.headers.get("retry-after")
        );
      }

      return res.json();
    });

    const candidate = result?.candidates?.[0];
    const answerText = (candidate?.content?.parts || [])
      .map((p: any) => p?.text || "")
      .join("")
      .trim();

    const chunks = candidate?.groundingMetadata?.groundingChunks || [];
    const citations: WebCitation[] = [];
    const seenUrls = new Set<string>();
    for (const chunk of chunks) {
      const uri = chunk?.web?.uri;
      const title = chunk?.web?.title;
      if (typeof uri === "string" && uri.startsWith("https://") && !seenUrls.has(uri)) {
        seenUrls.add(uri);
        citations.push({
          title: typeof title === "string" && title.trim() ? title.trim() : new URL(uri).hostname,
          url: uri,
        });
      }
      if (citations.length >= 6) break;
    }

    return {
      ok: true,
      traceSummary: `Searched web · ${citations.length} source${citations.length === 1 ? "" : "s"}`,
      llmOutput: wrapUntrustedData(
        `web_search:${query}`,
        JSON.stringify({
          query,
          summary: answerText || "No clear findings returned.",
          sources: citations,
        })
      ),
      citations,
    };
  } catch (err: any) {
    return {
      ok: false,
      traceSummary: "Web search unavailable",
      llmOutput: JSON.stringify({
        error: err?.message || "Web search failed.",
      }),
    };
  }
}

/**
 * 7. SSRF-guarded reader for URLs listed on the Basename's profile.
 */
export async function runReadProfileLink(
  args: Record<string, any>
): Promise<ToolExecutionResult> {
  const rawUrl = String(args.url || "").trim();
  const check = validateSafePublicUrl(rawUrl);
  if (!check.ok || !check.url) {
    return {
      ok: false,
      traceSummary: "Blocked unsafe URL",
      llmOutput: JSON.stringify({ error: check.error || "Invalid URL" }),
    };
  }

  let extracted = "";
  let directLinkOnlyError = "";

  try {
    const response = await safePublicFetch(check.url.toString(), {
      headers: {
        "User-Agent": `BaseTreeAgent/1.0 (+${SITE_URL})`,
        Accept: "text/html,application/json,text/plain;q=0.9",
      },
    });
    if (response.ok) {
      const mime = String(response.headers.get("content-type") || "").toLowerCase();
      if (!/^(text\/(html|plain|markdown)|application\/(json|ld\+json))\b/.test(mime)) {
        directLinkOnlyError =
          "This file format cannot be read safely. Do not claim to have read its contents.";
      } else {
        const rawBody = await response.text();
        if (mime.includes("text/html")) {
          const $ = cheerio.load(rawBody);
          $("script, style, noscript, svg").remove();
          const title = $("title").text().trim();
          const metaDesc = $('meta[name="description"]').attr("content") || "";
          const bodyText = $("body").text().replace(/\s+/g, " ").trim().slice(0, 3500);
          extracted = bodyText.length >= 200 ? `Title: ${title}\nDescription: ${metaDesc}\nContent: ${bodyText}` : "";
        } else {
          extracted = rawBody.slice(0, 3500);
        }
      }
    }
  } catch {
    // Fall through to cached Firecrawl Markdown scrape
  }

  if (directLinkOnlyError && !extracted) {
    return {
      ok: false,
      traceSummary: "Document is available as a link only",
      llmOutput: JSON.stringify({ status: "link_only", error: directLinkOnlyError }),
    };
  }

  if (!extracted) {
    try {
      const scraped = await firecrawlScrapeMarkdown(check.url.toString());
      if (scraped && scraped.markdown) {
        extracted = `Title: ${scraped.title}\nDescription: ${scraped.description}\nContent:\n${scraped.markdown}`;
      }
    } catch (err: any) {
      return {
        ok: false,
        traceSummary: `Could not read ${check.url.hostname}`,
        llmOutput: JSON.stringify({ error: err?.message || "Failed to fetch URL." }),
      };
    }
  }

  if (!extracted) {
    return {
      ok: false,
      traceSummary: `Could not read ${check.url.hostname}`,
      llmOutput: JSON.stringify({ error: "No readable text found at that URL." }),
    };
  }

  return {
    ok: true,
    traceSummary: `Read ${check.url.hostname}`,
    llmOutput: wrapUntrustedData(`profile_link:${check.url.hostname}`, extracted),
    citations: [{ title: check.url.hostname, url: check.url.toString() }],
  };
}

/**
 * 8. Client-action tool: Prepare a pre-filled multichain USDC/ETH payment card inline in chat.
 */
export async function runPreparePayment(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const evmRecipient =
    profile.wallets?.evm || profile.resolvedAddress || profile.registryOwner || "";
  const solanaRecipient = profile.wallets?.solana || "";
  const bitcoinRecipient = profile.wallets?.bitcoin || "";

  const chainKey = normalizeChainKey(args.chain || "base");
  const requestedToken = String(
    args.token || (chainKey === "bitcoin" ? "BTC" : "USDC")
  ).trim();

  if (chainKey === "solana" && !solanaRecipient) {
    return {
      ok: false,
      traceSummary: "No Solana wallet configured",
      llmOutput: JSON.stringify({
        error: `${profile.domainName} has not added a Solana receiving wallet yet. Suggest paying on Base or another EVM chain instead.`,
      }),
    };
  }

  if (chainKey === "bitcoin" && !bitcoinRecipient) {
    return {
      ok: false,
      traceSummary: "No Bitcoin wallet configured",
      llmOutput: JSON.stringify({
        error: `${profile.domainName} has not added a Bitcoin receiving wallet yet. Suggest paying on Base or another EVM chain instead.`,
      }),
    };
  }

  if (
    chainKey !== "solana" &&
    chainKey !== "bitcoin" &&
    (!evmRecipient || !isAddress(evmRecipient))
  ) {
    return {
      ok: false,
      traceSummary: "No payout wallet configured",
      llmOutput: JSON.stringify({
        error: `${profile.domainName} has no resolved EVM address on Base.`,
      }),
    };
  }

  const resolvedTok = await resolveToken(chainKey, requestedToken);
  if (!resolvedTok) {
    return {
      ok: false,
      traceSummary: `Token "${requestedToken}" not found on ${chainKey}`,
      llmOutput: JSON.stringify({
        error: `Could not find token "${requestedToken}" on ${chainKey}. Ask the user for the contract address or suggest USDC.`,
      }),
    };
  }

  const matchedEvmChain = getPaymentChainByKey(chainKey);
  const amountNum = Number(args.amount);
  const defaultAmt =
    chainKey === "bitcoin"
      ? "0.001"
      : chainKey === "solana" && resolvedTok.isNative
      ? "0.5"
      : resolvedTok.symbol.toUpperCase() === "USDC" ||
        resolvedTok.symbol.toUpperCase() === "USDT" ||
        resolvedTok.symbol.toUpperCase() === "DAI"
      ? "10"
      : "0.01";
  const amount =
    Number.isFinite(amountNum) && amountNum > 0
      ? String(amountNum)
      : defaultAmt;

  const memo =
    typeof args.memo === "string" ? args.memo.trim().slice(0, 140) : undefined;
  const networkLabel =
    chainKey === "solana"
      ? "Solana"
      : chainKey === "bitcoin"
      ? "Bitcoin"
      : matchedEvmChain?.name || "Base";

  return {
    ok: true,
    traceSummary: `Prepared ${amount} ${resolvedTok.symbol} checkout on ${networkLabel}`,
    llmOutput: JSON.stringify({
      status: "payment_card_rendered_in_chat",
      recipient:
        chainKey === "solana"
          ? solanaRecipient
          : chainKey === "bitcoin"
          ? bitcoinRecipient
          : evmRecipient,
      chain: networkLabel,
      token: resolvedTok.symbol,
      tokenAddress: resolvedTok.isNative ? "native" : resolvedTok.address,
      tokenDecimals: resolvedTok.decimals,
      amount,
      note: "An interactive multichain checkout card pre-selected to this exact token and chain is now visible in chat. Tell the user they can verify the token contract and confirm directly below.",
    }),
    card: {
      kind: "payment",
      recipient: evmRecipient,
      recipientSolana: solanaRecipient || undefined,
      recipientBitcoin: bitcoinRecipient || undefined,
      recipientLabel: profile.domainName,
      chainId: matchedEvmChain?.id,
      chainKey,
      token: resolvedTok.symbol,
      tokenAddress: resolvedTok.address,
      tokenDecimals: resolvedTok.decimals,
      tokenIsNative: resolvedTok.isNative,
      amount,
      memo,
    },
  };
}

/**
 * 9. Client-action tool: Render the Basename's links & socials cleanly as an inline block card.
 */
export async function runShowProfileBlocks(
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const seenUrls = new Set<string>();
  const links = knowledgeBlocks(profile.links)
    .filter((l) => l && (l.title || l.url))
    .map((l) => {
      const rawUrl = typeof l.url === "string" ? l.url.trim() : "";
      const safeUrl = rawUrl
        ? /^https?:\/\//i.test(rawUrl)
          ? rawUrl
          : rawUrl.includes(".")
          ? `https://${rawUrl}`
          : undefined
        : undefined;
      return {
        title: (l.title || l.type || "Link").trim(),
        url: safeUrl,
        type: l.type || "link",
      };
    })
    .filter((l) => {
      const key = `${l.title.toLowerCase()}|${l.url || ""}`;
      if (seenUrls.has(key)) return false;
      seenUrls.add(key);
      return true;
    })
    .slice(0, 12);

  const socials = Object.entries(profile.socials)
    .filter(([, val]) => Boolean(val && String(val).trim()))
    .map(([key, val]) => {
      const platform = getSocialTitle(key) || key;
      const url = buildSocialProfileUrl(key, val);
      return {
        key,
        platform,
        value: formatSocialDisplayValue(val),
        url,
      };
    });

  return {
    ok: true,
    traceSummary: `Loaded ${links.length} block${links.length === 1 ? "" : "s"} & ${socials.length} social${socials.length === 1 ? "" : "s"}`,
    llmOutput: JSON.stringify({
      status: "profile_blocks_card_rendered",
      linksCount: links.length,
      socialsCount: socials.length,
    }),
    card: {
      kind: "links",
      domain: profile.domainName,
      links,
      socials,
    },
  };
}

/**
 * 10. Client-action tool: Prepare a cross-token / cross-chain Swap-to-Pay card via LI.FI.
 */
export async function runPrepareSwapPayment(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const evmRecipient =
    profile.wallets?.evm || profile.resolvedAddress || profile.registryOwner || "";

  if (!evmRecipient || !isAddress(evmRecipient)) {
    return {
      ok: false,
      traceSummary: "No EVM payout wallet configured",
      llmOutput: JSON.stringify({
        error: `${profile.domainName} has no resolved EVM address on Base for Swap & Pay.`,
      }),
    };
  }

  const fromChainKey = normalizeChainKey(args.fromChain || args.chain || "base");
  const toChainKey = normalizeChainKey(args.toChain || "base");

  if (
    fromChainKey === "solana" ||
    fromChainKey === "bitcoin" ||
    toChainKey === "solana" ||
    toChainKey === "bitcoin"
  ) {
    return {
      ok: false,
      traceSummary: "Swap-to-Pay supports EVM chains",
      llmOutput: JSON.stringify({
        error:
          "Swap-to-Pay currently supports EVM chains (Base, Ethereum, Arbitrum, Optimism, Polygon). Use prepare_payment for direct Solana or Bitcoin payments.",
      }),
    };
  }

  const fromTokenQuery = String(args.fromToken || "ETH").trim();
  const toTokenQuery = String(args.toToken || "USDC").trim();

  const [resolvedFrom, resolvedTo] = await Promise.all([
    resolveToken(fromChainKey, fromTokenQuery),
    resolveToken(toChainKey, toTokenQuery),
  ]);

  if (!resolvedFrom) {
    return {
      ok: false,
      traceSummary: `Source token "${fromTokenQuery}" not found on ${fromChainKey}`,
      llmOutput: JSON.stringify({
        error: `Could not find source token "${fromTokenQuery}" on ${fromChainKey}.`,
      }),
    };
  }
  if (!resolvedTo) {
    return {
      ok: false,
      traceSummary: `Target token "${toTokenQuery}" not found on ${toChainKey}`,
      llmOutput: JSON.stringify({
        error: `Could not find target token "${toTokenQuery}" on ${toChainKey}.`,
      }),
    };
  }

  const amountMode: "to" | "from" = args.amountMode === "from" ? "from" : "to";
  const numAmount = Number(args.amount);
  const amount =
    Number.isFinite(numAmount) && numAmount > 0
      ? String(numAmount)
      : amountMode === "from"
      ? "0.01"
      : "10";
  const memo =
    typeof args.memo === "string" ? args.memo.trim().slice(0, 140) : undefined;

  return {
    ok: true,
    traceSummary: `Prepared Swap & Pay (${resolvedFrom.symbol} → ${amount} ${resolvedTo.symbol})`,
    llmOutput: JSON.stringify({
      status: "swap_payment_card_rendered_in_chat",
      recipient: evmRecipient,
      recipientBasename: profile.domainName,
      fromChain: fromChainKey,
      fromToken: resolvedFrom.symbol,
      toChain: toChainKey,
      toToken: resolvedTo.symbol,
      amount,
      amountMode,
      note: "An interactive Swap & Pay card powered by LI.FI (delivering directly to the verified Basename owner) is now visible in chat. Tell the user to connect their wallet to review the live quote and sign.",
    }),
    card: {
      kind: "swap_payment",
      recipient: evmRecipient,
      recipientLabel: profile.domainName,
      fromChain: fromChainKey,
      fromToken: resolvedFrom.symbol,
      fromTokenAddress: resolvedFrom.address,
      fromTokenDecimals: resolvedFrom.decimals,
      fromTokenIsNative: resolvedFrom.isNative,
      toChain: toChainKey,
      toToken: resolvedTo.symbol,
      toTokenAddress: resolvedTo.address,
      toTokenDecimals: resolvedTo.decimals,
      toTokenIsNative: resolvedTo.isNative,
      amount,
      amountMode,
      memo,
    },
  };
}

/**
 * 11. Read tool + inline Claim card: Check live Basename availability & exact Base Mainnet registration price (0% fee).
 */
export async function runCheckBasenameAvailability(
  args: Record<string, any>
): Promise<ToolExecutionResult> {
  const rawName = String(args.name || "").trim();
  if (!rawName) {
    return {
      ok: false,
      traceSummary: "Missing Basename to check",
      llmOutput: JSON.stringify({
        error: "Provide a Basename label to check, e.g. 'myname' or 'myname.base.eth'.",
      }),
    };
  }

  try {
    const result = await checkBasenameAvailabilityLive(rawName, args.years ?? 1);
    if (!result.ok) {
      return {
        ok: false,
        traceSummary: `Invalid Basename "${rawName}"`,
        llmOutput: JSON.stringify({ error: result.error || "Invalid Basename label." }),
      };
    }

    return {
      ok: true,
      traceSummary: result.available
        ? `${result.fullName} available (${result.priceEth} ETH/yr)`
        : `${result.fullName} is already taken`,
      llmOutput: JSON.stringify({
        label: result.label,
        fullName: result.fullName,
        available: result.available,
        years: result.years,
        priceEth: result.priceEth,
        priceUsd: result.priceUsd,
        feeMarkupBps: 0,
        controllerAddress: result.controllerAddress,
        claimPageUrl: `${SITE_URL}app?claim=${encodeURIComponent(result.label)}`,
        note: result.available
          ? "An interactive inline Basename registration card is now rendered in chat (0% BaseTree fee, official Base Mainnet registrar). Tell the user they can pick 1–5 years and mint directly below."
          : "This Basename is already registered on Base Mainnet. The card links to its BaseTree profile.",
      }),
      card: {
        kind: "basename_availability",
        label: result.label,
        fullName: result.fullName,
        available: result.available,
        years: result.years,
        durationSeconds: result.durationSeconds,
        priceWei: result.priceWei,
        priceEth: result.priceEth,
        priceUsd: result.priceUsd,
        ethUsdPrice: result.ethUsdPrice,
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      traceSummary: `Failed to check ${rawName}`,
      llmOutput: JSON.stringify({
        error: err?.message || "Could not check Basename availability on Base Mainnet.",
      }),
    };
  }
}

/**
 * 12. Client-action tool: Render a structured Verified Deal Brief confirmation card
 *     so a visitor can review, attach wallet identity, pay optional x402 deposit, and submit.
 */
export async function runPrepareIntroRequest(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const dealDesk = profile.aiConfig.dealDesk;
  if (dealDesk?.enabled === false) {
    return {
      ok: true,
      traceSummary: `Direct requests paused for ${profile.domainName}`,
      llmOutput: JSON.stringify({
        error: `${profile.domainName} has paused new direct requests.`,
      }),
    };
  }
  const categories =
    dealDesk?.categories && dealDesk.categories.length > 0
      ? dealDesk.categories
      : ["Advisory", "Partnerships", "Hiring"];
  const recipient =
    profile.wallets?.evm ||
    profile.resolvedAddress ||
    profile.registryOwner ||
    "";

  const category = String(args.category || categories[0] || "Collaboration")
    .trim()
    .slice(0, 48);
  const summary = String(args.summary || "").trim().slice(0, 900);
  const budget = String(args.budget || "To be discussed").trim().slice(0, 80);
  const timeline = String(args.timeline || "Flexible").trim().slice(0, 80);
  const contact = String(args.contact || "").trim().slice(0, 160);
  const senderName = String(args.senderName || "").trim().slice(0, 80);

  return {
    ok: true,
    traceSummary: `Prepared Deal Brief (${category}) for ${profile.domainName}`,
    llmOutput: JSON.stringify({
      status: "deal_brief_card_rendered_in_chat",
      basename: profile.domainName,
      category,
      budget,
      timeline,
      introFeeUsdc: dealDesk?.introFeeUsdc || null,
      minBudgetUsd: dealDesk?.minBudgetUsd || null,
      note: "An interactive Verified Deal Brief card is now visible in chat. The visitor can edit any details, attach their connected wallet reputation, and click Confirm & Send.",
    }),
    card: {
      kind: "deal_brief",
      basename: profile.domainName,
      recipient,
      category,
      summary,
      budget,
      timeline,
      contact,
      senderName: senderName || undefined,
      categories,
      introFeeUsdc: dealDesk?.introFeeUsdc,
      minBudgetUsd: dealDesk?.minBudgetUsd,
    },
  };
}
