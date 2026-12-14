import type { NextApiRequest, NextApiResponse } from "next";
import { loadProfileSnapshot } from "@/core/lib/ai/profileSnapshot";
import {
  buildActiveToolDefinitions,
  executeToolSafely,
} from "@/core/lib/ai/tools/registry";
import { handleBasenameMcpRequest } from "@/core/lib/ai/mcpServer";

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 60;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  return false;
}

function getClientIp(req: NextApiRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    const rawName = Array.isArray(req.query.name)
      ? req.query.name[0]
      : req.query.name || "";
    return res.status(200).json({
      protocol: "mcp",
      transport: "json-rpc-2.0-http",
      basename: rawName,
      note: 'Send JSON-RPC 2.0 POST requests (methods: "initialize", "tools/list", "tools/call", "ping"). Read-only authority enforced.',
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Method not allowed; use POST" },
    });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return res.status(429).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32000, message: "Rate limit exceeded. Try again shortly." },
    });
  }

  const rawName = Array.isArray(req.query.name)
    ? req.query.name[0]
    : req.query.name || "";

  if (!rawName.trim()) {
    return res.status(400).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32602, message: "Missing Basename route parameter" },
    });
  }

  let parsedBody = req.body;
  if (typeof parsedBody === "string") {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      return res.status(400).json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON" },
      });
    }
  }

  try {
    const profile = await loadProfileSnapshot(rawName, true);
    const seenCalls = new Set<string>();
    const response = await handleBasenameMcpRequest(parsedBody, profile, {
      listActiveReadTools: (p) => buildActiveToolDefinitions(p.aiConfig),
      executeReadTool: (toolName, toolArgs, p) =>
        executeToolSafely(toolName, toolArgs, p, seenCalls),
    });

    if (response.body === null) {
      return res.status(response.status).end();
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(response.status).json(response.body);
  } catch (err: any) {
    console.error("[/api/agent/[name]/mcp] Request failed");
    return res.status(500).json({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32603, message: "The published profile is temporarily unavailable." },
    });
  }
}
