import type { NextApiRequest, NextApiResponse } from "next";
import { normalizeChainKey, searchTokens } from "@/core/lib/tokens/search";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const chainParam = Array.isArray(req.query.chain)
    ? req.query.chain[0]
    : req.query.chain || "base";
  const qParam = Array.isArray(req.query.q)
    ? req.query.q[0]
    : req.query.q || "";
  const limitRaw = Number(
    Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit || 15
  );
  const limit = Number.isFinite(limitRaw)
    ? Math.max(1, Math.min(30, limitRaw))
    : 15;

  const chain = normalizeChainKey(chainParam);

  try {
    const tokens = await searchTokens(chain, String(qParam), limit);
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300"
    );
    return res.status(200).json({ chain, tokens });
  } catch (err: any) {
    console.error("[/api/tokens/search] Error:", err);
    return res
      .status(500)
      .json({ error: err?.message || "Token search failed", chain, tokens: [] });
  }
}
