import type { NextApiRequest, NextApiResponse } from "next";
import { loadProfileSnapshot } from "@/core/lib/ai/profileSnapshot";
import { buildBasenameLlmsTxt } from "@/core/lib/ai/llmsTxt";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).send("Method not allowed");
  }

  const rawName = Array.isArray(req.query.name)
    ? req.query.name[0]
    : req.query.name || "";

  if (!rawName.trim()) {
    return res.status(400).send("Missing Basename parameter");
  }

  try {
    const snapshot = await loadProfileSnapshot(rawName, true);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || undefined;
    const text = buildBasenameLlmsTxt(snapshot, origin);
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300"
    );
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(200).send(text);
  } catch (err: any) {
    console.error("[/api/agent/[name]/llms.txt] Error:", err);
    return res.status(500).send("Failed to generate llms.txt");
  }
}
