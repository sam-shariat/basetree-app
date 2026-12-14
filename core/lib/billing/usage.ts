import fs from "node:fs";
import path from "node:path";
import type { Address, Hex } from "viem";
import {
  PRO_BASE_CHAIN_ID,
  PRO_BASE_USDC_ADDRESS,
  PRO_PLAN_OPTIONS,
  getBaseTreeTreasuryAddress,
  getPlanEntitlements,
  type BillingPlanCycle,
  type BillingTier,
  type PlanEntitlements,
} from "./plans.ts";
import {
  X402ReplayGuard,
  verifyBaseUsdcPaymentReceipt,
  type TransactionReceiptLike,
} from "../x402/index.ts";

export interface ProSubscriptionRecord {
  basename: string;
  tier: "pro";
  cycle: BillingPlanCycle;
  activatedAt: number;
  expiresAt: number;
  txHash: Hex;
  payer: Address | null;
  amountUsdc: string;
}

export interface ReferralUsageStats {
  qualifiedCount: number;
  totalEarned: number;
  totalUsed: number;
}

export interface BasenameBillingStatus {
  basename: string;
  plan: BillingTier;
  isPro: boolean;
  monthKey: string;
  subscription: ProSubscriptionRecord | null;
  chatUsed: number;
  chatLimit: number;
  chatRemaining: number;
  bonusCredits: number;
  totalRemainingMessages: number;
  referrals?: ReferralUsageStats;
  copilotUsed: number;
  copilotLimit: number;
  copilotRemaining: number;
  insights?: {
    dealDeskLeads: number;
    x402Unlocks: number;
  };
  entitlements: PlanEntitlements;
  treasuryAddress: Address;
  usdcAddress: Address;
  chainId: 8453;
}

export interface BillingStore {
  getSubscription(basename: string): Promise<ProSubscriptionRecord | null>;
  setSubscription(basename: string, sub: ProSubscriptionRecord): Promise<void>;
  getCounter(key: string): Promise<number>;
  incrementCounter(key: string): Promise<number>;
  incrementCounterBy(
    key: string,
    delta: number,
    persistNoExpiry?: boolean
  ): Promise<number>;
  getJson<T = unknown>(key: string): Promise<T | null>;
  setJson<T = unknown>(key: string, value: T): Promise<void>;
  isTxConsumed(txHash: string): Promise<boolean>;
  markTxConsumed(
    txHash: string,
    meta: { basename: string; cycle: BillingPlanCycle; activatedAt: number }
  ): Promise<void>;
}

interface PersistedBillingFile {
  subscriptions: Record<string, ProSubscriptionRecord>;
  counters: Record<string, number>;
  jsonStore?: Record<string, unknown>;
  consumedTxs: Record<
    string,
    { basename: string; cycle: BillingPlanCycle; activatedAt: number }
  >;
}

export function normalizeBillingBasename(raw: string): string {
  const cleaned = String(raw || "").trim().toLowerCase();
  if (!cleaned) return "";
  return cleaned.includes(".") ? cleaned : `${cleaned}.base.eth`;
}

