import React, { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import {
  COIN_ART_ALIASES,
  cleanTokenTicker,
  coinImageForSymbol,
  coinLogoUrl,
} from "core/lib/tokens/coin-logo-sources";

/**
 * Ported directly from Setova's `Coin` & `CoinDefs` token logo system:
 * - Crisp inline SVG coin art for major assets (BTC, ETH, SOL, USDC, USDT, HYPE, ZEC, DOGE, XRP)
 * - Sharp-normalized `/api/token-logo/[chainId]/[address]` & `/api/coin-logo/[symbol]` for every other ERC-20 / SPL token
 * - Optional DEX-style bottom-right chain badge using official SVGs in `/logos/chains/`
 */

export type CoinSymbol =
  | "BTC"
  | "ETH"
  | "SOL"
  | "USDC"
  | "USDT"
  | "HYPE"
  | "ZEC"
  | "DOGE"
  | "XRP";

const KNOWN: Record<CoinSymbol, ReactElement> = {
  BTC: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#F7931A" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" />
      <text
        x="32"
        y="43"
        textAnchor="middle"
        fontSize="32"
        fontWeight={700}
        fill="#FFFFFF"
        fontFamily="'Inter', sans-serif"
      >
        &#8383;
      </text>
    </g>
  ),
  ETH: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#627EEA" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" />
      <path d="M32 11 L44.5 32.5 L32 40 L19.5 32.5 Z" fill="#FFFFFF" opacity="0.92" />
      <path d="M32 44.5 L44.5 37 L32 54 L19.5 37 Z" fill="#FFFFFF" opacity="0.65" />
    </g>
  ),
  SOL: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#0E0F14" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" opacity="0.5" />
      <svg x="15" y="18.7" width="34" height="26.65" viewBox="0 0 397.7 311.7">
        <defs>
          <linearGradient
            id="elx-sol-mark"
            gradientUnits="userSpaceOnUse"
            x1="360.879"
            y1="-37.455"
            x2="141.213"
            y2="383.294"
          >
            <stop offset="0" stopColor="#14F195" />
            <stop offset="1" stopColor="#9945FF" />
          </linearGradient>
        </defs>
        <path
          fill="url(#elx-sol-mark)"
          d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z"
        />
        <path
          fill="url(#elx-sol-mark)"
          d="M64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z"
        />
        <path
          fill="url(#elx-sol-mark)"
          d="M333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z"
        />
      </svg>
    </g>
  ),
  USDC: (
    <svg x="0" y="0" width="64" height="64" viewBox="0 0 2000 2000">
      <path
        d="M1000 2000c554.17 0 1000-445.83 1000-1000S1554.17 0 1000 0 0 445.83 0 1000s445.83 1000 1000 1000z"
        fill="#2775ca"
      />
      <path
        d="M1275 1158.33c0-145.83-87.5-195.83-262.5-216.66-125-16.67-150-50-150-108.34s41.67-95.83 125-95.83c75 0 116.67 25 137.5 87.5 4.17 12.5 16.67 20.83 29.17 20.83h66.66c16.67 0 29.17-12.5 29.17-29.16v-4.17c-16.67-91.67-91.67-162.5-187.5-170.83v-100c0-16.67-12.5-29.17-33.33-33.34h-62.5c-16.67 0-29.17 12.5-33.34 33.34v95.83c-125 16.67-204.16 100-204.16 204.17 0 137.5 83.33 191.66 258.33 212.5 116.67 20.83 154.17 45.83 154.17 112.5s-58.34 112.5-137.5 112.5c-108.34 0-145.84-45.84-158.34-108.34-4.16-16.66-16.66-25-29.16-25h-70.84c-16.66 0-29.16 12.5-29.16 29.17v4.17c16.66 104.16 83.33 179.16 220.83 200v100c0 16.66 12.5 29.16 33.33 33.33h62.5c16.67 0 29.17-12.5 33.34-33.33v-100c125-20.84 208.33-108.34 208.33-220.84z"
        fill="#fff"
      />
      <path
        d="M787.5 1595.83c-325-116.66-491.67-479.16-370.83-800 62.5-175 200-308.33 370.83-370.83 16.67-8.33 25-20.83 25-41.67V325c0-16.67-8.33-29.17-25-33.33-4.17 0-12.5 0-16.67 4.16-395.83 125-612.5 545.84-487.5 941.67 75 233.33 254.17 412.5 487.5 487.5 16.67 8.33 33.34 0 37.5-16.67 4.17-4.16 4.17-8.33 4.17-16.66v-58.34c0-12.5-12.5-29.16-25-37.5zM1229.17 295.83c-16.67-8.33-33.34 0-37.5 16.67-4.17 4.17-4.17 8.33-4.17 16.67v58.33c0 16.67 12.5 33.33 25 41.67 325 116.66 491.67 479.16 370.83 800-62.5 175-200 308.33-370.83 370.83-16.67 8.33-25 20.83-25 41.67V1700c0 16.67 8.33 29.17 25 33.33 4.17 0 12.5 0 16.67-4.16 395.83-125 612.5-545.84 487.5-941.67-75-237.5-258.34-416.67-487.5-491.67z"
        fill="#fff"
      />
    </svg>
  ),
  USDT: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#50AF95" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" />
      <svg x="15" y="16.5" width="34" height="31.2" viewBox="64 40 212 195">
        <path
          fill="#FFFFFF"
          fillRule="evenodd"
          d="M191.19,144.8v0c-1.2.09-7.4,0.46-21.23,0.46-11,0-18.81-.33-21.55-0.46v0c-42.51-1.87-74.24-9.27-74.24-18.13s31.73-16.25,74.24-18.15v28.91c2.78,0.2,10.74.67,21.74,0.67,13.2,0,19.81-.55,21-0.66v-28.9c42.42,1.89,74.08,9.29,74.08,18.13s-31.65,16.24-74.08,18.12h0Zm0-39.25V79.68h59.2V40.23H89.21V79.68H148.4v25.86c-48.11,2.21-84.29,11.74-84.29,23.16s36.18,20.94,84.29,23.16v82.9h42.78V151.83c48-2.21,84.12-11.73,84.12-23.14s-36.09-20.93-84.12-23.15h0Zm0,0h0Z"
        />
      </svg>
    </g>
  ),
  HYPE: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#0B2E28" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" opacity="0.55" />
      <svg x="13" y="13" width="38" height="38" viewBox="0 0 144 144">
        <path
          fill="#97FCE4"
          d="M144 71.6991C144 119.306 114.866 134.582 99.5156 120.98C86.8804 109.889 83.1211 86.4521 64.116 84.0456C39.9942 81.0113 37.9057 113.133 22.0334 113.133C3.5504 113.133 0 86.2428 0 72.4315C0 58.3063 3.96809 39.0542 19.736 39.0542C38.1146 39.0542 39.1588 66.5722 62.132 65.1073C85.0007 63.5379 85.4184 34.8689 100.247 22.6271C113.195 12.0593 144 23.4641 144 71.6991Z"
        />
      </svg>
    </g>
  ),
  ZEC: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#F3B724" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" />
      <svg x="0" y="0" width="64" height="64" viewBox="0 0 65 65">
        <path
          fill="#FFFFFF"
          d="M29.591 13v5.146H21v6.2h13.33L21 41.974v4.667h8.591v5.113h5.279v-5.113h8.59v-6.2H30.131L43.46 22.813v-4.667h-8.59V13Z"
        />
      </svg>
    </g>
  ),
  DOGE: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#C2A633" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" />
      <svg x="15" y="14" width="34" height="36" viewBox="124 114 273 289">
        <path
          fill="#FFFFFF"
          fillOpacity="0.95"
          d="M396.89,193.56c-25.85-66.75-89.75-79.12-89.75-79.12H124.85l.7,68h36.31V334.25h-37v67.87H302.1c42.72,0,77-42.93,77-42.93,54.84-77.83,17.83-165.63,17.83-165.63ZM303.05,313.45s-13.9,20.06-29,20.06H243.76L243,182.6h38.84s18,3.76,30.56,39.37C312.44,222,329.1,273,303.05,313.45Z"
        />
      </svg>
    </g>
  ),
  XRP: (
    <g>
      <circle cx="32" cy="32" r="31" fill="#23292F" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" opacity="0.5" />
      <svg x="15" y="15" width="34" height="34" viewBox="0 0 48 48">
        <path
          fill="#FFFFFF"
          d="M38.193,7H44L31.92,18.98c-2.111,2.079-4.956,3.245-7.92,3.245s-5.808-1.166-7.92-3.245L4,7h5.807l9.179,9.084c1.338,1.319,3.14,2.059,5.019,2.059c1.879,0,3.681-0.74,5.019-2.059L38.193,7z"
        />
        <path
          fill="#FFFFFF"
          d="M29.024,31.916c-1.338-1.319-3.14-2.059-5.019-2.059c-1.879,0-3.681,0.74-5.019,2.059L9.807,41H4l12.08-11.98c2.111-2.079,4.956-3.245,7.92-3.245s5.808,1.166,7.92,3.245L44,41h-5.807L29.024,31.916z"
        />
      </svg>
    </g>
  ),
};

