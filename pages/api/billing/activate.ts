import type { NextApiRequest, NextApiResponse } from "next";
import { activateProSubscription } from "@/core/lib/billing/usage";
import type { BillingPlanCycle } from "@/core/lib/billing/plans";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const { name, plan, txHash } = req.body || {};

  if (!name || typeof name !== "string") {
    return res
      .status(400)
      .json({ ok: false, code: "INVALID_PARAMS", error: "Basename is required." });
  }
  if (plan !== "monthly" && plan !== "annual") {
    return res.status(400).json({
      ok: false,
      code: "INVALID_PARAMS",
      error: 'Plan must be "monthly" ($9 USDC) or "annual" ($79 USDC).',
    });
  }
  if (!txHash || typeof txHash !== "string") {
    return res.status(400).json({
      ok: false,
      code: "INVALID_PARAMS",
      error: "Base USDC payment transaction hash is required.",
    });
  }

  try {
    const result = await activateProSubscription({
      basename: name,
      plan: plan as BillingPlanCycle,
      txHash,
    });

    if (!result.ok) {
      const status =
        result.code === "INVALID_PARAMS"
          ? 400
          : result.code === "REPLAYED_TX"
          ? 409
          : 402;
      return res.status(status).json(result);
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(result);
  } catch (err: any) {
    console.error("[basetree:billing/activate] error:", err);
    return res.status(500).json({
      ok: false,
      code: "VERIFICATION_FAILED",
      error: err?.message || "Failed to verify Base USDC subscription payment.",
    });
  }
}
