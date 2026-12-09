import {
  createPublicClient,
  formatUnits,
  http,
  isAddress,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { arbitrum, base, mainnet, optimism, polygon } from "viem/chains";

export const NATIVE_TOKEN_ADDRESS =
  "0x0000000000000000000000000000000000000000" as const;

export const DEFAULT_SWAP_SLIPPAGE = 0.005; // 0.5%
export const MIN_SWAP_SLIPPAGE = 0.001; // 0.1%
export const MAX_SWAP_SLIPPAGE = 0.03; // 3.0% ceiling
export const QUOTE_TTL_MS = 45_000;

/**
 * Strict LI.FI router allowlist enforced before returning any transactionRequest.
 */
export const ALLOWED_LIFI_ROUTERS = new Set<string>([
  "0x1231deb6f5749ef6ce6943a275a1d3e7486f4eae", // LI.FI Diamond (all major EVM chains)
  "0xa5f565650890fba1824ee0f21ebbbf660a179934", // Relay Depository
  "0xf70da97812cb96acdf810712aa562db8dfa3dbef", // Relay Solver/Depository
]);

const CHAIN_META_BY_ID: Record<
  number,
  { id: number; key: string; name: string; chain: any; publicRpc: string }
> = {
  8453: {
    id: 8453,
    key: "base",
    name: "Base",
    chain: base,
    publicRpc: "https://mainnet.base.org",
  },
  1: {
    id: 1,
    key: "ethereum",
    name: "Ethereum",
    chain: mainnet,
    publicRpc: "https://eth.llamarpc.com",
  },
  42161: {
    id: 42161,
    key: "arbitrum",
    name: "Arbitrum",
    chain: arbitrum,
    publicRpc: "https://arb1.arbitrum.io/rpc",
  },
  10: {
    id: 10,
    key: "optimism",
    name: "Optimism",
    chain: optimism,
    publicRpc: "https://mainnet.optimism.io",
  },
  137: {
    id: 137,
    key: "polygon",
    name: "Polygon",
    chain: polygon,
    publicRpc: "https://polygon-rpc.com",
  },
};

const CHAIN_KEY_TO_ID: Record<string, number> = {
  base: 8453,
  "8453": 8453,
  ethereum: 1,
  eth: 1,
  mainnet: 1,
  "1": 1,
  arbitrum: 42161,
  arb: 42161,
  "42161": 42161,
  optimism: 10,
  op: 10,
  "10": 10,
  polygon: 137,
  matic: 137,
  pol: 137,
  "137": 137,
};

const ERC20_DECIMALS_ABI = [
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

export interface SwapQuoteRequestInput {
  fromChain: number | string;
  toChain: number | string;
  fromToken: string;
  toToken: string;
  fromTokenDecimals?: number;
  toTokenDecimals?: number;
  /** Human-readable decimal amount, e.g. "10" for 10 USDC or "0.01" for 0.01 ETH */
  amount: string;
  /** "to" quotes exact recipient output (e.g. pay 10 USDC); "from" quotes exact sender spend */
  amountMode?: "from" | "to";
  fromAddress: string;
  toAddress: string;
  /** Decimal fraction (e.g. 0.005 for 0.5%) or percentage (> 0.25 treated as %, e.g. 1 -> 0.01) */
  slippage?: number;
}

export interface NormalizedSwapQuoteParams {
  fromChainId: number;
  toChainId: number;
  fromTokenAddress: Address;
  toTokenAddress: Address;
  amount: string;
  amountMode: "from" | "to";
  fromAddress: Address;
  toAddress: Address;
  slippage: number;
  fromTokenDecimals?: number;
  toTokenDecimals?: number;
}

export interface SwapQuoteResult {
  ok: true;
  provider: "lifi";
  tool: string;
  toolName: string;
  fromChainId: number;
  toChainId: number;
  fromToken: {
    address: string;
    symbol: string;
    name: string;
    decimals: number;
    logoURI?: string;
    priceUSD?: string;
  };
  toToken: {
    address: string;
    symbol: string;
    name: string;
    decimals: number;
    logoURI?: string;
    priceUSD?: string;
  };
  fromAmount: string;
  fromAmountFormatted: string;
  fromAmountUSD: string | null;
  toAmount: string;
  toAmountFormatted: string;
  toAmountMin: string;
  toAmountMinFormatted: string;
  toAmountUSD: string | null;
  gasCostUSD: string | null;
  executionDurationSec: number;
  slippage: number;
  fromAddress: Address;
  toAddress: Address;
  approvalAddress: Address | null;
  transactionRequest: {
    to: Address;
    data: Hex;
    value: string;
    chainId: number;
    gasLimit?: string;
  };
  expiresAt: number;
}

export interface SwapQuoteError {
  ok: false;
  error: string;
  code:
    | "INVALID_PARAMS"
    | "UNSUPPORTED_CHAIN"
    | "UNTRUSTED_ROUTER"
    | "RECIPIENT_MISMATCH"
    | "NO_ROUTE"
    | "UPSTREAM_ERROR";
}

export type SwapQuoteResponse = SwapQuoteResult | SwapQuoteError;

export function resolveSupportedEvmChainId(input: number | string): number | null {
  const key = String(input ?? "").trim().toLowerCase();
  const id = CHAIN_KEY_TO_ID[key];
  return id && CHAIN_META_BY_ID[id] ? id : null;
}

/**
 * Clamps slippage strictly inside [0.1%, 3.0%], defaulting to 0.5%.
 * Accepts either decimal fraction (0.005) or percent (0.5 -> 0.005 when > 0.25).
 */
export function clampSlippage(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_SWAP_SLIPPAGE;
  }
  const normalized = raw > 0.25 ? raw / 100 : raw;
  if (normalized < MIN_SWAP_SLIPPAGE) return MIN_SWAP_SLIPPAGE;
  if (normalized > MAX_SWAP_SLIPPAGE) return MAX_SWAP_SLIPPAGE;
  return Number(normalized.toFixed(4));
}

export function normalizeTokenAddress(raw: string): Address | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower === "native" ||
    lower === "eth" ||
    lower === "pol" ||
    lower === "matic" ||
    lower === NATIVE_TOKEN_ADDRESS ||
    lower === "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"
  ) {
    return NATIVE_TOKEN_ADDRESS;
  }
  if (isAddress(trimmed)) {
    return trimmed as Address;
  }
  return null;
}