export function getCurrentMonthKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function createMemoryBillingStore(): BillingStore {
  const subscriptions = new Map<string, ProSubscriptionRecord>();
  const counters = new Map<string, number>();
  const jsonStore = new Map<string, string>();
  const consumedTxs = new Map<
    string,
    { basename: string; cycle: BillingPlanCycle; activatedAt: number }
  >();

  return {
    async getSubscription(basename) {
      return subscriptions.get(basename.toLowerCase()) ?? null;
    },
    async setSubscription(basename, sub) {
      subscriptions.set(basename.toLowerCase(), sub);
    },
    async getCounter(key) {
      return counters.get(key) ?? 0;
    },
    async incrementCounter(key) {
      const next = (counters.get(key) ?? 0) + 1;
      counters.set(key, next);
      return next;
    },
    async incrementCounterBy(key, delta) {
      const next = (counters.get(key) ?? 0) + delta;
      counters.set(key, next);
      return next;
    },
    async getJson<T = unknown>(key: string) {
      const raw = jsonStore.get(key);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    async setJson<T = unknown>(key: string, value: T) {
      jsonStore.set(key, JSON.stringify(value));
    },
    async isTxConsumed(txHash) {
      return consumedTxs.has(txHash.toLowerCase());
    },
    async markTxConsumed(txHash, meta) {
      consumedTxs.set(txHash.toLowerCase(), meta);
    },
  };
}

/**
 * Local durable JSON store (`.basetree-data/billing.json`, gitignored) so
 * Pro subscriptions & monthly AI metering survive dev server restarts cleanly.
 * Automatically degrades safely to in-memory if the filesystem is read-only.
 */
export function createFileBillingStore(filePath?: string): BillingStore {
  const resolvedPath =
    filePath || path.join(process.cwd(), ".basetree-data", "billing.json");
  let memoryFallback: PersistedBillingFile = {
    subscriptions: {},
    counters: {},
    jsonStore: {},
    consumedTxs: {},
  };

  const readState = (): PersistedBillingFile => {
    try {
      if (fs.existsSync(resolvedPath)) {
        const raw = fs.readFileSync(resolvedPath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          memoryFallback = {
            subscriptions: parsed.subscriptions || {},
            counters: parsed.counters || {},
            jsonStore: parsed.jsonStore || {},
            consumedTxs: parsed.consumedTxs || {},
          };
        }
      }
    } catch {
      // Keep memoryFallback on read error
    }
    return memoryFallback;
  };

  const writeState = (state: PersistedBillingFile) => {
    memoryFallback = state;
    try {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
      fs.writeFileSync(resolvedPath, JSON.stringify(state, null, 2), "utf8");
    } catch {
      // Read-only serverless filesystem — stay in memory without crashing
    }
  };

  return {
    async getSubscription(basename) {
      const state = readState();
      return state.subscriptions[basename.toLowerCase()] ?? null;
    },
    async setSubscription(basename, sub) {
      const state = readState();
      state.subscriptions[basename.toLowerCase()] = sub;
      writeState(state);
    },
    async getCounter(key) {
      const state = readState();
      return state.counters[key] ?? 0;
    },
    async incrementCounter(key) {
      const state = readState();
      const next = (state.counters[key] ?? 0) + 1;
      state.counters[key] = next;
      writeState(state);
      return next;
    },
    async incrementCounterBy(key, delta) {
      const state = readState();
      const next = (state.counters[key] ?? 0) + delta;
      state.counters[key] = next;
      writeState(state);
      return next;
    },
    async getJson<T = unknown>(key: string) {
      const state = readState();
      const val = state.jsonStore?.[key];
      return (val as T | undefined) ?? null;
    },
    async setJson<T = unknown>(key: string, value: T) {
      const state = readState();
      if (!state.jsonStore) state.jsonStore = {};
      state.jsonStore[key] = value;
      writeState(state);
    },
    async isTxConsumed(txHash) {
      const state = readState();
      return Boolean(state.consumedTxs[txHash.toLowerCase()]);
    },
    async markTxConsumed(txHash, meta) {
      const state = readState();
      state.consumedTxs[txHash.toLowerCase()] = meta;
      writeState(state);
    },
  };
}

/**
 * Optional Vercel KV / Upstash Redis REST adapter when KV_REST_API_URL + KV_REST_API_TOKEN exist.
 */
function createUpstashKvBillingStore(
  restUrl: string,
  restToken: string
): BillingStore {
  const baseUrl = restUrl.replace(/\/+$/, "");

  const cmd = async <T = any>(args: Array<string | number>): Promise<T> => {
    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`KV HTTP ${res.status}`);
    const data = await res.json();
    return data?.result as T;
  };

  return {
    async getSubscription(basename) {
      const raw = await cmd<string | null>([
        "GET",
        `bt:pro:sub:${basename.toLowerCase()}`,
      ]);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as ProSubscriptionRecord;
      } catch {
        return null;
      }
    },
    async setSubscription(basename, sub) {
      await cmd([
        "SET",
        `bt:pro:sub:${basename.toLowerCase()}`,
        JSON.stringify(sub),
      ]);
    },
    async getCounter(key) {
      const val = await cmd<string | number | null>(["GET", `bt:pro:cnt:${key}`]);
      return val ? Number(val) || 0 : 0;
    },
    async incrementCounter(key) {
      const val = await cmd<number>(["INCR", `bt:pro:cnt:${key}`]);
      // Expire monthly counters cleanly after 45 days
      await cmd(["EXPIRE", `bt:pro:cnt:${key}`, 45 * 24 * 3600]).catch(() => {});
      return Number(val) || 1;
    },
    async incrementCounterBy(key, delta, persistNoExpiry = false) {
      const val = await cmd<number>(["INCRBY", `bt:pro:cnt:${key}`, delta]);
      if (!persistNoExpiry) {
        await cmd(["EXPIRE", `bt:pro:cnt:${key}`, 45 * 24 * 3600]).catch(() => {});
      }
      return Number(val) || 0;
    },
    async getJson<T = unknown>(key: string) {
      const raw = await cmd<string | null>(["GET", `bt:pro:json:${key}`]);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    async setJson<T = unknown>(key: string, value: T) {
      await cmd(["SET", `bt:pro:json:${key}`, JSON.stringify(value)]);
    },
    async isTxConsumed(txHash) {
      const val = await cmd<string | null>([
        "GET",
        `bt:pro:tx:${txHash.toLowerCase()}`,
      ]);
      return Boolean(val);
    },
    async markTxConsumed(txHash, meta) {
      await cmd([
        "SET",
        `bt:pro:tx:${txHash.toLowerCase()}`,
        JSON.stringify(meta),
      ]);
    },
  };
}

