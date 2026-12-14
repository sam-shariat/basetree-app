import type { NextApiRequest, NextApiResponse } from "next";
import { getReferralStatus } from "@/core/lib/billing/referrals";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawName = Array.isArray(req.query.name)
    ? req.query.name[0]
    : req.query.name;

  if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
    return res
      .status(400)
      .json({ error: "Missing required `name` query parameter." });
  }

  try {
    const status = await getReferralStatus(rawName);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(status);
  } catch (err: any) {
    console.error("[basetree:referrals/status] error:", err);
    return res
      .status(500)
      .json({ error: err?.message || "Failed to load referral status." });
  }
}
