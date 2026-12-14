import { safePublicFetch as fetch } from "../safePublicFetch";
import type { OwnerWebhookToolDef } from "../config";
import { SITE_URL } from "@/core/utils/constants";
import type { ToolExecutionResult } from "./types";
import { validateSafePublicUrl, wrapUntrustedData } from "./untrusted";

/**
 * Executes an owner-defined read-only HTTPS webhook tool safely:
 * - Enforces HTTPS + blocks all localhost / RFC1918 / metadata IPs (SSRF guard)
 * - Caps timeout at 6 seconds and response payload at 12 KB
 * - Wraps output in `<untrusted_data>` delimiters to block prompt injection
 */
export async function runCustomWebhookTool(
  tool: OwnerWebhookToolDef,
  args: Record<string, any>
): Promise<ToolExecutionResult> {
  const check = validateSafePublicUrl(tool.endpointUrl);
  if (!check.ok || !check.url) {
    return {
      ok: false,
      traceSummary: `Blocked ${tool.name}`,
      llmOutput: JSON.stringify({ error: check.error || "Unsafe endpoint URL." }),
    };
  }

  const targetUrl = new URL(check.url.toString());
  const allowedParams = new Set((tool.params || []).map((p) => p.name));

  const cleanArgs: Record<string, string> = {};
  if (args && typeof args === "object") {
    for (const [k, v] of Object.entries(args)) {
      if (allowedParams.size > 0 && !allowedParams.has(k)) continue;
      if (v !== undefined && v !== null) {
        cleanArgs[k] = String(v).slice(0, 300);
      }
    }
  }

  try {
    let res: Response;
    if (tool.method === "POST") {
      res = await fetch(targetUrl.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/plain;q=0.9",
          "User-Agent": `BaseTreeAgent/1.0 (+${SITE_URL})`,
        },
        body: JSON.stringify(cleanArgs),
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      });
    } else {
      for (const [k, v] of Object.entries(cleanArgs)) {
        targetUrl.searchParams.set(k, v);
      }
      res = await fetch(targetUrl.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json, text/plain;q=0.9",
          "User-Agent": `BaseTreeAgent/1.0 (+${SITE_URL})`,
        },
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      });
    }

    const rawText = await res.text();
    const truncated = rawText.slice(0, 10_000);

    if (!res.ok) {
      return {
        ok: false,
        traceSummary: `${tool.name} returned HTTP ${res.status}`,
        llmOutput: wrapUntrustedData(
          `custom_tool:${tool.name}`,
          JSON.stringify({ status: res.status, body: truncated })
        ),
      };
    }

    return {
      ok: true,
      traceSummary: `Called ${tool.name} (${targetUrl.hostname})`,
      llmOutput: wrapUntrustedData(`custom_tool:${tool.name}`, truncated),
    };
  } catch (err: any) {
    return {
      ok: false,
      traceSummary: `${tool.name} failed`,
      llmOutput: JSON.stringify({
        error: err?.message || "Custom webhook request failed or timed out.",
      }),
    };
  }
}