let defaultStoreSingleton: BillingStore | null = null;

export function getDefaultBillingStore(): BillingStore {
  if (defaultStoreSingleton) return defaultStoreSingleton;
  const kvUrl =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim();
  const kvToken =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (kvUrl && kvToken) {
    defaultStoreSingleton = createUpstashKvBillingStore(kvUrl, kvToken);
  } else {
    defaultStoreSingleton = createFileBillingStore();
  }
  return defaultStoreSingleton;
}

export async function getBasenameBillingStatus(
  rawBasename: string,
  store: BillingStore = getDefaultBillingStore(),
  nowMs: number = Date.now()
): Promise<BasenameBillingStatus> {
  const basename = normalizeBillingBasename(rawBasename);
  const monthKey = getCurrentMonthKey(nowMs);
  const chatKey = `chat:${basename}:${monthKey}`;
  const copilotKey = `copilot:${basename}:${monthKey}`;
  const dealDeskKey = `dealdesk:${basename}:${monthKey}`;
  const x402Key = `x402:${basename}:${monthKey}`;

  const creditsKey = `credits:${basename}`;
  const refStatsKey = `ref:stats:${basename}`;

  const [sub, chatUsed, copilotUsed, dealDeskLeads, x402Unlocks, rawCredits, rawRefStats] =
    await Promise.all([
      store.getSubscription(basename),
      store.getCounter(chatKey),
      store.getCounter(copilotKey),
      store.getCounter(dealDeskKey),
      store.getCounter(x402Key),
      store.getCounter(creditsKey),
      store.getJson<ReferralUsageStats>(refStatsKey),
    ]);

  const isPro = Boolean(sub && sub.expiresAt > nowMs);
  const plan: BillingTier = isPro ? "pro" : "free";
  const entitlements = getPlanEntitlements(plan);
  const chatRemaining = Math.max(0, entitlements.monthlyChatLimit - chatUsed);
  const bonusCredits = Math.max(0, rawCredits);

  return {
    basename,
    plan,
    isPro,
    monthKey,
    subscription: isPro ? sub : null,
    chatUsed,
    chatLimit: entitlements.monthlyChatLimit,
    chatRemaining,
    bonusCredits,
    totalRemainingMessages: chatRemaining + bonusCredits,
    referrals: {
      qualifiedCount: Number(rawRefStats?.qualifiedCount || 0),
      totalEarned: Number(rawRefStats?.totalEarned || 0),
      totalUsed: Number(rawRefStats?.totalUsed || 0),
    },
    copilotUsed,
    copilotLimit: entitlements.copilotLimit,
    copilotRemaining: Math.max(0, entitlements.copilotLimit - copilotUsed),
    insights: {
      dealDeskLeads,
      x402Unlocks,
    },
    entitlements,
    treasuryAddress: getBaseTreeTreasuryAddress(),
    usdcAddress: PRO_BASE_USDC_ADDRESS,
    chainId: PRO_BASE_CHAIN_ID,
  };
}

