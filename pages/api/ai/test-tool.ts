import type { NextApiRequest, NextApiResponse } from "next";
import { runCustomWebhookTool } from "@/core/lib/ai/tools/customWebhook";
import type { OwnerWebhookToolDef } from "@/core/lib/ai/config";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { tool, args } = req.body || {};
  if (
    !tool ||
    typeof tool.name !== "string" ||
    typeof tool.endpointUrl !== "string"
  ) {
    return res.status(400).json({ error: "Tool definition with endpointUrl is required." });
  }

  const normalized: OwnerWebhookToolDef = {
    id: String(tool.id || "test"),
    name: String(tool.name).slice(0, 40),
    description: String(tool.description || "").slice(0, 240),
    endpointUrl: String(tool.endpointUrl).trim(),
    method: tool.method === "POST" ? "POST" : "GET",
    params: Array.isArray(tool.params) ? tool.params : [],
  };

  const result = await runCustomWebhookTool(
    normalized,
    args && typeof args === "object" ? args : {}
  );

  return res.status(result.ok ? 200 : 400).json({
    ok: result.ok,
    traceSummary: result.traceSummary,
    output: result.llmOutput,
  });
}
