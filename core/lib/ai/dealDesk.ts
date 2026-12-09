import { isAddress, verifyMessage, type Address, type Hex } from "viem";
import { normalizeX402PriceUsdc } from "../x402/index.ts";

export const DEFAULT_DEAL_DESK_CATEGORIES = [
  "Advisory",
  "Smart Contract Audits",
  "Partnerships",
  "Speaking",
  "Hiring",
  "Sponsorships",
] as const;

/**
 * Strictly PUBLIC, non-sensitive Deal Desk preferences stored in `xyz.basetree.ai`.
 * Private webhook URLs, Discord/Slack/Telegram secrets, and inbox items are NEVER
 * stored in this schema or on-chain.
 */
export interface PublicDealDeskConfig {
  enabled: boolean;
  categories: string[];
  minBudgetUsd?: number;
  introFeeUsdc?: string;
  qualifyingPrompt?: string;
}

export const DEFAULT_DEAL_DESK_CONFIG: PublicDealDeskConfig = {
  enabled: false,
  categories: ["Advisory", "Partnerships"],
  minBudgetUsd: undefined,
  introFeeUsdc: undefined,
  qualifyingPrompt: "",
};

/**
 * Strips any HTML tags, control characters, and prompt-injection delimiters so
 * outgoing Discord/Slack/webhook notifications and inbox entries remain safe.
 */
export function sanitizePlainText(raw: unknown, maxLen: number): string {
  return String(raw ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Normalizes public Deal Desk config and strictly drops any secret/webhook fields
 * so secrets can NEVER be serialized into on-chain `xyz.basetree.ai` records.
 */
export function normalizeDealDeskConfig(
  raw?: Record<string, any> | null
): PublicDealDeskConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_DEAL_DESK_CONFIG, categories: [...DEFAULT_DEAL_DESK_CONFIG.categories] };
  }

  const categories = Array.isArray(raw.categories)
    ? Array.from(
        new Set(
          raw.categories
            .map((c) => sanitizePlainText(c, 32))
            .filter(Boolean)
        )
      ).slice(0, 6)
    : [...DEFAULT_DEAL_DESK_CONFIG.categories];

  const rawMinBudget = Number(raw.minBudgetUsd);
  const minBudgetUsd =
    Number.isFinite(rawMinBudget) && rawMinBudget > 0
      ? Math.min(Math.round(rawMinBudget), 1_000_000)
      : undefined;

  const introFeeUsdc = normalizeX402PriceUsdc(raw.introFeeUsdc);
  const qualifyingPrompt = sanitizePlainText(raw.qualifyingPrompt, 240);

  return {
    enabled: Boolean(raw.enabled),
    categories: categories.length > 0 ? categories : ["Advisory", "Partnerships"],
    ...(minBudgetUsd !== undefined ? { minBudgetUsd } : {}),
    ...(introFeeUsdc ? { introFeeUsdc } : {}),
    ...(qualifyingPrompt ? { qualifyingPrompt } : {}),
  };
}

export interface DealBriefInput {
  basename: string;
  category: string;
  summary: string;
  budget?: string;
  timeline?: string;
  contact: string;
  senderName?: string;
  senderAddress?: string;
  senderBasename?: string;
  paymentTxHash?: string;
}

export interface SanitizedDealBrief {
  id: string;
  basename: string;
  category: string;
  summary: string;
  budget: string;
  timeline: string;
  contact: string;
  senderName: string;
  senderAddress: Address | null;
  senderBasename: string | null;
  senderVerifiedBaseTxCount?: number;
  senderFirstTxDate?: string | null;
  x402FeePaidUsdc?: string;
  paymentTxHash?: Hex;
  createdAt: number;
}

export function sanitizeDealBriefInput(
  input: DealBriefInput
): { ok: true; brief: Omit<SanitizedDealBrief, "id" | "createdAt"> } | { ok: false; error: string } {
  const basename = sanitizePlainText(input.basename, 120).toLowerCase();
  if (!basename) {
    return { ok: false, error: "Target Basename is required." };
  }

  const category = sanitizePlainText(input.category || "General Inquiry", 48);
  const summary = sanitizePlainText(input.summary, 900);
  if (summary.length < 10) {
    return {
      ok: false,
      error: "Please include at least a short 1-sentence brief (10+ characters).",
    };
  }

  const contact = sanitizePlainText(input.contact, 160);
  if (contact.length < 3) {
    return {
      ok: false,
      error: "Provide a contact handle (Telegram, X, email, or Farcaster) so the owner can reply.",
    };
  }

  const budget = sanitizePlainText(input.budget || "Not specified", 80);
  const timeline = sanitizePlainText(input.timeline || "Flexible", 80);
  const senderName = sanitizePlainText(input.senderName || "", 80);
  const rawSenderAddr = String(input.senderAddress || "").trim();
  const senderAddress = isAddress(rawSenderAddr) ? (rawSenderAddr as Address) : null;
  const rawSenderBasename = sanitizePlainText(input.senderBasename || "", 100).toLowerCase();
  const senderBasename = rawSenderBasename.endsWith(".base.eth")
    ? rawSenderBasename
    : null;

  return {
    ok: true,
    brief: {
      basename,
      category,
      summary,
      budget,
      timeline,
      contact,
      senderName,
      senderAddress,
      senderBasename,
    },
  };
}

