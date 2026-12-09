/**
 * Ported from Setova's `coin-logo-sources.ts`.
 * Curated high-res CoinGecko artwork by symbol + visual aliases.
 */

export const COINGECKO_IMAGES_BY_SYMBOL: Record<string, string> = {
  AAVE: "https://coin-images.coingecko.com/coins/images/12645/large/aave-token-round.png?1720472354",
  AERO: "https://coin-images.coingecko.com/coins/images/31745/large/token.png?1696530564",
  ARB: "https://coin-images.coingecko.com/coins/images/16547/large/arb.jpg?1721358242",
  BNB: "https://coin-images.coingecko.com/coins/images/825/large/bnb-icon2_2x.png?1696501970",
  BONK: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587",
  BRETT: "https://coin-images.coingecko.com/coins/images/35529/large/1000050750.png?1709031995",
  BTC: "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png?1696501400",
  CBBTC: "https://coin-images.coingecko.com/coins/images/40143/large/cbbtc.webp?1726136727",
  DAI: "https://coin-images.coingecko.com/coins/images/9956/large/Badge_Dai.png?1696509996",
  DEGEN: "https://coin-images.coingecko.com/coins/images/34515/large/android-chrome-512x512.png?1706198225",
  DOGE: "https://coin-images.coingecko.com/coins/images/5/large/dogecoin.png?1696501409",
  HYPE: "https://coin-images.coingecko.com/coins/images/50882/large/hyperliquid.jpg?1729431300",
  JUP: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489",
  LINK: "https://coin-images.coingecko.com/coins/images/877/large/Chainlink_Logo_500.png?1760023405",
  OP: "https://coin-images.coingecko.com/coins/images/25244/large/Token.png?1774456081",
  POL: "https://coin-images.coingecko.com/coins/images/32440/large/pol.png?1759114181",
  SOL: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756",
  UNI: "https://coin-images.coingecko.com/coins/images/12504/large/uniswap-logo.png?1720676669",
  USDC: "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png?1769615602",
  "USDC.E": "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png?1769615602",
  USDBC: "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png?1769615602",
  VIRTUAL: "https://coin-images.coingecko.com/coins/images/34057/large/LOGOMARK.png?1708356054",
  WBTC: "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png?1696501400",
  WIF: "https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg?1702499428",
  XRP: "https://coin-images.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png?1696501442",
  ZEC: "https://coin-images.coingecko.com/coins/images/486/large/circle-zcash-color.png?1696501740",
};

export function cleanTokenTicker(raw: string): string {
  return String(raw || "")
    .split("#")[0]
    .trim()
    .toUpperCase();
}

export function coinImageForSymbol(raw: string): string | null {
  return COINGECKO_IMAGES_BY_SYMBOL[cleanTokenTicker(raw)] ?? null;
}

export function coinLogoUrl(symbol: string): string {
  return `/api/coin-logo/${encodeURIComponent(cleanTokenTicker(symbol))}?v=5`;
}

export const COIN_ART_ALIASES: Record<string, string> = {
  USCD: "USDC",
  WETH: "ETH",
  WBTC: "BTC",
  CBBTC: "BTC",
  USDBC: "USDC",
  "USDC.E": "USDC",
  MATIC: "POL",
};
