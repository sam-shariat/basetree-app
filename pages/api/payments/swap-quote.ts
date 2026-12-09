import type { NextApiRequest, NextApiResponse } from "next";
import {
  fetchSwapToPayQuote,
  type SwapQuoteRequestInput,
} from "@/core/lib/payments/swapQuote";

// Lightweight sliding-window per-IP rate limit (45 quotes / 10 min)
const WINDOW_MS = 10 * 60_000;
const MAX_REQUESTS = 45;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (prev.length >= MAX_REQUESTS) {
    rateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  return false;
}

function getClientIp(req: NextApiRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  if (isRateLimited(getClientIp(req))) {
    return res
      .status(429)
      .json({ ok: false, error: "Too many swap quote requests. Try again shortly." });
  }

  const src =
    req.method === "POST"
      ? (req.body as Record<string, any>) || {}
      : (req.query as Record<string, any>);

  const input: SwapQuoteRequestInput = {
    fromChain: src.fromChain,
    toChain: src.toChain ?? 8453,
    fromToken: String(src.fromToken || ""),
    toToken: String(src.toToken || ""),
    fromTokenDecimals:
      src.fromTokenDecimals !== undefined
        ? Number(src.fromTokenDecimals)
        : undefined,
    toTokenDecimals:
      src.toTokenDecimals !== undefined ? Number(src.toTokenDecimals) : undefined,
    amount: String(src.amount || ""),
    amountMode: src.amountMode === "from" ? "from" : "to",
    fromAddress: String(src.fromAddress || ""),
    toAddress: String(src.toAddress || ""),
    slippage:
      src.slippage !== undefined && src.slippage !== ""
        ? Number(src.slippage)
        : undefined,
  };

  const result = await fetchSwapToPayQuote(input);
  if (!result.ok) {
    const status =
      result.code === "INVALID_PARAMS" || result.code === "UNSUPPORTED_CHAIN"
        ? 400
        : result.code === "UNTRUSTED_ROUTER" || result.code === "RECIPIENT_MISMATCH"
        ? 403
        : result.code === "NO_ROUTE"
        ? 422
        : 502;
    return res.status(status).json(result);
  }

  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(result);
}
