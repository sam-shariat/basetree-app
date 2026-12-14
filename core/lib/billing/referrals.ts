import { createPublicClient, http, isAddress, type Hex } from "viem";
import { base } from "viem/chains";
import {
  getBasenameBillingStatus,
  getDefaultBillingStore,
  type BillingStore,
  type ReferralUsageStats,
} from "./usage.ts";
import {
  FREE_MAX_BONUS_CREDITS,
  REFERRED_REWARD_CREDITS,
  REFERRER_REWARD_CREDITS,
  TIER_3_REFERRAL_BONUS,
  TIER_5_REFERRAL_BONUS,
  buildReferralUrl,
  normalizeReferralBasename,
} from "./referralClient.ts";

export * from "./referralClient.ts";

export interface ReferralStatusResponse {
  basename: string;
  referralUrl: string;
  bonusCredits: number;
  qualifiedCount: number;
  totalEarned: number;
  totalUsed: number;
  nextTierTarget: number;
  nextTierReward: number;
}

export interface ClaimReferralParams {
  referrerBasename: string;
  referredBasename: string;
  referredWallet: string;
  txHash: string;
}

export type ClaimReferralResult =
  | {
      ok: true;
      referrerBasename: string;
      referredBasename: string;
      referrerCreditsAwarded: number;
      referredCreditsAwarded: number;
      tierBonusAwarded: number;
      qualifiedCount: number;
    }
  | {
      ok: false;
      code:
        | "INVALID_PARAMS"
        | "SELF_REFERRAL"
        | "OWNERSHIP_INVALID"
        | "TX_NOT_VERIFIED"
        | "REPLAYED_TX"
        | "ALREADY_CLAIMED";
      error: string;
    };

export interface ReferralClaimDeps {
  store?: BillingStore;
  nowMs?: number;
  resolveOwners?: (params: {
    referrerBasename: string;
    referredBasename: string;
    referredWallet: string;
  }) => Promise<{
    canManageReferred: boolean;
    referrerOwner: string | null;
  }>;
  getReceipt?: (
    txHash: Hex
  ) => Promise<{ status: "success" | "reverted" | string; from?: string } | null>;
}

async function defaultResolveOwners(params: {
  referrerBasename: string;
  referredBasename: string;
  referredWallet: string;
}) {
  const { getBasenameOwnership } = await import("../ens.ts");
  const [referredOwnership, referrerOwnership] = await Promise.all([
    getBasenameOwnership(params.referredBasename, params.referredWallet),
    getBasenameOwnership(params.referrerBasename),
  ]);
  const referrerOwner =
    referrerOwnership.nftOwner ||
    referrerOwnership.registryOwner ||
    referrerOwnership.resolvedAddress ||
    null;
  return {
    canManageReferred: referredOwnership.canManage,
    referrerOwner,
  };
}

async function defaultGetBaseReceipt(txHash: Hex) {
  const alchemyKey =
    process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API || "";
  const rpcUrl = alchemyKey
    ? `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`
    : "https://mainnet.base.org";
  const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
  try {
    return await client.getTransactionReceipt({ hash: txHash });
  } catch {
    return null;
  }
}

export async function getReferralStatus(
  rawBasename: string,
  store: BillingStore = getDefaultBillingStore(),
  nowMs: number = Date.now()
): Promise<ReferralStatusResponse> {
  const basename = normalizeReferralBasename(rawBasename);
  const status = await getBasenameBillingStatus(basename, store, nowMs);
  const qualifiedCount = status.referrals?.qualifiedCount ?? 0;

  let nextTierTarget = 3;
  let nextTierReward = TIER_3_REFERRAL_BONUS;
  if (qualifiedCount >= 3 && qualifiedCount < 5) {
    nextTierTarget = 5;
    nextTierReward = TIER_5_REFERRAL_BONUS;
  } else if (qualifiedCount >= 5) {
    nextTierTarget = qualifiedCount + 5;
    nextTierReward = REFERRER_REWARD_CREDITS;
  }

  return {
    basename: status.basename,
    referralUrl: buildReferralUrl(status.basename),
    bonusCredits: status.bonusCredits,
    qualifiedCount,
    totalEarned: status.referrals?.totalEarned ?? 0,
    totalUsed: status.referrals?.totalUsed ?? 0,
    nextTierTarget,
    nextTierReward,
  };
}

