import type { NextApiRequest, NextApiResponse } from "next";
import sharp from "sharp";
import {
  cleanTokenTicker,
  coinImageForSymbol,
} from "@/core/lib/tokens/coin-logo-sources";

const CANVAS_SIZE = 256;
const MARK_SIZE = 205;
const DISC_MARK_SIZE = 148;
const DISC_FILL = "#0E0F14";
const ONE_YEAR = 60 * 60 * 24 * 365;
const IMMUTABLE = `public, max-age=${ONE_YEAR}, immutable`;

const imageCache = new Map<string, Buffer>();
const missCache = new Map<string, number>();
const MISS_TTL_MS = 6 * 60 * 60_000;

export async function normalizeCoinLogo(
  input: Buffer | ArrayBuffer,
  opts: { coinDisc?: boolean } = {}
): Promise<Buffer> {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const { data: trimmed, info } = await sharp(buf)
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer({ resolveWithObject: true });

  const width = info.width || 1;
  const height = info.height || 1;
  const aspect = width / height;
  const isSquare = aspect >= 0.95 && aspect <= 1.05;

  if (!isSquare && opts.coinDisc) {
    const mark = await sharp(trimmed)
      .resize(DISC_MARK_SIZE, DISC_MARK_SIZE, {
        fit: "inside",
        withoutEnlargement: false,
      })
      .png()
      .toBuffer();

    const discSvg = Buffer.from(
      `<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" viewBox="0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg"><circle cx="${
        CANVAS_SIZE / 2
      }" cy="${CANVAS_SIZE / 2}" r="${CANVAS_SIZE / 2}" fill="${DISC_FILL}"/></svg>`
    );

    return sharp(discSvg)
      .composite([{ input: mark, gravity: "centre" }])
      .png()
      .toBuffer();
  }

  return sharp(trimmed)
    .resize(MARK_SIZE, MARK_SIZE, { fit: "inside", withoutEnlargement: false })
    .extend({
      top: Math.floor((CANVAS_SIZE - MARK_SIZE) / 2),
      bottom: Math.ceil((CANVAS_SIZE - MARK_SIZE) / 2),
      left: Math.floor((CANVAS_SIZE - MARK_SIZE) / 2),
      right: Math.ceil((CANVAS_SIZE - MARK_SIZE) / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .resize(CANVAS_SIZE, CANVAS_SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

async function resolveCoinGeckoSearchLogo(symbol: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(symbol)}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      coins?: Array<{
        symbol?: string;
        market_cap_rank?: number;
        large?: string;
        thumb?: string;
      }>;
    };
    const coins = Array.isArray(body.coins) ? body.coins : [];
    const match = coins
      .filter((c) => typeof c.symbol === "string" && c.symbol.toUpperCase() === symbol)
      .map((c) => {
        const src = c.large || c.thumb || "";
        let safe: string | null = null;
        try {
          const u = new URL(src);
          if (u.protocol === "https:" && u.hostname === "coin-images.coingecko.com") {
            safe = u.toString();
          }
        } catch {
          safe = null;
        }
        return {
          src: safe,
          rank:
            typeof c.market_cap_rank === "number" && c.market_cap_rank > 0
              ? c.market_cap_rank
              : Number.POSITIVE_INFINITY,
        };
      })
      .filter((c): c is { src: string; rank: number } => c.src !== null)
      .sort((a, b) => a.rank - b.rank)[0];

    return match?.src ?? null;
  } catch {
    return null;
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const raw = Array.isArray(req.query.symbol)
    ? req.query.symbol[0]
    : req.query.symbol || "";
  const symbol = cleanTokenTicker(raw);

  if (!symbol || !/^[A-Z0-9._-]{1,24}$/.test(symbol)) {
    return res.status(404).end();
  }

  const cached = imageCache.get(symbol);
  if (cached) {
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", IMMUTABLE);
    return res.status(200).send(cached);
  }

  const missedAt = missCache.get(symbol);
  if (missedAt && Date.now() - missedAt < MISS_TTL_MS) {
    return res.status(404).end();
  }

  const source =
    coinImageForSymbol(symbol) || (await resolveCoinGeckoSearchLogo(symbol));
  if (!source) {
    missCache.set(symbol, Date.now());
    return res.status(404).end();
  }

  try {
    const upstream = await fetch(source, { signal: AbortSignal.timeout(7000) });
    if (!upstream.ok || !(upstream.headers.get("content-type") || "").startsWith("image/")) {
      missCache.set(symbol, Date.now());
      return res.status(404).end();
    }
    const normalized = await normalizeCoinLogo(await upstream.arrayBuffer(), {
      coinDisc: true,
    });
    imageCache.set(symbol, normalized);
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", IMMUTABLE);
    return res.status(200).send(normalized);
  } catch {
    missCache.set(symbol, Date.now());
    return res.status(404).end();
  }
}
