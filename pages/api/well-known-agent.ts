import type { NextApiRequest, NextApiResponse } from "next";
import { buildPlatformAgentCard } from "@/core/lib/ai/agentCard";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const origin = process.env.NEXT_PUBLIC_SITE_URL || undefined;
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=600"
  );
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(200).json(buildPlatformAgentCard(origin));
}