export function normalizeSwapQuoteInput(
  input: SwapQuoteRequestInput
): { ok: true; params: NormalizedSwapQuoteParams } | SwapQuoteError {
  const fromChainId = resolveSupportedEvmChainId(input.fromChain);
  if (!fromChainId) {
    return {
      ok: false,
      code: "UNSUPPORTED_CHAIN",
      error: `Unsupported source chain "${input.fromChain}". Supported: Base, Ethereum, Arbitrum, Optimism, Polygon.`,
    };
  }
  const toChainId = resolveSupportedEvmChainId(input.toChain);
  if (!toChainId) {
    return {
      ok: false,
      code: "UNSUPPORTED_CHAIN",
      error: `Unsupported destination chain "${input.toChain}". Supported: Base, Ethereum, Arbitrum, Optimism, Polygon.`,
    };
  }

  const fromTokenAddress = normalizeTokenAddress(input.fromToken);
  const toTokenAddress = normalizeTokenAddress(input.toToken);
  if (!fromTokenAddress || !toTokenAddress) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Both source and destination token addresses must be valid EVM addresses or 'native'.",
    };
  }

  if (
    fromChainId === toChainId &&
    fromTokenAddress.toLowerCase() === toTokenAddress.toLowerCase()
  ) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Source and destination token are identical — use Direct Pay instead of Swap.",
    };
  }

  if (!isAddress(input.fromAddress)) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Connect a valid sender EVM wallet address to request a live swap quote.",
    };
  }

  if (!isAddress(input.toAddress)) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Valid recipient EVM wallet address is required.",
    };
  }

  const amountStr = String(input.amount ?? "").trim();
  const amountNum = Number(amountStr);
  if (!amountStr || !Number.isFinite(amountNum) || amountNum <= 0) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Amount must be a positive number.",
    };
  }

  const amountMode: "from" | "to" = input.amountMode === "from" ? "from" : "to";

  return {
    ok: true,
    params: {
      fromChainId,
      toChainId,
      fromTokenAddress,
      toTokenAddress,
      amount: amountStr,
      amountMode,
      fromAddress: input.fromAddress as Address,
      toAddress: input.toAddress as Address,
      slippage: clampSlippage(input.slippage),
      fromTokenDecimals:
        typeof input.fromTokenDecimals === "number"
          ? input.fromTokenDecimals
          : undefined,
      toTokenDecimals:
        typeof input.toTokenDecimals === "number"
          ? input.toTokenDecimals
          : undefined,
    },
  };
}

