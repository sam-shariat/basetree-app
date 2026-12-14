import type { NextApiRequest, NextApiResponse } from "next";
import { claimReferralReward } from "@/core/lib/billing/referrals";

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX_CLAIMS = 15;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX_CLAIMS) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  return false;
}

function getClientIp(req: NextApiRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({
      ok: false,
      error: "Too many referral claim attempts. Please try again later.",
    });
  }

  const { referrerBasename, referredBasename, referredWallet, txHash } =
    req.body || {};

  try {
    const result = await claimReferralReward({
      referrerBasename: String(referrerBasename || ""),
      referredBasename: String(referredBasename || ""),
      referredWallet: String(referredWallet || ""),
      txHash: String(txHash || ""),
    });

    if (!result.ok) {
      const status =
        result.code === "INVALID_PARAMS"
          ? 400
          : result.code === "REPLAYED_TX" || result.code === "ALREADY_CLAIMED"
          ? 409
          : 403;
      return res.status(status).json(result);
    }

    return res.status(200).json(result);
  } catch (err: any) {
    console.error("[basetree:referrals/claim] error:", err);
    return res
      .status(500)
      .json({ ok: false, error: err?.message || "Failed to process referral." });
  }
}