export const CHAIN_LOGO_PATHS: Record<string | number, string> = {
  1: "/logos/chains/ethereum.svg",
  ethereum: "/logos/chains/ethereum.svg",
  10: "/logos/chains/optimism.svg",
  optimism: "/logos/chains/optimism.svg",
  137: "/logos/chains/polygon.svg",
  polygon: "/logos/chains/polygon.svg",
  8453: "/logos/chains/base.svg",
  base: "/logos/chains/base.svg",
  42161: "/logos/chains/arbitrum-one.svg",
  arbitrum: "/logos/chains/arbitrum-one.svg",
  solana: "/logos/chains/solana.svg",
};

function resolveKnownSymbol(raw: string): CoinSymbol | null {
  const up = cleanTokenTicker(raw);
  if (up in KNOWN) return up as CoinSymbol;
  const alias = COIN_ART_ALIASES[up];
  if (alias && alias in KNOWN) return alias as CoinSymbol;
  return null;
}

function fallbackCoinShell(): ReactElement {
  return (
    <g>
      <circle cx="32" cy="32" r="31" fill="#1F2633" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" opacity="0.4" />
    </g>
  );
}

function fallbackCoin(label: string): ReactElement {
  const ticker = cleanTokenTicker(label).slice(0, 4);
  const fontSize = ticker.length >= 4 ? 17 : ticker.length === 3 ? 21 : 26;
  return (
    <g>
      <circle cx="32" cy="32" r="31" fill="#1F2633" />
      <circle cx="32" cy="32" r="31" fill="url(#elx-coin-shine)" opacity="0.4" />
      <text
        x="32"
        y="32"
        dy="0.36em"
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight={700}
        fill="#CBD5E1"
        fontFamily="'Inter', sans-serif"
      >
        {ticker || "?"}
      </text>
    </g>
  );
}