/**
 * Validates the raw LI.FI quote response against BaseTree's trust boundaries:
 * - `transactionRequest.to` MUST be in `ALLOWED_LIFI_ROUTERS`
 * - `action.toAddress` MUST match the verified Basename owner address
 */
export function validateAndFormatLifiQuote(
  raw: any,
  expected: {
    fromAddress: Address;
    toAddress: Address;
    fromChainId: number;
    toChainId: number;
    slippage: number;
  },
  nowMs: number = Date.now()
): SwapQuoteResponse {
  const tx = raw?.transactionRequest;
  const action = raw?.action;
  const estimate = raw?.estimate;

  if (!tx || !tx.to || !tx.data || !action || !estimate) {
    return {
      ok: false,
      code: "NO_ROUTE",
      error: "LI.FI returned an incomplete quote payload.",
    };
  }

  const routerAddr = String(tx.to).toLowerCase();
  if (!isAddress(tx.to) || !ALLOWED_LIFI_ROUTERS.has(routerAddr)) {
    return {
      ok: false,
      code: "UNTRUSTED_ROUTER",
      error: `Blocked swap quote targeting unverified router contract (${tx.to}).`,
    };
  }

  const quotedRecipient = String(action.toAddress || "").toLowerCase();
  if (quotedRecipient !== expected.toAddress.toLowerCase()) {
    return {
      ok: false,
      code: "RECIPIENT_MISMATCH",
      error: "Quote recipient address did not match the verified Basename wallet.",
    };
  }

  const fromDec = Number(action.fromToken?.decimals ?? 18);
  const toDec = Number(action.toToken?.decimals ?? 6);
  const fromAmtRaw = String(action.fromAmount || "0");
  const toAmtRaw = String(estimate.toAmount || "0");
  const toAmtMinRaw = String(estimate.toAmountMin || toAmtRaw);

  const fmtCompact = (rawVal: string, dec: number) => {
    try {
      const n = Number(formatUnits(BigInt(rawVal), dec));
      if (!Number.isFinite(n)) return "0";
      if (n >= 100) return n.toFixed(2);
      if (n >= 1) return n.toFixed(4);
      return n.toFixed(6);
    } catch {
      return "0";
    }
  };

  let gasCostUSD: string | null = null;
  if (Array.isArray(estimate.gasCosts) && estimate.gasCosts.length > 0) {
    const totalGas = estimate.gasCosts.reduce(
      (sum: number, item: any) => sum + (Number(item?.amountUSD) || 0),
      0
    );
    if (totalGas > 0) {
      gasCostUSD = totalGas < 0.01 ? "<$0.01" : `$${totalGas.toFixed(2)}`;
    }
  }

  const approvalAddress =
    estimate.approvalAddress && isAddress(estimate.approvalAddress)
      ? (estimate.approvalAddress as Address)
      : null;

  return {
    ok: true,
    provider: "lifi",
    tool: String(raw.tool || "lifi"),
    toolName: String(raw.toolDetails?.name || raw.tool || "LI.FI Router"),
    fromChainId: Number(tx.chainId || expected.fromChainId),
    toChainId: expected.toChainId,
    fromToken: {
      address: String(action.fromToken?.address || NATIVE_TOKEN_ADDRESS),
      symbol: String(action.fromToken?.symbol || "TOKEN"),
      name: String(action.fromToken?.name || "Token"),
      decimals: fromDec,
      logoURI: action.fromToken?.logoURI,
      priceUSD: action.fromToken?.priceUSD,
    },
    toToken: {
      address: String(action.toToken?.address || NATIVE_TOKEN_ADDRESS),
      symbol: String(action.toToken?.symbol || "USDC"),
      name: String(action.toToken?.name || "USDC"),
      decimals: toDec,
      logoURI: action.toToken?.logoURI,
      priceUSD: action.toToken?.priceUSD,
    },
    fromAmount: fromAmtRaw,
    fromAmountFormatted: fmtCompact(fromAmtRaw, fromDec),
    fromAmountUSD: estimate.fromAmountUSD
      ? Number(estimate.fromAmountUSD).toFixed(2)
      : null,
    toAmount: toAmtRaw,
    toAmountFormatted: fmtCompact(toAmtRaw, toDec),
    toAmountMin: toAmtMinRaw,
    toAmountMinFormatted: fmtCompact(toAmtMinRaw, toDec),
    toAmountUSD: estimate.toAmountUSD
      ? Number(estimate.toAmountUSD).toFixed(2)
      : null,
    gasCostUSD,
    executionDurationSec: Number(estimate.executionDuration || 0),
    slippage: expected.slippage,
    fromAddress: expected.fromAddress,
    toAddress: expected.toAddress,
    approvalAddress,
    transactionRequest: {
      to: tx.to as Address,
      data: tx.data as Hex,
      value: String(tx.value || "0x0"),
      chainId: Number(tx.chainId || expected.fromChainId),
      gasLimit: tx.gasLimit ? String(tx.gasLimit) : undefined,
    },
    expiresAt: nowMs + QUOTE_TTL_MS,
  };
}

