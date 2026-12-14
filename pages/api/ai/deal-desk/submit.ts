import type { NextApiRequest, NextApiResponse } from "next";
import { loadProfileSnapshot } from "@/core/lib/ai/profileSnapshot";
import {
  buildWebhookDeliveryPayload,
  sanitizeDealBriefInput,
  type SanitizedDealBrief,
} from "@/core/lib/ai/dealDesk";
import { getDefaultDealDeskStore } from "@/core/lib/ai/dealDeskStore";
import { recordBasenameInsightEvent } from "@/core/lib/billing/usage";
import { validateSafePublicUrl } from "@/core/lib/ai/tools/untrusted";
import {
  buildX402Challenge,
  encodeX402ChallengeHeader,
  extractX402PaymentTxHash,
  verifyBaseUsdcPaymentReceipt,
} from "@/core/lib/x402";
import { SITE_URL } from "@/core/utils/constants";

// Strict per-IP anti-spam rate limiter (10 submissions / 10 minutes)
const WINDOW_MS = 10 * 60_000;
const MAX_SUBMISSIONS = 10;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_SUBMISSIONS) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  return false;
}

function getClientIp(req: NextApiRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

async function fetchSenderBaseFootprint(
  address: string
): Promise<{ txCount: number; firstTxDate: string | null } | null> {
  const apiKey =
    process.env.BASESCAN_API_KEY ||
    process.env.ETHERSCAN_API_KEY ||
    process.env.NEXT_PUBLIC_BASESCAN_API_KEY ||
    "";
  if (!apiKey) return null;
  try {
    const url = `https://api.etherscan.io/v2/api?chainid=8453&module=account&action=txlist&address=${address}&page=1&offset=50&sort=asc&apikey=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const data = await res.json();
    const list = Array.isArray(data?.result) ? data.result : [];
    const firstTs = list[0]?.timeStamp ? Number(list[0].timeStamp) : null;
    return {
      txCount: list.length,
      firstTxDate: firstTs
        ? new Date(firstTs * 1000).toISOString().slice(0, 10)
        : null,
    };
  } catch {
    return null;
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({
      ok: false,
      error: "Too many intro requests from this IP. Please try again later.",
    });
  }

  const sanitized = sanitizeDealBriefInput({
    basename: req.body?.basename || req.body?.name || "",
    category: req.body?.category || "",
    summary: req.body?.summary || "",
    budget: req.body?.budget,
    timeline: req.body?.timeline,
    contact: req.body?.contact || "",
    senderName: req.body?.senderName,
    senderAddress: req.body?.senderAddress,
    senderBasename: req.body?.senderBasename,
    paymentTxHash: req.body?.paymentTxHash,
  });

  if (!sanitized.ok) {
    return res.status(400).json({ ok: false, error: sanitized.error });
  }

  const profile = await loadProfileSnapshot(sanitized.brief.basename);
  const dealDesk = profile.aiConfig.dealDesk;

  if (dealDesk?.enabled === false) {
    return res.status(403).json({
      ok: false,
      error: `${profile.domainName} has paused direct requests right now.`,
    });
  }

  // Optional x402 Base USDC anti-spam deposit check
  let x402FeePaidUsdc: string | undefined;
  let verifiedTxHash: `0x${string}` | undefined;

  if (dealDesk?.introFeeUsdc) {
    const recipient =
      profile.wallets?.evm ||
      profile.resolvedAddress ||
      profile.registryOwner ||
      "";
    if (!recipient) {
      return res.status(422).json({
        ok: false,
        error: `${profile.domainName} requires a Base USDC intro deposit but has no Base payout wallet configured.`,
      });
    }

    const challenge = buildX402Challenge({
      recipient,
      amountUsdc: dealDesk.introFeeUsdc,
      resource: `${SITE_URL.replace(/\/+$/, "")}/api/ai/deal-desk/submit?name=${encodeURIComponent(
        profile.domainName
      )}`,
      description: `Submit verified Deal Brief to ${profile.domainName}`,
      mimeType: "application/json",
      skillCommand: "/hire",
      skillLabel: "Verified Deal Brief",
      basename: profile.domainName,
    });

    const txHash = extractX402PaymentTxHash(
      req.headers as Record<string, string | string[] | undefined>,
      req.body
    );

    if (!txHash) {
      res.setHeader("X-PAYMENT-REQUIRED", encodeX402ChallengeHeader(challenge));
      return res.status(402).json({ ok: false, ...challenge });
    }

    const verification = await verifyBaseUsdcPaymentReceipt({
      txHash,
      expectedRecipient: recipient,
      minAmountUsdc: dealDesk.introFeeUsdc,
    });

    if (!verification.ok) {
      res.setHeader("X-PAYMENT-REQUIRED", encodeX402ChallengeHeader(challenge));
      return res.status(402).json({
        ok: false,
        ...challenge,
        verificationError: verification.error,
      });
    }

    x402FeePaidUsdc = verification.amountUsdc;
    verifiedTxHash = verification.txHash;
  }

  // Enrich sender Base wallet reputation when a sender EVM address is provided
  const footprint = sanitized.brief.senderAddress
    ? await fetchSenderBaseFootprint(sanitized.brief.senderAddress)
    : null;

  const finalBrief: SanitizedDealBrief = {
    ...sanitized.brief,
    basename: profile.domainName,
    id: `brief-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderVerifiedBaseTxCount: footprint?.txCount,
    senderFirstTxDate: footprint?.firstTxDate,
    x402FeePaidUsdc,
    paymentTxHash: verifiedTxHash,
    createdAt: Date.now(),
  };

  const store = getDefaultDealDeskStore();
  await store.appendBrief(profile.domainName, finalBrief);
  await recordBasenameInsightEvent(profile.domainName, "deal_desk_lead").catch(() => {});

  // Forward to owner's private webhook destination if configured & SSRF-safe
  let webhookDelivered = false;
  const dest = await store.getDestination(profile.domainName);
  if (dest?.webhookUrl) {
    const safeCheck = validateSafePublicUrl(dest.webhookUrl);
    if (safeCheck.ok && safeCheck.url) {
      try {
        const payload = buildWebhookDeliveryPayload(
          safeCheck.url.toString(),
          finalBrief
        );
        const hookRes = await fetch(safeCheck.url.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(7000),
        });
        webhookDelivered = hookRes.ok;
      } catch {
        webhookDelivered = false;
      }
    }
  }

  return res.status(200).json({
    ok: true,
    briefId: finalBrief.id,
    basename: profile.domainName,
    storedInInbox: true,
    webhookDelivered,
    verifiedBaseTxCount: footprint?.txCount ?? null,
    x402FeePaidUsdc: x402FeePaidUsdc ?? null,
  });
}
