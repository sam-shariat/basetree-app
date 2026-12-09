import type { NextApiRequest, NextApiResponse } from "next";
import { PRO_PLAN_OPTIONS } from "@/core/lib/billing/plans";
import { getBasenameBillingStatus } from "@/core/lib/billing/usage";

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
    return res.status(400).json({ error: "Missing required `name` query parameter." });
  }

  try {
    const status = await getBasenameBillingStatus(rawName);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      ...status,
      plans: PRO_PLAN_OPTIONS,
    });
  } catch (err: any) {
    console.error("[basetree:billing/status] error:", err);
    return res
      .status(500)
      .json({ error: err?.message || "Failed to load billing status." });
  }
}
