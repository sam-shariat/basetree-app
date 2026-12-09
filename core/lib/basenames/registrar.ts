import {
  createPublicClient,
  encodeFunctionData,
  formatEther,
  http,
  isAddress,
  namehash,
  type Address,
  type Hex,
} from "viem";
import { base } from "viem/chains";
import { normalize } from "viem/ens";

/**
 * Official Base Mainnet Basenames contracts.
 * Verified on-chain against BaseRegistrar.controllers() and live register() simulations.
 * BaseTree charges 0% fee markup — exact Base registrar ETH cost only.
 */
export const BASENAME_REGISTRAR_CONTROLLER =
  "0xa7d2607c6BD39Ae9521e514026CBB078405Ab322" as const;

export const BASENAME_L2_RESOLVER =
  "0x426fA03fB86E510d0Dd9F70335Cf102a98b10875" as const;

export const BASE_CHAINLINK_ETH_USD_ORACLE =
  "0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70" as const;

/** ENSIP-11 coinType for Base Mainnet (0x80000000 | 8453) */
export const BASE_ENSIP11_COIN_TYPE = 2147492101n;

/** 365.25 days in seconds — safely above MIN_REGISTRATION_DURATION (31536000) */
export const SECONDS_PER_YEAR = 31_557_600n;

export const MIN_BASENAME_LENGTH = 3;
export const MAX_BASENAME_LENGTH = 63;

export const UPGRADEABLE_REGISTRAR_CONTROLLER_ABI = [
  {
    name: "available",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "name", type: "string" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "valid",
    type: "function",
    stateMutability: "pure",
    inputs: [{ name: "name", type: "string" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "registerPrice",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "name", type: "string" },
      { name: "duration", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "rentPrice",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "name", type: "string" },
      { name: "duration", type: "uint256" },
    ],
    outputs: [
      {
        name: "price",
        type: "tuple",
        components: [
          { name: "base", type: "uint256" },
          { name: "premium", type: "uint256" },
        ],
      },
    ],
  },
  {
    name: "register",
    type: "function",
    stateMutability: "payable",
    inputs: [
      {
        name: "request",
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "owner", type: "address" },
          { name: "duration", type: "uint256" },
          { name: "resolver", type: "address" },
          { name: "data", type: "bytes[]" },
          { name: "reverseRecord", type: "bool" },
          { name: "coinTypes", type: "uint256[]" },
          { name: "signatureExpiry", type: "uint256" },
          { name: "signature", type: "bytes" },
        ],
      },
    ],
    outputs: [],
  },
] as const;

export const L2_RESOLVER_RECORD_ABI = [
  {
    name: "setAddr",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "node", type: "bytes32" },
      { name: "a", type: "address" },
    ],
    outputs: [],
  },
  {
    name: "setAddr",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "node", type: "bytes32" },
      { name: "coinType", type: "uint256" },
      { name: "a", type: "bytes" },
    ],
    outputs: [],
  },
  {
    name: "setName",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "node", type: "bytes32" },
      { name: "newName", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "setText",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "node", type: "bytes32" },
      { name: "key", type: "string" },
      { name: "value", type: "string" },
    ],
    outputs: [],
  },
] as const;

const CHAINLINK_AGGREGATOR_ABI = [
  {
    name: "latestRoundData",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "roundId", type: "uint80" },
      { name: "answer", type: "int256" },
      { name: "startedAt", type: "uint256" },
      { name: "updatedAt", type: "uint256" },
      { name: "answeredInRound", type: "uint80" },
    ],
  },
] as const;

export interface NormalizedBasenameLabel {
  ok: boolean;
  label: string;
  fullName: string;
  error?: string;
}

/**
 * Strips `.base.eth` / `.bst` suffixes and validates that the remaining label
 * meets Base Mainnet's Basename registrar rules (>= 3 chars, valid ENS label).
 */