/** Mount once near app root so SVG coin gradients resolve everywhere. */
export function CoinDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <radialGradient id="elx-coin-shine" cx="35%" cy="25%" r="85%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.20" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function ChainLogo({
  chain,
  size = 20,
}: {
  chain: string | number;
  size?: number;
}) {
  const key = typeof chain === "string" ? chain.toLowerCase() : chain;
  if (key === "bitcoin" || key === "btc") {
    return <TokenLogo sym="BTC" size={size} />;
  }
  const src = CHAIN_LOGO_PATHS[key];
  if (!src) {
    return <TokenLogo sym={String(chain).slice(0, 3)} size={size} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={String(chain)}
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        objectFit: "contain",
        flexShrink: 0,
        display: "block",
      }}
    />
  );
}

export function TokenLogo({
  sym,
  size = 24,
  src,
  address,
  chainId,
  showChainBadge = false,
  style,
}: {
  sym: string;
  size?: number;
  src?: string | null;
  address?: string | null;
  chainId?: number | string | null;
  showChainBadge?: boolean;
  style?: CSSProperties;
}) {
  const resolved = resolveKnownSymbol(sym);
  const hasCuratedSymbolSrc = Boolean(coinImageForSymbol(sym));

  const isZeroAddr =
    !address ||
    address === "native" ||
    address.toLowerCase() === "0x0000000000000000000000000000000000000000" ||
    address === "So11111111111111111111111111111111111111112";

  const contractSrc =
    !resolved && !isZeroAddr && chainId
      ? `/api/token-logo/${encodeURIComponent(String(chainId))}/${encodeURIComponent(
          address!
        )}?v=3`
      : null;

  // For curated inline SVG coins (BTC, ETH, SOL, USDC, USDT, etc.), render crisp instant inline SVG;
  // for other tokens, prefer caller src -> contract logo route -> symbol coin-logo route.
  const remoteSrc = resolved
    ? null
    : src || contractSrc || (hasCuratedSymbolSrc ? coinLogoUrl(sym) : coinLogoUrl(sym));

  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);

  useEffect(() => {
    setFailedPrimary(false);
    setFailedFallback(false);
  }, [remoteSrc, sym, address]);

  const fallbackSrc =
    !resolved && src && contractSrc
      ? contractSrc
      : !resolved && (src || contractSrc)
      ? coinLogoUrl(sym)
      : null;

  const activeImgSrc = !failedPrimary
    ? remoteSrc
    : !failedFallback
    ? fallbackSrc
    : null;

  const showImg = Boolean(activeImgSrc);

  const inner = resolved
    ? KNOWN[resolved]
    : showImg
    ? fallbackCoinShell()
    : fallbackCoin(sym);

  const chainIconSrc =
    showChainBadge && chainId != null
      ? CHAIN_LOGO_PATHS[
          typeof chainId === "string" ? chainId.toLowerCase() : chainId
        ]
      : undefined;

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        width: size,
        height: size,
        flexShrink: 0,
        ...style,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        style={{ display: "block" }}
      >
        {inner}
      </svg>
      {showImg ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeImgSrc!}
            alt=""
            loading="lazy"
            decoding="async"
            width={size}
            height={size}
            style={{
              position: "absolute",
              inset: 0,
              width: size,
              height: size,
              borderRadius: "50%",
              objectFit: "contain",
            }}
            onError={() => {
              if (!failedPrimary) setFailedPrimary(true);
              else setFailedFallback(true);
            }}
          />
          <span
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              pointerEvents: "none",
              background:
                "radial-gradient(circle, transparent 55%, rgba(0,0,0,0.18) 80%, rgba(0,0,0,0.42) 100%)",
            }}
          />
        </>
      ) : null}
      {chainIconSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={chainIconSrc}
          alt=""
          style={{
            position: "absolute",
            bottom: -2,
            right: -2,
            width: Math.max(10, Math.round(size * 0.44)),
            height: Math.max(10, Math.round(size * 0.44)),
            borderRadius: "50%",
            border: "1.5px solid #080B10",
            background: "#080B10",
          }}
        />
      ) : null}
    </span>
  );
}
