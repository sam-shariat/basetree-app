export const REFERRER_REWARD_CREDITS = 50;
export const REFERRED_REWARD_CREDITS = 30;
export const FREE_MAX_BONUS_CREDITS = 1000;
export const TIER_3_REFERRAL_BONUS = 100;
export const TIER_5_REFERRAL_BONUS = 300;
export const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const STORAGE_KEY = "bt:ref";
const COOKIE_KEY = "bt_ref";

export function normalizeReferralBasename(raw?: unknown): string {
  const cleaned = String(raw || "").trim().toLowerCase();
  if (!cleaned || !/^[a-z0-9-]+(\.base\.eth|\.bst)?$/.test(cleaned)) {
    return "";
  }
  return cleaned.includes(".") ? cleaned : `${cleaned}.base.eth`;
}

export function buildReferralUrl(rawBasename: string): string {
  const basename = normalizeReferralBasename(rawBasename);
  const origin = (
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_SITE_URL) ||
    "https://basetree.app"
  ).replace(/\/+$/, "");
  return basename ? `${origin}/?ref=${encodeURIComponent(basename)}` : origin;
}

export function captureReferralFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const refParam = normalizeReferralBasename(params.get("ref"));
    if (!refParam) return getStoredReferrer();

    // First-touch attribution: keep existing unexpired referrer if already present
    const existing = getStoredReferrer();
    if (existing) return existing;

    const payload = JSON.stringify({
      referrer: refParam,
      capturedAt: Date.now(),
    });
    window.localStorage.setItem(STORAGE_KEY, payload);
    document.cookie = `${COOKIE_KEY}=${encodeURIComponent(
      refParam
    )}; Max-Age=${Math.floor(REFERRAL_TTL_MS / 1000)}; Path=/; SameSite=Lax`;
    return refParam;
  } catch {
    return null;
  }
}

export function getStoredReferrer(nowMs: number = Date.now()): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        referrer?: string;
        capturedAt?: number;
      };
      const referrer = normalizeReferralBasename(parsed?.referrer);
      const capturedAt = Number(parsed?.capturedAt || 0);
      if (referrer && capturedAt > 0 && nowMs - capturedAt <= REFERRAL_TTL_MS) {
        return referrer;
      }
      if (capturedAt > 0 && nowMs - capturedAt > REFERRAL_TTL_MS) {
        clearStoredReferrer();
      }
    }

    const match = document.cookie.match(/(?:^|;\s*)bt_ref=([^;]+)/);
    if (match) {
      return normalizeReferralBasename(decodeURIComponent(match[1])) || null;
    }
  } catch {
    return null;
  }
  return null;
}

export function clearStoredReferrer(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    document.cookie = `${COOKIE_KEY}=; Max-Age=0; Path=/; SameSite=Lax`;
  } catch {
    // ignore
  }
}
