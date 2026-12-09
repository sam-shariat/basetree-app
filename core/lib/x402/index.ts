import {
  createPublicClient,
  formatUnits,
  http,
  isAddress,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { base } from "viem/chains";

/**
 * BaseTree x402 Micropayment Protocol Constants (Base Mainnet USDC).
 * 100% non-custodial: payments settle directly from visitor to Basename owner on Base.
 */
export const X402_VERSION = 1 as const;
export const X402_BASE_CHAIN_ID = 8453 as const;
export const X402_BASE_NETWORK = "base" as const;
export const X402_BASE_CAIP2 = "eip155:8453" as const;
export const X402_BASE_USDC_ADDRESS =
  "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;
export const X402_USDC_DECIMALS = 6 as const;

export const X402_MIN_PRICE_USDC = 0.01;
export const X402_MAX_PRICE_USDC = 1000;

/** Canonical ERC-20 Transfer(address indexed from, address indexed to, uint256 value) topic0 */
export const ERC20_TRANSFER_TOPIC =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef" as const;

/**
 * Sanitizes a user/owner USDC price string (e.g. "$0.25", "1", "2.5") into a
 * normalized 2-decimal string ("0.25", "1.00", "2.50") or undefined if invalid.
 */
export function normalizeX402PriceUsdc(raw?: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const cleaned = String(raw).trim().replace(/^\$/, "").replace(/,/g, "");
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return undefined;
  if (num < X402_MIN_PRICE_USDC || num > X402_MAX_PRICE_USDC) return undefined;
  return num.toFixed(2);
}

/**
 * Converts a normalized USDC decimal string ("0.25") into 6-decimal atomic units (250000n).
 */
export function usdcToAtomicUnits(priceUsdc: string): bigint {
  const normalized = normalizeX402PriceUsdc(priceUsdc);
  if (!normalized) {
    throw new Error(`Invalid USDC price: "${priceUsdc}"`);
  }
  return parseUnits(normalized, X402_USDC_DECIMALS);
}

export interface X402PaymentRequirement {
  scheme: "exact";
  network: "base";
  caip2: "eip155:8453";
  chainId: 8453;
  maxAmountRequired: string;
  amountUsdc: string;
  resource: string;
  description: string;
  mimeType: string;
  payTo: Address;
  maxTimeoutSeconds: number;
  asset: Address;
  extra: {
    name: "USD Coin";
    version: "2";
    symbol: "USDC";
    decimals: 6;
    skillId?: string;
    skillCommand?: string;
    skillLabel?: string;
    basename?: string;
  };
}

export interface X402ChallengePayload {
  x402Version: 1;
  error: string;
  accepts: [X402PaymentRequirement];
}

export function buildX402Challenge(params: {
  recipient: string;
  amountUsdc: string;
  resource: string;
  description: string;
  mimeType?: string;
  skillId?: string;
  skillCommand?: string;
  skillLabel?: string;
  basename?: string;
}): X402ChallengePayload {
  if (!isAddress(params.recipient)) {
    throw new Error("Valid Base EVM payout address is required for x402 challenge.");
  }
  const normalizedPrice = normalizeX402PriceUsdc(params.amountUsdc);
  if (!normalizedPrice) {
    throw new Error(`Invalid x402 USDC amount: "${params.amountUsdc}"`);
  }
  const atomic = usdcToAtomicUnits(normalizedPrice);

  return {
    x402Version: X402_VERSION,
    error: `Payment Required: ${normalizedPrice} USDC on Base to unlock ${params.skillCommand || "this skill"}.`,
    accepts: [
      {
        scheme: "exact",
        network: X402_BASE_NETWORK,
        caip2: X402_BASE_CAIP2,
        chainId: X402_BASE_CHAIN_ID,
        maxAmountRequired: atomic.toString(),
        amountUsdc: normalizedPrice,
        resource: params.resource,
        description: params.description,
        mimeType: params.mimeType || "text/event-stream",
        payTo: params.recipient as Address,
        maxTimeoutSeconds: 300,
        asset: X402_BASE_USDC_ADDRESS,
        extra: {
          name: "USD Coin",
          version: "2",
          symbol: "USDC",
          decimals: X402_USDC_DECIMALS,
          skillId: params.skillId,
          skillCommand: params.skillCommand,
          skillLabel: params.skillLabel,
          basename: params.basename,
        },
      },
    ],
  };
}

export function encodeX402ChallengeHeader(challenge: X402ChallengePayload): string {
  return Buffer.from(JSON.stringify(challenge), "utf8").toString("base64");
}

const TX_HASH_REGEX = /^0x[0-9a-fA-F]{64}$/;

/**
 * Extracts a Base transaction hash proof from either the standard `X-PAYMENT`
 * header (raw 0x hash, JSON, or base64 JSON) or `paymentTxHash` body field.
 */
export function extractX402PaymentTxHash(
  headers: Record<string, string | string[] | undefined>,
  body?: Record<string, any> | null
): Hex | null {
  const fromBody =
    typeof body?.paymentTxHash === "string" ? body.paymentTxHash.trim() : "";
  if (TX_HASH_REGEX.test(fromBody)) {
    return fromBody as Hex;
  }

  const rawHeader = headers["x-payment"] ?? headers["X-PAYMENT"];
  const headerVal = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (typeof headerVal !== "string" || !headerVal.trim()) return null;

  const trimmed = headerVal.trim();
  if (TX_HASH_REGEX.test(trimmed)) {
    return trimmed as Hex;
  }

  // Try raw JSON or base64-encoded JSON x402 payment header
  const candidates = [trimmed];
  try {
    const decoded = Buffer.from(trimmed, "base64").toString("utf8");
    if (decoded.startsWith("{")) candidates.push(decoded);
  } catch {
    // ignore
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      const hash =
        parsed?.txHash ||
        parsed?.transaction ||
        parsed?.hash ||
        parsed?.payload?.txHash ||
        parsed?.payload?.transaction;
      if (typeof hash === "string" && TX_HASH_REGEX.test(hash.trim())) {
        return hash.trim() as Hex;
      }
    } catch {
      // ignore non-JSON
    }
  }

  return null;
}