export async function claimReferralReward(
  params: ClaimReferralParams,
  deps: ReferralClaimDeps = {}
): Promise<ClaimReferralResult> {
  const referrerBasename = normalizeReferralBasename(params.referrerBasename);
  const referredBasename = normalizeReferralBasename(params.referredBasename);
  const referredWallet = String(params.referredWallet || "").trim();
  const txHash = String(params.txHash || "").trim();

  if (
    !referrerBasename ||
    !referredBasename ||
    !isAddress(referredWallet) ||
    !/^0x[0-9a-fA-F]{64}$/.test(txHash)
  ) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Valid referrer Basename, referred Basename, wallet, and Base txHash are required.",
    };
  }

  if (referrerBasename === referredBasename) {
    return {
      ok: false,
      code: "SELF_REFERRAL",
      error: "Self-referrals are not eligible for bonus AI message credits.",
    };
  }

  const store = deps.store ?? getDefaultBillingStore();
  const nowMs = deps.nowMs ?? Date.now();
  const txKey = `ref:tx:${txHash.toLowerCase()}`;
  const claimedNameKey = `ref:claimed:${referredBasename}`;
  const claimedWalletKey = `ref:wallet:${referredWallet.toLowerCase()}`;

  const [existingTx, existingName, existingWallet] = await Promise.all([
    store.getJson(txKey),
    store.getJson(claimedNameKey),
    store.getJson(claimedWalletKey),
  ]);

  if (existingTx) {
    return {
      ok: false,
      code: "REPLAYED_TX",
      error: "This Base transaction has already been redeemed for a referral reward.",
    };
  }

  if (existingName || existingWallet) {
    return {
      ok: false,
      code: "ALREADY_CLAIMED",
      error: "This Basename or wallet has already claimed a referral reward.",
    };
  }

  const ownerResolver = deps.resolveOwners ?? defaultResolveOwners;
  const { canManageReferred, referrerOwner } = await ownerResolver({
    referrerBasename,
    referredBasename,
    referredWallet,
  });

  if (!canManageReferred || !referrerOwner || !isAddress(referrerOwner)) {
    return {
      ok: false,
      code: "OWNERSHIP_INVALID",
      error: "Could not verify distinct Basename ownership on Base Mainnet.",
    };
  }

  if (referrerOwner.toLowerCase() === referredWallet.toLowerCase()) {
    return {
      ok: false,
      code: "SELF_REFERRAL",
      error: "Referrer and referred Basenames must be controlled by different wallets.",
    };
  }

  const receiptFetcher = deps.getReceipt ?? defaultGetBaseReceipt;
  const receipt = await receiptFetcher(txHash as Hex);
  if (!receipt || receipt.status !== "success") {
    return {
      ok: false,
      code: "TX_NOT_VERIFIED",
      error: "Base activation transaction could not be verified as succeeded.",
    };
  }

  const referrerBilling = await getBasenameBillingStatus(
    referrerBasename,
    store,
    nowMs
  );
  const currentStats = (await store.getJson<ReferralUsageStats>(
    `ref:stats:${referrerBasename}`
  )) || { qualifiedCount: 0, totalEarned: 0, totalUsed: 0 };

  const nextQualifiedCount = Number(currentStats.qualifiedCount || 0) + 1;
  const tierBonus =
    nextQualifiedCount === 3
      ? TIER_3_REFERRAL_BONUS
      : nextQualifiedCount === 5
      ? TIER_5_REFERRAL_BONUS
      : 0;

  const rawReferrerGrant = REFERRER_REWARD_CREDITS + tierBonus;
  const currentReferrerCredits = referrerBilling.bonusCredits;
  const referrerCap = referrerBilling.isPro ? Infinity : FREE_MAX_BONUS_CREDITS;
  const referrerCreditsAwarded = Math.max(
    0,
    Math.min(rawReferrerGrant, referrerCap - currentReferrerCredits)
  );
  const referredCreditsAwarded = REFERRED_REWARD_CREDITS;

  await Promise.all([
    store.setJson(txKey, {
      referrerBasename,
      referredBasename,
      referredWallet: referredWallet.toLowerCase(),
      claimedAt: nowMs,
    }),
    store.setJson(claimedNameKey, {
      referrerBasename,
      referredWallet: referredWallet.toLowerCase(),
      txHash: txHash.toLowerCase(),
      claimedAt: nowMs,
    }),
    store.setJson(claimedWalletKey, {
      referrerBasename,
      referredBasename,
      claimedAt: nowMs,
    }),
    store.setJson<ReferralUsageStats>(`ref:stats:${referrerBasename}`, {
      qualifiedCount: nextQualifiedCount,
      totalEarned: Number(currentStats.totalEarned || 0) + referrerCreditsAwarded,
      totalUsed: Number(currentStats.totalUsed || 0),
    }),
    referrerCreditsAwarded > 0
      ? store.incrementCounterBy(
          `credits:${referrerBasename}`,
          referrerCreditsAwarded,
          true
        )
      : Promise.resolve(currentReferrerCredits),
    store.incrementCounterBy(
      `credits:${referredBasename}`,
      referredCreditsAwarded,
      true
    ),
  ]);

  return {
    ok: true,
    referrerBasename,
    referredBasename,
    referrerCreditsAwarded,
    referredCreditsAwarded,
    tierBonusAwarded: tierBonus,
    qualifiedCount: nextQualifiedCount,
  };
}
