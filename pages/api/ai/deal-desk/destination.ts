import type { NextApiRequest, NextApiResponse } from "next";
import { getBasenameOwnership } from "@/core/lib/ens";
import {
  buildWebhookDeliveryPayload,
  maskWebhookUrl,
  verifyDealDeskOwnerAuth,
  type DealDeskAuthAction,
  type SanitizedDealBrief,
} from "@/core/lib/ai/dealDesk";
import { getDefaultDealDeskStore } from "@/core/lib/ai/dealDeskStore";
import { validateSafePublicUrl } from "@/core/lib/ai/tools/untrusted";
import { normalizeBasenameInput } from "@/core/lib/ai/profileSnapshot";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const store = getDefaultDealDeskStore();

  // Public GET returns ONLY non-sensitive metadata (never exposes webhook URL/secret)
  if (req.method === "GET") {
    const rawName = Array.isArray(req.query.name)
      ? req.query.name[0]
      : req.query.name;
    if (!rawName || typeof rawName !== "string") {
      return res.status(400).json({ error: "Missing `name` query parameter." });
    }
    const basename = normalizeBasenameInput(rawName);
    const [dest, briefs] = await Promise.all([
      store.getDestination(basename),
      store.listBriefs(basename),
    ]);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      basename,
      hasDestination: Boolean(dest?.webhookUrl),
      maskedDestination: dest?.webhookUrl ? maskWebhookUrl(dest.webhookUrl) : null,
      updatedAt: dest?.updatedAt ?? null,
      inboxCount: briefs.length,
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { name, action, address, timestamp, signature, webhookUrl } =
    req.body || {};

  const validActions: DealDeskAuthAction[] = [
    "save_destination",
    "test_destination",
    "clear_destination",
    "list_inbox",
  ];
  if (!name || typeof name !== "string") {
    return res.status(400).json({ ok: false, error: "Basename is required." });
  }
  if (!validActions.includes(action)) {
    return res.status(400).json({ ok: false, error: "Invalid Deal Desk action." });
  }

  const basename = normalizeBasenameInput(name);

  // Fail-closed EIP-191 signature + on-chain Base ownership check
  const auth = await verifyDealDeskOwnerAuth(
    {
      basename,
      action,
      address: String(address || ""),
      timestamp: Number(timestamp),
      signature: String(signature || ""),
    },
    {
      checkCanManage: async (domain, wallet) => {
        const ownership = await getBasenameOwnership(domain, wallet);
        return ownership.canManage;
      },
    }
  );

  if (!auth.ok) {
    return res.status(403).json({ ok: false, error: auth.error });
  }

  if (action === "list_inbox") {
    const briefs = await store.listBriefs(basename);
    return res.status(200).json({ ok: true, basename, briefs });
  }

  if (action === "clear_destination") {
    await store.clearDestination(basename);
    return res.status(200).json({
      ok: true,
      hasDestination: false,
      maskedDestination: null,
    });
  }

  if (action === "save_destination") {
    const safeCheck = validateSafePublicUrl(String(webhookUrl || ""));
    if (!safeCheck.ok || !safeCheck.url) {
      return res.status(400).json({
        ok: false,
        error: safeCheck.error || "Enter a valid public HTTPS webhook URL.",
      });
    }
    const cleanUrl = safeCheck.url.toString();
    await store.setDestination({
      basename,
      webhookUrl: cleanUrl,
      updatedAt: Date.now(),
      updatedBy: auth.address,
    });
    return res.status(200).json({
      ok: true,
      hasDestination: true,
      maskedDestination: maskWebhookUrl(cleanUrl),
    });
  }

  if (action === "test_destination") {
    const saved = await store.getDestination(basename);
    const targetUrl =
      typeof webhookUrl === "string" && webhookUrl.trim()
        ? webhookUrl.trim()
        : saved?.webhookUrl || "";
    const safeCheck = validateSafePublicUrl(targetUrl);
    if (!safeCheck.ok || !safeCheck.url) {
      return res.status(400).json({
        ok: false,
        error:
          safeCheck.error ||
          "No valid public HTTPS webhook configured to test.",
      });
    }

    const testBrief: SanitizedDealBrief = {
      id: `test-${Date.now()}`,
      basename,
      category: "Test Notification",
      summary: `Test notification from BaseTree Deal Desk for ${basename}. Your private webhook is connected and ready to receive verified inbound briefs.`,
      budget: "$2,500 USDC",
      timeline: "This week",
      contact: "@basetree_test",
      senderName: "BaseTree Studio",
      senderAddress: auth.address,
      senderBasename: basename,
      createdAt: Date.now(),
    };

    try {
      const payload = buildWebhookDeliveryPayload(
        safeCheck.url.toString(),
        testBrief
      );
      const hookRes = await fetch(safeCheck.url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!hookRes.ok) {
        return res.status(502).json({
          ok: false,
          error: `Webhook endpoint returned HTTP ${hookRes.status}.`,
        });
      }
      return res.status(200).json({
        ok: true,
        delivered: true,
        status: hookRes.status,
      });
    } catch (err: any) {
      return res.status(502).json({
        ok: false,
        error: err?.message || "Failed to reach webhook URL.",
      });
    }
  }

  return res.status(400).json({ ok: false, error: "Unsupported action." });
}
