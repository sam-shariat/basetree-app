import { isAddress, type Address } from "viem";
import { X402_BASE_CHAIN_ID, X402_BASE_USDC_ADDRESS } from "../x402/index.ts";

export type BillingTier = "free" | "pro";
export type BillingPlanCycle = "monthly" | "annual";

/**
 * Approved Free Tier vs. BaseTree Pro limits.
 * Core on-chain Basename ownership, Studio profile editing, and Basename
 * registration (0% markup) remain permanently free for all users.
 */
export const FREE_MONTHLY_CHAT_LIMIT = 30;
export const FREE_COPILOT_LIMIT = 3;
export const FREE_CUSTOM_SKILLS_LIMIT = 1;
export const FREE_CUSTOM_TOOLS_LIMIT = 0;

export const PRO_MONTHLY_CHAT_LIMIT = 2000;
export const PRO_COPILOT_LIMIT = 500;
export const PRO_CUSTOM_SKILLS_LIMIT = 10;
export const PRO_CUSTOM_TOOLS_LIMIT = 5;

/** Guaranteed 0% fee markup on Basename minting for both Free and Pro */
export const BASENAME_REGISTRATION_MARKUP_BPS = 0 as const;

export const PRO_MONTHLY_USDC = "9.00" as const;
export const PRO_ANNUAL_USDC = "79.00" as const;

export const PRO_BASE_CHAIN_ID = X402_BASE_CHAIN_ID;
export const PRO_BASE_USDC_ADDRESS = X402_BASE_USDC_ADDRESS;

/**
 * Default BaseTree treasury wallet receiving BaseTree Pro USDC subscriptions on Base.
 * Override cleanly via NEXT_PUBLIC_BASETREE_TREASURY_ADDRESS in .env.
 */
export const DEFAULT_BASETREE_TREASURY =
  "0xFcB40C86f4C23fe9883f820B06c66a96a4b315A5" as const;

export function getBaseTreeTreasuryAddress(): Address {
  const configured = process.env.NEXT_PUBLIC_BASETREE_TREASURY_ADDRESS?.trim();
  if (configured && isAddress(configured)) {
    return configured as Address;
  }
  return DEFAULT_BASETREE_TREASURY;
}

export interface ProPlanOption {
  cycle: BillingPlanCycle;
  label: string;
  priceUsdc: string;
  durationDays: number;
  durationMs: number;
  savingsBadge?: string;
}

export const PRO_PLAN_OPTIONS: Record<BillingPlanCycle, ProPlanOption> = {
  monthly: {
    cycle: "monthly",
    label: "Pro Monthly",
    priceUsdc: PRO_MONTHLY_USDC,
    durationDays: 30,
    durationMs: 30 * 24 * 60 * 60 * 1000,
  },
  annual: {
    cycle: "annual",
    label: "Pro Annual",
    priceUsdc: PRO_ANNUAL_USDC,
    durationDays: 365,
    durationMs: 365 * 24 * 60 * 60 * 1000,
    savingsBadge: "Save 27%",
  },
};

export interface PlanEntitlements {
  tier: BillingTier;
  monthlyChatLimit: number;
  copilotLimit: number;
  customSkillsLimit: number;
  customToolsLimit: number;
  deepToolsEnabled: boolean;
  customWebhooksEnabled: boolean;
  hideBrandingAllowed: boolean;
  x402PlatformFeeBps: number;
  basenameMarkupBps: 0;
}

export function getPlanEntitlements(tier: BillingTier): PlanEntitlements {
  if (tier === "pro") {
    return {
      tier: "pro",
      monthlyChatLimit: PRO_MONTHLY_CHAT_LIMIT,
      copilotLimit: PRO_COPILOT_LIMIT,
      customSkillsLimit: PRO_CUSTOM_SKILLS_LIMIT,
      customToolsLimit: PRO_CUSTOM_TOOLS_LIMIT,
      deepToolsEnabled: true,
      customWebhooksEnabled: true,
      hideBrandingAllowed: true,
      x402PlatformFeeBps: 0,
      basenameMarkupBps: BASENAME_REGISTRATION_MARKUP_BPS,
    };
  }

  return {
    tier: "free",
    monthlyChatLimit: FREE_MONTHLY_CHAT_LIMIT,
    copilotLimit: FREE_COPILOT_LIMIT,
    customSkillsLimit: FREE_CUSTOM_SKILLS_LIMIT,
    customToolsLimit: FREE_CUSTOM_TOOLS_LIMIT,
    deepToolsEnabled: false,
    customWebhooksEnabled: false,
    hideBrandingAllowed: false,
    x402PlatformFeeBps: 0, // 100% direct Base USDC transfers on both Free and Pro
    basenameMarkupBps: BASENAME_REGISTRATION_MARKUP_BPS,
  };
}

/** Both tiers have finite allowances; Pro must never be told to upgrade to itself. */
export function monthlyQuotaMessage(name: string, kind: "chat" | "studio", limit: number, plan: string): string {
  const noun = kind === "studio" ? "Studio assistant requests" : "AI messages";
  return `${name} has reached its monthly allowance of ${limit} ${noun}. ${plan === "pro" ? "Your allowance resets next month." : "The owner can earn +50 bonus AI messages per referral or upgrade to BaseTree Pro in Studio."}`;
}

const DEFAULT_SHOWCASE_BASENAMES = ["basetree.base.eth"];

/**
 * Showcase demo Basenames (used in the landing Hero live agent console) bypass
 * the 30/mo Free visitor cap while remaining guarded by per-IP rate limiting.
 */
export function isShowcaseExemptBasename(rawName: string): boolean {
  const cleaned = String(rawName || "").trim().toLowerCase();
  if (!cleaned) return false;
  const normalized = cleaned.includes(".") ? cleaned : `${cleaned}.base.eth`;
  const configured = (process.env.BASETREE_SHOWCASE_NAMES || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .map((s) => (s.includes(".") ? s : `${s}.base.eth`));
  const allow = new Set([...DEFAULT_SHOWCASE_BASENAMES, ...configured]);
  return allow.has(normalized);
}