export interface ReceiptLogLike {
  address: string;
  topics: readonly string[];
  data: string;
}

export interface TransactionReceiptLike {
  status: "success" | "reverted" | string;
  from?: string;
  logs: readonly ReceiptLogLike[];
}

export type X402VerificationResult =
  | {
      ok: true;
      txHash: Hex;
      payer: Address | null;
      recipient: Address;
      amountAtomic: string;
      amountUsdc: string;
    }
  | {
      ok: false;
      code:
        | "INVALID_TX_HASH"
        | "REPLAYED_TX"
        | "TX_NOT_FOUND"
        | "TX_REVERTED"
        | "NO_MATCHING_TRANSFER"
        | "UNDERPAID"
        | "RPC_ERROR";
      error: string;
    };

/**
 * In-memory replay guard tracking consumed Base USDC payment txHashes.
 * Prevents a single USDC transfer from unlocking multiple distinct skill invocations.
 */
export class X402ReplayGuard {
  private readonly consumed = new Map<string, number>();
  private readonly maxEntries: number;

  constructor(maxEntries = 10_000) {
    this.maxEntries = maxEntries;
  }

  has(txHash: string): boolean {
    return this.consumed.has(txHash.toLowerCase());
  }

  consume(txHash: string): void {
    const key = txHash.toLowerCase();
    if (this.consumed.size >= this.maxEntries) {
      const oldestKey = this.consumed.keys().next().value;
      if (oldestKey) this.consumed.delete(oldestKey);
    }
    this.consumed.set(key, Date.now());
  }

  clear(): void {
    this.consumed.clear();
  }
}

export const globalX402ReplayGuard = new X402ReplayGuard();

function decodeTopicAddress(topic?: string): Address | null {
  if (!topic || !/^0x[0-9a-fA-F]{64}$/.test(topic)) return null;
  const addr = `0x${topic.slice(26)}`;
  return isAddress(addr) ? (addr as Address) : null;
}

function createBaseReceiptClient() {
  const alchemyKey =
    process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API || "";
  const rpcUrl = alchemyKey
    ? `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`
    : "https://mainnet.base.org";
  return createPublicClient({
    chain: base,
    transport: http(rpcUrl),
  });
}

/**
 * Fail-closed Base Mainnet USDC payment verifier.
 * Verifies:
 * 1. Valid 32-byte txHash not previously consumed (replay protection)
 * 2. Receipt exists on Base Mainnet (8453) with `status === "success"`
 * 3. Canonical Base USDC (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) `Transfer` log(s)
 *    directed to `expectedRecipient` summing to `>= minAmountUsdc` (6 decimals)
 */
