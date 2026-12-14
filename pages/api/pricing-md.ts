import type { NextApiRequest, NextApiResponse } from "next";
import { SITE_URL } from "@/core/utils/constants";
import { buildPricingMarkdown } from "@/core/lib/ai/rootDiscovery";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).end("Method not allowed");
  }

  const body = buildPricingMarkdown(SITE_URL);
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=600"
  );
  if (req.method === "HEAD") {
    return res.status(200).end();
  }
  return res.status(200).send(body);
}