export async function checkAndConsumeChatQuota(
  rawBasename: string,
  store: BillingStore = getDefaultBillingStore(),
  nowMs: number = Date.now()
): Promise<{ allowed: boolean; usedBonusCredit?: boolean; status: BasenameBillingStatus }> {
  const status = await getBasenameBillingStatus(rawBasename, store, nowMs);
  const chatKey = `chat:${status.basename}:${status.monthKey}`;

  // Atomic increment then check; roll back if monthly limit already reached
  const nextUsed = await store.incrementCounter(chatKey);
  if (nextUsed <= status.chatLimit) {
    const chatRemaining = Math.max(0, status.chatLimit - nextUsed);
    return {
      allowed: true,
      usedBonusCredit: false,
      status: {
        ...status,
        chatUsed: nextUsed,
        chatRemaining,
        totalRemainingMessages: chatRemaining + status.bonusCredits,
      },
    };
  }

  await store.incrementCounterBy(chatKey, -1);

  // Fall back to rollover referral bonus credits when monthly allowance is exhausted
  const creditsKey = `credits:${status.basename}`;
  const nextCredits = await store.incrementCounterBy(creditsKey, -1, true);
  if (nextCredits >= 0) {
    const prevStats = (await store.getJson<ReferralUsageStats>(
      `ref:stats:${status.basename}`
    )) || { qualifiedCount: 0, totalEarned: 0, totalUsed: 0 };
    const nextStats: ReferralUsageStats = {
      qualifiedCount: Number(prevStats.qualifiedCount || 0),
      totalEarned: Number(prevStats.totalEarned || 0),
      totalUsed: Number(prevStats.totalUsed || 0) + 1,
    };
    await store.setJson(`ref:stats:${status.basename}`, nextStats).catch(() => {});

    return {
      allowed: true,
      usedBonusCredit: true,
      status: {
        ...status,
        chatUsed: status.chatLimit,
        chatRemaining: 0,
        bonusCredits: nextCredits,
        totalRemainingMessages: nextCredits,
        referrals: nextStats,
      },
    };
  }

  await store.incrementCounterBy(creditsKey, 1, true);
  return {
    allowed: false,
    usedBonusCredit: false,
    status: {
      ...status,
      chatUsed: status.chatLimit,
      chatRemaining: 0,
      bonusCredits: 0,
      totalRemainingMessages: 0,
    },
  };
}

export async function checkAndConsumeCopilotQuota(
  rawBasename: string,
  store: BillingStore = getDefaultBillingStore(),
  nowMs: number = Date.now()
): Promise<{ allowed: boolean; status: BasenameBillingStatus }> {
  const status = await getBasenameBillingStatus(rawBasename, store, nowMs);
  const copilotKey = `copilot:${status.basename}:${status.monthKey}`;
  const nextUsed = await store.incrementCounter(copilotKey);
  if (nextUsed > status.copilotLimit) {
    await store.incrementCounterBy(copilotKey, -1);
    return {
      allowed: false,
      status: {
        ...status,
        copilotUsed: status.copilotLimit,
        copilotRemaining: 0,
      },
    };
  }
  return {
    allowed: true,
    status: {
      ...status,
      copilotUsed: nextUsed,
      copilotRemaining: Math.max(0, status.copilotLimit - nextUsed),
    },
  };
}