export async function verifyBaseUsdcPaymentReceipt(
  params: {
    txHash: string;
    expectedRecipient: string;
    minAmountUsdc: string;
  },
  deps?: {
    getReceipt?: (txHash: Hex) => Promise<TransactionReceiptLike | null>;
    replayGuard?: X402ReplayGuard;
  }
): Promise<X402VerificationResult> {
  const txHashClean = String(params.txHash || "").trim();
  if (!TX_HASH_REGEX.test(txHashClean)) {
    return {
      ok: false,
      code: "INVALID_TX_HASH",
      error: "Invalid Base transaction hash format.",
    };
  }

  if (!isAddress(params.expectedRecipient)) {
    return {
      ok: false,
      code: "NO_MATCHING_TRANSFER",
      error: "Skill owner does not have a valid Base USDC payout address.",
    };
  }

  let requiredAtomic: bigint;
  try {
    requiredAtomic = usdcToAtomicUnits(params.minAmountUsdc);
  } catch {
    return {
      ok: false,
      code: "UNDERPAID",
      error: "Invalid skill price configuration.",
    };
  }

  const guard = deps?.replayGuard ?? globalX402ReplayGuard;
  if (guard.has(txHashClean)) {
    return {
      ok: false,
      code: "REPLAYED_TX",
      error:
        "This Base USDC payment transaction has already been redeemed. Submit a new payment to run again.",
    };
  }

  let receipt: TransactionReceiptLike | null = null;
  try {
    if (deps?.getReceipt) {
      receipt = await deps.getReceipt(txHashClean as Hex);
    } else {
      const client = createBaseReceiptClient();
      // Retry briefly up to 3x if tx just confirmed on Base sequencer
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          receipt = await client.getTransactionReceipt({
            hash: txHashClean as Hex,
          });
          if (receipt) break;
        } catch {
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 1200));
          }
        }
      }
    }
  } catch (err: any) {
    return {
      ok: false,
      code: "RPC_ERROR",
      error:
        err?.message || "Could not verify payment receipt on Base Mainnet RPC.",
    };
  }

  if (!receipt) {
    return {
      ok: false,
      code: "TX_NOT_FOUND",
      error:
        "Transaction receipt not found on Base Mainnet yet. Wait a moment for confirmation and retry.",
    };
  }

  if (receipt.status !== "success") {
    return {
      ok: false,
      code: "TX_REVERTED",
      error: "Payment transaction reverted on Base Mainnet.",
    };
  }

  const expectedRecipientLower = params.expectedRecipient.toLowerCase();
  const baseUsdcLower = X402_BASE_USDC_ADDRESS.toLowerCase();

  let matchedTotal = 0n;
  let payer: Address | null = null;

  for (const log of receipt.logs || []) {
    if (!log?.address || log.address.toLowerCase() !== baseUsdcLower) continue;
    if (!Array.isArray(log.topics) || log.topics.length < 3) continue;
    if (String(log.topics[0]).toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;

    const toAddr = decodeTopicAddress(log.topics[2]);
    if (!toAddr || toAddr.toLowerCase() !== expectedRecipientLower) continue;

    let value = 0n;
    try {
      value = BigInt(log.data || "0x0");
    } catch {
      continue;
    }

    if (value > 0n) {
      matchedTotal += value;
      if (!payer) {
        payer = decodeTopicAddress(log.topics[1]);
      }
    }
  }

  if (matchedTotal === 0n) {
    return {
      ok: false,
      code: "NO_MATCHING_TRANSFER",
      error: `No Base USDC transfer to ${params.expectedRecipient} was found in this transaction.`,
    };
  }

  if (matchedTotal < requiredAtomic) {
    const paidStr = Number(formatUnits(matchedTotal, X402_USDC_DECIMALS)).toFixed(2);
    return {
      ok: false,
      code: "UNDERPAID",
      error: `Underpaid: received ${paidStr} USDC on Base, but ${params.minAmountUsdc} USDC is required.`,
    };
  }

  guard.consume(txHashClean);

  return {
    ok: true,
    txHash: txHashClean as Hex,
    payer,
    recipient: params.expectedRecipient as Address,
    amountAtomic: matchedTotal.toString(),
    amountUsdc: Number(formatUnits(matchedTotal, X402_USDC_DECIMALS)).toFixed(2),
  };
}