export function normalizeBasenameLabel(input: string): NormalizedBasenameLabel {
  const raw = String(input || "").trim().toLowerCase();
  if (!raw) {
    return {
      ok: false,
      label: "",
      fullName: "",
      error: "Enter a Basename label (at least 3 characters).",
    };
  }

  const stripped = raw
    .replace(/\.base\.eth$/i, "")
    .replace(/\.bst$/i, "")
    .trim();

  if (stripped.includes(".")) {
    return {
      ok: false,
      label: stripped,
      fullName: `${stripped}.base.eth`,
      error: "Enter a single Basename label without extra dots.",
    };
  }

  if (stripped.length < MIN_BASENAME_LENGTH) {
    return {
      ok: false,
      label: stripped,
      fullName: `${stripped}.base.eth`,
      error: `Basenames must be at least ${MIN_BASENAME_LENGTH} characters long.`,
    };
  }

  if (stripped.length > MAX_BASENAME_LENGTH) {
    return {
      ok: false,
      label: stripped,
      fullName: `${stripped}.base.eth`,
      error: `Basenames must be ${MAX_BASENAME_LENGTH} characters or fewer.`,
    };
  }

  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(stripped)) {
    return {
      ok: false,
      label: stripped,
      fullName: `${stripped}.base.eth`,
      error:
        "Use lowercase letters, numbers, and hyphens only (cannot start or end with a hyphen).",
    };
  }

  try {
    const normalizedLabel = normalize(stripped);
    return {
      ok: true,
      label: normalizedLabel,
      fullName: `${normalizedLabel}.base.eth`,
    };
  } catch {
    return {
      ok: false,
      label: stripped,
      fullName: `${stripped}.base.eth`,
      error: "Label contains unsupported characters for ENS/Basenames.",
    };
  }
}

export function clampRegistrationYears(years: unknown): number {
  const n = Math.floor(Number(years));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, 10);
}

/**
 * Adds a small safety buffer (default 2% / 200 bps) to `msg.value` to absorb
 * oracle ETH/USD price ticks during confirmation. `UpgradeableRegistrarController`
 * atomically refunds any excess ETH via `_refundExcessEth(price)`.
 * BaseTree adds ZERO platform fee markup.
 */
export function computeBufferedRegistrationValue(
  priceWei: bigint,
  bufferBps: bigint = 200n
): bigint {
  if (priceWei <= 0n) return 0n;
  const clampedBps = bufferBps < 0n ? 0n : bufferBps > 1000n ? 1000n : bufferBps;
  return (priceWei * (10_000n + clampedBps)) / 10_000n;
}

export function formatEthPrice(priceWei: bigint): string {
  const ethNum = Number(formatEther(priceWei));
  if (!Number.isFinite(ethNum) || ethNum <= 0) return "0";
  if (ethNum < 0.0001) return ethNum.toFixed(6);
  if (ethNum < 0.01) return ethNum.toFixed(5);
  return ethNum.toFixed(4);
}

/** Default Base gas cushion (0.0004 ETH) added when bridging ETH to mint a Basename */
export const DEFAULT_BASE_GAS_CUSHION_WEI = 400_000_000_000_000n;
/** Default minimum bridge amount (0.001 ETH) so fast L2 bridges (GasZip/Across) route cleanly */
export const DEFAULT_MIN_BRIDGE_ETH_WEI = 1_000_000_000_000_000n;

/**
 * Computes the recommended Base ETH top-up amount (in ETH string) needed to
 * cover `requiredWei` + gas cushion minus the user's current Base ETH balance,
 * floored at `minBridgeEthWei` so cross-chain bridges always return a route.
 */
export function computeBridgeTopUpEth(params: {
  requiredWei: bigint;
  currentBaseEthWei: bigint;
  gasCushionWei?: bigint;
  minBridgeEthWei?: bigint;
}): string {
  const cushion = params.gasCushionWei ?? DEFAULT_BASE_GAS_CUSHION_WEI;
  const minBridge = params.minBridgeEthWei ?? DEFAULT_MIN_BRIDGE_ETH_WEI;
  const target = params.requiredWei + cushion;
  const shortfall =
    target > params.currentBaseEthWei ? target - params.currentBaseEthWei : 0n;
  const finalWei = shortfall > minBridge ? shortfall : minBridge;
  const ethNum = Number(formatEther(finalWei));
  if (!Number.isFinite(ethNum) || ethNum <= 0) return "0.001";
  // Round up slightly to 4 decimal places so minor slippage never leaves user short
  const roundedUp = Math.ceil(ethNum * 10_000) / 10_000;
  return roundedUp.toFixed(4);
}

