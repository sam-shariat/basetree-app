import type { NextApiRequest, NextApiResponse } from "next";
import { checkBasenameAvailabilityLive } from "@/core/lib/basenames/registrar";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawName = Array.isArray(req.query.name)
    ? req.query.name[0]
    : req.query.name;
  const rawYears = Array.isArray(req.query.years)
    ? req.query.years[0]
    : req.query.years;

  if (!rawName || typeof rawName !== "string") {
    return res.status(400).json({ error: "Missing required `name` query parameter." });
  }

  try {
    const result = await checkBasenameAvailabilityLive(rawName, rawYears ?? 1);
    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=30");
    return res.status(200).json(result);
  } catch (err: any) {
    console.error("[basetree:basenames/check] error:", err);
    return res.status(502).json({
      ok: false,
      error: err?.shortMessage || err?.message || "Failed to query Base Mainnet registrar.",
    });
  }
}