async function readOnChainDecimals(
  chainId: number,
  tokenAddress: Address,
  fallback?: number
): Promise<number> {
  if (tokenAddress.toLowerCase() === NATIVE_TOKEN_ADDRESS) return 18;
  const meta = CHAIN_META_BY_ID[chainId];
  if (!meta) return fallback ?? 18;
  try {
    const client = createPublicClient({
      chain: meta.chain,
      transport: http(meta.publicRpc),
    });
    const dec = await client.readContract({
      address: tokenAddress,
      abi: ERC20_DECIMALS_ABI,
      functionName: "decimals",
    });
    if (typeof dec === "number" && dec >= 0 && dec <= 36) return dec;
  } catch {
    // Fall back to provided decimals
  }
  return fallback ?? 18;
}

async function fetchLifiTokenPriceUsd(
  chainId: number,
  tokenAddress: Address,
  fetchFn: typeof fetch
): Promise<{ priceUsd: number; decimals: number } | null> {
  try {
    const url = `https://li.quest/v1/token?chain=${chainId}&token=${encodeURIComponent(
      tokenAddress
    )}`;
    const res = await fetchFn(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const priceUsd = Number(data?.priceUSD);
    const decimals = Number(data?.decimals);
    if (Number.isFinite(priceUsd) && priceUsd > 0 && Number.isFinite(decimals)) {
      return { priceUsd, decimals };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Fetches a verified, non-custodial LI.FI swap-and-deliver quote where `toAddress`
 * is the Basename owner's verified wallet (single-tx swap + direct payout).
 */
export async function fetchSwapToPayQuote(
  input: SwapQuoteRequestInput,
  fetchFn: typeof fetch = fetch
): Promise<SwapQuoteResponse> {
  const normalized = normalizeSwapQuoteInput(input);
  if (!normalized.ok) return normalized;
  const p = normalized.params;

  const [fromDecimals, toDecimals] = await Promise.all([
    readOnChainDecimals(p.fromChainId, p.fromTokenAddress, p.fromTokenDecimals),
    readOnChainDecimals(p.toChainId, p.toTokenAddress, p.toTokenDecimals),
  ]);

  const callLifi = async (
    endpoint: "quote" | "quote/toAmount",
    amountField: "fromAmount" | "toAmount",
    baseUnitAmount: string
  ) => {
    const url = new URL(`https://li.quest/v1/${endpoint}`);
    url.searchParams.set("fromChain", String(p.fromChainId));
    url.searchParams.set("toChain", String(p.toChainId));
    url.searchParams.set("fromToken", p.fromTokenAddress);
    url.searchParams.set("toToken", p.toTokenAddress);
    url.searchParams.set(amountField, baseUnitAmount);
    url.searchParams.set("fromAddress", p.fromAddress);
    url.searchParams.set("toAddress", p.toAddress);
    url.searchParams.set("slippage", String(p.slippage));
    url.searchParams.set("integrator", "basetree");

    const res = await fetchFn(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, body };
  };

  try {
    if (p.amountMode === "to") {
      const targetBaseUnits = parseUnits(p.amount, toDecimals).toString();
      const exactOut = await callLifi("quote/toAmount", "toAmount", targetBaseUnits);
      if (exactOut.ok) {
        return validateAndFormatLifiQuote(exactOut.body, {
          fromAddress: p.fromAddress,
          toAddress: p.toAddress,
          fromChainId: p.fromChainId,
          toChainId: p.toChainId,
          slippage: p.slippage,
        });
      }

      // Fallback for cross-chain routes where /v1/quote/toAmount isn't supported:
      // convert target USD output to an estimated fromAmount (+1.5% buffer) and call /v1/quote.
      const [fromPriceInfo, toPriceInfo] = await Promise.all([
        fetchLifiTokenPriceUsd(p.fromChainId, p.fromTokenAddress, fetchFn),
        fetchLifiTokenPriceUsd(p.toChainId, p.toTokenAddress, fetchFn),
      ]);
      if (fromPriceInfo && toPriceInfo) {
        const targetUsd = Number(p.amount) * toPriceInfo.priceUsd;
        const estimatedFromTokens = (targetUsd * 1.015) / fromPriceInfo.priceUsd;
        if (Number.isFinite(estimatedFromTokens) && estimatedFromTokens > 0) {
          const fromAmtStr = estimatedFromTokens.toFixed(
            Math.min(fromDecimals, 8)
          );
          const fallbackUnits = parseUnits(fromAmtStr, fromDecimals).toString();
          const fallbackQuote = await callLifi("quote", "fromAmount", fallbackUnits);
          if (fallbackQuote.ok) {
            return validateAndFormatLifiQuote(fallbackQuote.body, {
              fromAddress: p.fromAddress,
              toAddress: p.toAddress,
              fromChainId: p.fromChainId,
              toChainId: p.toChainId,
              slippage: p.slippage,
            });
          }
          return {
            ok: false,
            code: "NO_ROUTE",
            error:
              fallbackQuote.body?.message ||
              "No swap route found for this token pair right now.",
          };
        }
      }

      return {
        ok: false,
        code: "NO_ROUTE",
        error:
          exactOut.body?.message ||
          "No swap route available for this pair and amount.",
      };
    }

    const fromBaseUnits = parseUnits(p.amount, fromDecimals).toString();
    const exactIn = await callLifi("quote", "fromAmount", fromBaseUnits);
    if (!exactIn.ok) {
      return {
        ok: false,
        code: exactIn.status >= 500 ? "UPSTREAM_ERROR" : "NO_ROUTE",
        error:
          exactIn.body?.message ||
          `No swap route found (HTTP ${exactIn.status}).`,
      };
    }

    return validateAndFormatLifiQuote(exactIn.body, {
      fromAddress: p.fromAddress,
      toAddress: p.toAddress,
      fromChainId: p.fromChainId,
      toChainId: p.toChainId,
      slippage: p.slippage,
    });
  } catch (err: any) {
    return {
      ok: false,
      code: "UPSTREAM_ERROR",
      error: err?.message || "Could not reach LI.FI quote service.",
    };
  }
}