export type FundingChainKey = "optimism" | "arbitrum" | "ethereum" | "base";

/**
 * Picks the cheapest/fastest source chain where the user already holds enough
 * funds to bridge/swap into Base ETH (Optimism -> Arbitrum -> Ethereum -> Base USDC).
 */
export function pickBestFundingChain(
  balances: {
    optimismEthWei?: bigint;
    arbitrumEthWei?: bigint;
    ethereumEthWei?: bigint;
    baseUsdcRaw?: bigint; // 6 decimals
  },
  neededEthWei: bigint
): FundingChainKey | null {
  // Include a tiny source-chain gas headroom when checking L2/L1 ETH
  const l2Threshold = neededEthWei + 100_000_000_000_000n;
  const l1Threshold = neededEthWei + 500_000_000_000_000n;

  if ((balances.optimismEthWei ?? 0n) >= l2Threshold) return "optimism";
  if ((balances.arbitrumEthWei ?? 0n) >= l2Threshold) return "arbitrum";
  if ((balances.baseUsdcRaw ?? 0n) >= 2_000_000n) return "base"; // >= 2 USDC on Base
  if ((balances.ethereumEthWei ?? 0n) >= l1Threshold) return "ethereum";

  // Fallback: pick whichever chain has the largest non-zero ETH balance
  const candidates: Array<{ key: FundingChainKey; val: bigint }> = (
    [
      { key: "optimism" as const, val: balances.optimismEthWei ?? 0n },
      { key: "arbitrum" as const, val: balances.arbitrumEthWei ?? 0n },
      { key: "ethereum" as const, val: balances.ethereumEthWei ?? 0n },
    ]
  ).filter((c) => c.val > 0n);

  if (candidates.length > 0) {
    candidates.sort((a, b) => (b.val > a.val ? 1 : b.val < a.val ? -1 : 0));
    return candidates[0].key;
  }
  if ((balances.baseUsdcRaw ?? 0n) > 0n) return "base";
  return null;
}

export interface BasenameRegisterRequest {
  name: string;
  owner: Address;
  duration: bigint;
  resolver: Address;
  data: Hex[];
  reverseRecord: boolean;
  coinTypes: bigint[];
  signatureExpiry: bigint;
  signature: Hex;
}

/**
 * Builds the exact 9-field `RegisterRequest` tuple expected by Base Mainnet's
 * `UpgradeableRegistrarController.register(RegisterRequest)`.
 * Always targets `BASENAME_L2_RESOLVER` (`0x426fA0...`), pre-binding EVM + Base
 * ENSIP-11 addresses and optionally initializing clean Obsidian BaseTree profile defaults.
 */
export function buildBasenameRegisterRequest(params: {
  label: string;
  owner: string;
  years?: number;
  setAsPrimary?: boolean;
  initBaseTreeProfile?: boolean;
}): BasenameRegisterRequest {
  const norm = normalizeBasenameLabel(params.label);
  if (!norm.ok) {
    throw new Error(norm.error || "Invalid Basename label");
  }
  if (!isAddress(params.owner)) {
    throw new Error("Valid EVM owner address is required");
  }

  const owner = params.owner as Address;
  const years = clampRegistrationYears(params.years ?? 1);
  const duration = BigInt(years) * SECONDS_PER_YEAR;
  const node = namehash(norm.fullName);

  const data: Hex[] = [
    encodeFunctionData({
      abi: L2_RESOLVER_RECORD_ABI,
      functionName: "setAddr",
      args: [node, owner],
    }),
    encodeFunctionData({
      abi: L2_RESOLVER_RECORD_ABI,
      functionName: "setAddr",
      args: [node, BASE_ENSIP11_COIN_TYPE, owner],
    }),
    encodeFunctionData({
      abi: L2_RESOLVER_RECORD_ABI,
      functionName: "setName",
      args: [node, norm.fullName],
    }),
  ];

  if (params.initBaseTreeProfile !== false) {
    data.push(
      encodeFunctionData({
        abi: L2_RESOLVER_RECORD_ABI,
        functionName: "setText",
        args: [node, "display", norm.label],
      })
    );
  }

  return {
    name: norm.label,
    owner,
    duration,
    resolver: BASENAME_L2_RESOLVER,
    data,
    reverseRecord: Boolean(params.setAsPrimary),
    coinTypes: [],
    signatureExpiry: 0n,
    signature: "0x",
  };
}

