import type { NextApiRequest, NextApiResponse } from "next";
import { normalizeCoinLogo } from "@/pages/api/coin-logo/[symbol]";

const ONE_YEAR = 60 * 60 * 24 * 365;
const IMMUTABLE = `public, max-age=${ONE_YEAR}, immutable`;
const MISS_TTL_MS = 6 * 60 * 60_000;

const cache = new Map<string, Buffer>();
const misses = new Map<string, number>();

const CHAIN_SLUGS: Record<string, string> = {
  "1": "ethereum",
  "10": "optimism",
  "56": "bsc",
  "137": "polygon",
  "8453": "base",
  "42161": "arbitrum",
  solana: "solana",
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const chainIdRaw = Array.isArray(req.query.chainId)
    ? req.query.chainId[0]
    : req.query.chainId || "";
  const addressRaw = Array.isArray(req.query.address)
    ? req.query.address[0]
    : req.query.address || "";

  const chainKey = chainIdRaw.trim().toLowerCase();
  const slug = CHAIN_SLUGS[chainKey];
  const isSol = chainKey === "solana";
  const address = isSol ? addressRaw.trim() : addressRaw.trim().toLowerCase();

  if (
    !slug ||
    (!isSol && !/^0x[0-9a-f]{40}$/.test(address)) ||
    (isSol && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address))
  ) {
    return res.status(404).end();
  }

  const cacheKey = `${chainKey}:${address}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", IMMUTABLE);
    return res.status(200).send(cached);
  }

  const missedAt = misses.get(cacheKey);
  if (missedAt && Date.now() - missedAt < MISS_TTL_MS) {
    return res.status(404).end();
  }

  const sources = isSol
    ? [
        `https://dd.dexscreener.com/ds-data/tokens/solana/${address}.png`,
      ]
    : [
        `https://token-icons.llamao.fi/icons/tokens/${chainKey}/${address}?h=256&w=256`,
        `https://dd.dexscreener.com/ds-data/tokens/${slug}/${address}.png`,
      ];

  for (const src of sources) {
    try {
      const upstream = await fetch(src, { signal: AbortSignal.timeout(7000) });
      if (
        !upstream.ok ||
        !(upstream.headers.get("content-type") || "").startsWith("image/")
      ) {
        continue;
      }
      const normalized = await normalizeCoinLogo(await upstream.arrayBuffer(), {
        coinDisc: true,
      });
      cache.set(cacheKey, normalized);
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", IMMUTABLE);
      return res.status(200).send(normalized);
    } catch {
      // try next provider
    }
  }

  misses.set(cacheKey, Date.now());
  return res.status(404).end();
}
