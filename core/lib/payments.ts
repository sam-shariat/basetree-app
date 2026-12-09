import { arbitrum, base, mainnet, optimism, polygon } from "wagmi/chains";
import {
  NATIVE_EVM_ADDRESS,
  PINNED_TOKENS,
  SupportedTokenChainKey,
  TokenSearchResult,
} from "core/lib/tokens/search";

export type PaymentTokenSymbol = string;

export interface PaymentTokenOption {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  isNative: boolean;
  logoUrl?: string;
}

export interface PaymentChainConfig {
  id: number;
  chainKey: SupportedTokenChainKey;
  name: string;
  shortName: string;
  nativeSymbol: string;
  usdcAddress: `0x${string}`;
  usdcDecimals: number;
  explorerTxUrl: string;
  explorerName: string;
  accentColor: string;
}

/**
 * Canonical native Circle USDC contract addresses across supported EVM chains.
 * Base (8453) is the default chain; USDC is the default payment asset.
 */
export const PAYMENT_CHAINS: PaymentChainConfig[] = [
  {
    id: base.id,
    chainKey: "base",
    name: "Base",
    shortName: "Base",
    nativeSymbol: "ETH",
    usdcAddress: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    usdcDecimals: 6,
    explorerTxUrl: "https://basescan.org/tx/",
    explorerName: "BaseScan",
    accentColor: "#0052FF",
  },
  {
    id: mainnet.id,
    chainKey: "ethereum",
    name: "Ethereum",
    shortName: "ETH",
    nativeSymbol: "ETH",
    usdcAddress: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    usdcDecimals: 6,
    explorerTxUrl: "https://etherscan.io/tx/",
    explorerName: "Etherscan",
    accentColor: "#627EEA",
  },
  {
    id: arbitrum.id,
    chainKey: "arbitrum",
    name: "Arbitrum",
    shortName: "ARB",
    nativeSymbol: "ETH",
    usdcAddress: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    usdcDecimals: 6,
    explorerTxUrl: "https://arbiscan.io/tx/",
    explorerName: "Arbiscan",
    accentColor: "#28A0F0",
  },
  {
    id: optimism.id,
    chainKey: "optimism",
    name: "Optimism",
    shortName: "OP",
    nativeSymbol: "ETH",
    usdcAddress: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    usdcDecimals: 6,
    explorerTxUrl: "https://optimistic.etherscan.io/tx/",
    explorerName: "Optimistic Etherscan",
    accentColor: "#FF0420",
  },
  {
    id: polygon.id,
    chainKey: "polygon",
    name: "Polygon",
    shortName: "POL",
    nativeSymbol: "POL",
    usdcAddress: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    usdcDecimals: 6,
    explorerTxUrl: "https://polygonscan.com/tx/",
    explorerName: "PolygonScan",
    accentColor: "#8247E5",
  },
];

export const DEFAULT_PAYMENT_CHAIN_ID = base.id;
export const DEFAULT_PAYMENT_TOKEN = "USDC";

export const USDC_PRESETS = ["5", "10", "25", "50"] as const;
export const NATIVE_PRESETS = ["0.001", "0.005", "0.01", "0.05"] as const;
export const SOL_PRESETS = ["0.1", "0.5", "1", "2"] as const;
export const BTC_PRESETS = ["0.0002", "0.001", "0.005", "0.01"] as const;

export function getPaymentChain(chainId?: number): PaymentChainConfig {
  return (
    PAYMENT_CHAINS.find((c) => c.id === chainId) || PAYMENT_CHAINS[0]
  );
}

export function getPaymentChainByKey(key?: string): PaymentChainConfig | undefined {
  if (!key) return undefined;
  const k = key.toLowerCase();
  return PAYMENT_CHAINS.find(
    (c) =>
      c.chainKey === k ||
      c.name.toLowerCase() === k ||
      c.shortName.toLowerCase() === k
  );
}

export function getQuickTokensForChain(
  chainKey: SupportedTokenChainKey
): PaymentTokenOption[] {
  const pinned: TokenSearchResult[] = PINNED_TOKENS[chainKey] || [];
  return pinned.slice(0, 3).map((t) => ({
    symbol: t.symbol,
    name: t.name,
    address: t.address,
    decimals: t.decimals,
    isNative: t.isNative,
    logoUrl: t.logoUrl,
  }));
}

export function getDefaultUsdcToken(chainId: number): PaymentTokenOption {
  const chain = getPaymentChain(chainId);
  return {
    symbol: "USDC",
    name: "USD Coin",
    address: chain.usdcAddress,
    decimals: chain.usdcDecimals,
    isNative: false,
  };
}

export function getNativeTokenOption(chainId: number): PaymentTokenOption {
  const chain = getPaymentChain(chainId);
  return {
    symbol: chain.nativeSymbol,
    name: chain.nativeSymbol === "POL" ? "Polygon" : "Ether",
    address: NATIVE_EVM_ADDRESS,
    decimals: 18,
    isNative: true,
  };
}

export const ERC20_TRANSFER_ABI = [
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;