export interface BasenameAvailabilityResult {
  ok: boolean;
  label: string;
  fullName: string;
  available: boolean;
  years: number;
  durationSeconds: string;
  priceWei: string;
  priceEth: string;
  priceUsd: number | null;
  ethUsdPrice: number | null;
  feeMarkupBps: 0;
  controllerAddress: Address;
  resolverAddress: Address;
  error?: string;
}

function createBaseReadClient() {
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
 * Queries Base Mainnet's `UpgradeableRegistrarController` for live availability
 * and exact ETH registration price (plus Chainlink Base ETH/USD conversion).
 */
export async function checkBasenameAvailabilityLive(
  input: string,
  yearsInput: unknown = 1
): Promise<BasenameAvailabilityResult> {
  const norm = normalizeBasenameLabel(input);
  const years = clampRegistrationYears(yearsInput);
  const duration = BigInt(years) * SECONDS_PER_YEAR;

  if (!norm.ok) {
    return {
      ok: false,
      label: norm.label,
      fullName: norm.fullName,
      available: false,
      years,
      durationSeconds: duration.toString(),
      priceWei: "0",
      priceEth: "0",
      priceUsd: null,
      ethUsdPrice: null,
      feeMarkupBps: 0,
      controllerAddress: BASENAME_REGISTRAR_CONTROLLER,
      resolverAddress: BASENAME_L2_RESOLVER,
      error: norm.error,
    };
  }

  const client = createBaseReadClient();
  const [available, priceWei, ethOracle] = await Promise.all([
    client.readContract({
      address: BASENAME_REGISTRAR_CONTROLLER,
      abi: UPGRADEABLE_REGISTRAR_CONTROLLER_ABI,
      functionName: "available",
      args: [norm.label],
    }),
    client.readContract({
      address: BASENAME_REGISTRAR_CONTROLLER,
      abi: UPGRADEABLE_REGISTRAR_CONTROLLER_ABI,
      functionName: "registerPrice",
      args: [norm.label, duration],
    }),
    client
      .readContract({
        address: BASE_CHAINLINK_ETH_USD_ORACLE,
        abi: CHAINLINK_AGGREGATOR_ABI,
        functionName: "latestRoundData",
      })
      .catch(() => null),
  ]);

  const ethUsdPrice =
    ethOracle && ethOracle[1] > 0n ? Number(ethOracle[1]) / 1e8 : null;
  const priceEthNum = Number(formatEther(priceWei));
  const priceUsd =
    ethUsdPrice !== null && Number.isFinite(priceEthNum)
      ? Number((priceEthNum * ethUsdPrice).toFixed(2))
      : null;

  return {
    ok: true,
    label: norm.label,
    fullName: norm.fullName,
    available: Boolean(available),
    years,
    durationSeconds: duration.toString(),
    priceWei: priceWei.toString(),
    priceEth: formatEthPrice(priceWei),
    priceUsd,
    ethUsdPrice: ethUsdPrice !== null ? Number(ethUsdPrice.toFixed(2)) : null,
    feeMarkupBps: 0,
    controllerAddress: BASENAME_REGISTRAR_CONTROLLER,
    resolverAddress: BASENAME_L2_RESOLVER,
  };
}