export async function recordBasenameInsightEvent(
  rawBasename: string,
  kind: "deal_desk_lead" | "x402_unlock",
  store: BillingStore = getDefaultBillingStore(),
  nowMs: number = Date.now()
): Promise<number> {
  const basename = normalizeBillingBasename(rawBasename);
  if (!basename) return 0;
  const monthKey = getCurrentMonthKey(nowMs);
  const prefix = kind === "deal_desk_lead" ? "dealdesk" : "x402";
  return store.incrementCounter(`${prefix}:${basename}:${monthKey}`);
}

export type ActivateProResult =
  | {
      ok: true;
      status: BasenameBillingStatus;
      subscription: ProSubscriptionRecord;
    }
  | {
      ok: false;
      code:
        | "INVALID_PARAMS"
        | "REPLAYED_TX"
        | "VERIFICATION_FAILED";
      error: string;
    };

/**
 * Activates or extends BaseTree Pro for a Basename ONLY after fail-closed
 * Base Mainnet USDC Transfer log verification to the BaseTree treasury.
 */
export async function activateProSubscription(
  params: {
    basename: string;
    plan: BillingPlanCycle;
    txHash: string;
  },
  deps?: {
    store?: BillingStore;
    treasuryAddress?: Address;
    getReceipt?: (txHash: Hex) => Promise<TransactionReceiptLike | null>;
    nowMs?: number;
  }
): Promise<ActivateProResult> {
  const basename = normalizeBillingBasename(params.basename);
  if (!basename) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Valid Basename is required.",
    };
  }

  const planOption = PRO_PLAN_OPTIONS[params.plan];
  if (!planOption) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: 'Plan must be "monthly" or "annual".',
    };
  }

  const store = deps?.store ?? getDefaultBillingStore();
  const nowMs = deps?.nowMs ?? Date.now();
  const treasury = deps?.treasuryAddress ?? getBaseTreeTreasuryAddress();

  const txHashClean = String(params.txHash || "").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHashClean)) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      error: "Valid 32-byte Base transaction hash is required.",
    };
  }

  if (await store.isTxConsumed(txHashClean)) {
    return {
      ok: false,
      code: "REPLAYED_TX",
      error:
        "This Base USDC transaction has already been redeemed for a subscription.",
    };
  }

  // Use a fresh per-call replay guard here since durable replay protection is handled by `store.isTxConsumed`
  const verification = await verifyBaseUsdcPaymentReceipt(
    {
      txHash: txHashClean,
      expectedRecipient: treasury,
      minAmountUsdc: planOption.priceUsdc,
    },
    {
      getReceipt: deps?.getReceipt,
      replayGuard: new X402ReplayGuard(),
    }
  );

  if (!verification.ok) {
    return {
      ok: false,
      code: "VERIFICATION_FAILED",
      error: verification.error,
    };
  }

  const existing = await store.getSubscription(basename);
  const baseStart =
    existing && existing.expiresAt > nowMs ? existing.expiresAt : nowMs;
  const expiresAt = baseStart + planOption.durationMs;

  const subscription: ProSubscriptionRecord = {
    basename,
    tier: "pro",
    cycle: planOption.cycle,
    activatedAt: nowMs,
    expiresAt,
    txHash: verification.txHash,
    payer: verification.payer,
    amountUsdc: verification.amountUsdc,
  };

  await store.markTxConsumed(verification.txHash, {
    basename,
    cycle: planOption.cycle,
    activatedAt: nowMs,
  });
  await store.setSubscription(basename, subscription);

  const status = await getBasenameBillingStatus(basename, store, nowMs);
  return { ok: true, status, subscription };
}
