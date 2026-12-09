import type { NextApiRequest, NextApiResponse } from "next";
import { loadProfileSnapshot } from "@/core/lib/ai/profileSnapshot";
import { buildBasenameAgentCard } from "@/core/lib/ai/agentCard";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawName = Array.isArray(req.query.name)
    ? req.query.name[0]
    : req.query.name || "";

  if (!rawName.trim()) {
    return res.status(400).json({ error: "Missing Basename parameter" });
  }

  try {
    const snapshot = await loadProfileSnapshot(rawName);
    const host = req.headers.host;
    const proto =
      (req.headers["x-forwarded-proto"] as string) ||
      (host?.includes("localhost") ? "http" : "https");
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (host && !host.includes("localhost") ? `${proto}://${host}` : undefined);

    const card = buildBasenameAgentCard(snapshot, origin);
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300"
    );
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).json(card);
  } catch (err: any) {
    console.error("[/api/agent/[name]/agent.json] Error:", err);
    return res
      .status(500)
      .json({ error: err?.message || "Failed to build agent card" });
  }
}