export type DealDeskAuthAction =
  | "save_destination"
  | "test_destination"
  | "clear_destination"
  | "list_inbox";

export const DEAL_DESK_AUTH_MAX_AGE_MS = 10 * 60_000;

/**
 * Deterministic EIP-191 message signed by the Basename owner in Studio to
 * manage their private Deal Desk webhook destination and read their Inbox.
 */
export function buildDealDeskAuthMessage(params: {
  basename: string;
  action: DealDeskAuthAction;
  timestamp: number;
}): string {
  const cleanName = params.basename.trim().toLowerCase();
  return [
    "BaseTree Deal Desk Owner Verification",
    `Basename: ${cleanName}`,
    `Action: ${params.action}`,
    `Timestamp: ${params.timestamp}`,
  ].join("\n");
}

export async function verifyDealDeskOwnerAuth(
  params: {
    basename: string;
    action: DealDeskAuthAction;
    address: string;
    timestamp: number;
    signature: string;
  },
  deps: {
    checkCanManage: (basename: string, address: string) => Promise<boolean>;
    nowMs?: number;
  }
): Promise<{ ok: true; address: Address } | { ok: false; error: string }> {
  const nowMs = deps.nowMs ?? Date.now();
  if (!isAddress(params.address)) {
    return { ok: false, error: "Valid EVM wallet address is required." };
  }
  if (
    typeof params.timestamp !== "number" ||
    !Number.isFinite(params.timestamp) ||
    Math.abs(nowMs - params.timestamp) > DEAL_DESK_AUTH_MAX_AGE_MS
  ) {
    return {
      ok: false,
      error: "Owner signature timestamp expired. Please sign again.",
    };
  }
  if (typeof params.signature !== "string" || !params.signature.startsWith("0x")) {
    return { ok: false, error: "Valid EIP-191 wallet signature is required." };
  }

  const message = buildDealDeskAuthMessage({
    basename: params.basename,
    action: params.action,
    timestamp: params.timestamp,
  });

  let sigValid = false;
  try {
    sigValid = await verifyMessage({
      address: params.address as Address,
      message,
      signature: params.signature as Hex,
    });
  } catch {
    sigValid = false;
  }

  if (!sigValid) {
    return { ok: false, error: "Wallet signature verification failed." };
  }

  const canManage = await deps.checkCanManage(params.basename, params.address);
  if (!canManage) {
    return {
      ok: false,
      error: `Connected wallet is not an authorized owner/manager of ${params.basename}.`,
    };
  }

  return { ok: true, address: params.address as Address };
}

export function maskWebhookUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const parts = parsed.pathname.split("/").filter(Boolean);
    const prefix = parts.slice(0, 2).join("/");
    return `${parsed.hostname}/${prefix ? `${prefix}/` : ""}••••`;
  } catch {
    return "configured (masked)";
  }
}

/**
 * Formats an outgoing Deal Brief payload compatible with Discord webhooks,
 * Slack Incoming Webhooks, or standard HTTPS JSON endpoints.
 */
export function buildWebhookDeliveryPayload(
  webhookUrl: string,
  brief: SanitizedDealBrief
): Record<string, unknown> {
  const senderBadge = [
    brief.senderBasename || brief.senderName || "Visitor",
    brief.senderAddress
      ? `(${brief.senderAddress.slice(0, 6)}…${brief.senderAddress.slice(-4)})`
      : "",
    typeof brief.senderVerifiedBaseTxCount === "number"
      ? `· ${brief.senderVerifiedBaseTxCount}+ Base txs`
      : "",
    brief.x402FeePaidUsdc ? `· Paid $${brief.x402FeePaidUsdc} USDC` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const formattedText = [
    `**New Verified BaseTree Deal Brief for ${brief.basename}**`,
    `**Category:** ${brief.category}`,
    `**From:** ${senderBadge}`,
    `**Budget:** ${brief.budget} | **Timeline:** ${brief.timeline}`,
    `**Contact:** ${brief.contact}`,
    `**Brief:** ${brief.summary}`,
  ].join("\n");

  const lower = webhookUrl.toLowerCase();
  if (lower.includes("discord.com/api/webhooks") || lower.includes("discordapp.com/api/webhooks")) {
    return {
      username: "BaseTree Deal Desk",
      content: formattedText,
    };
  }

  if (lower.includes("hooks.slack.com/")) {
    return {
      text: formattedText.replace(/\*\*/g, "*"),
    };
  }

  return {
    event: "basetree.deal_brief",
    basename: brief.basename,
    brief,
    text: formattedText,
  };
}
