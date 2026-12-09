/**
 * Multi-key Gemini API pool ported from Setova's reliability layer.
 *
 * Supports comma-separated Google AI Studio keys in `GEMINI_API_KEY`:
 *   GEMINI_API_KEY=AIzaSyKey1,AIzaSyKey2,AIzaSyKey3
 *
 * When a key hits a rate/quota limit (429 / RESOURCE_EXHAUSTED / quota) or
 * credential/billing block (401 / 403), it enters a cooldown window and the
 * call immediately fails over to the next healthy key in declaration order.
 */

const DEFAULT_RPM_COOLDOWN_MS = 60_000;
const DAILY_QUOTA_COOLDOWN_MS = 15 * 60_000;
const MAX_KEY_COOLDOWN_MS = 30 * 60_000;

export interface GeminiKeyPoolSnapshot {
  size: number;
  activeIndex: number;
  healthyCount: number;
  coolingMs: number[];
  limitedCount: number[];
}

export interface ApiHttpError extends Error {
  status?: number;
  retryAfterHeader?: string | null;
}

export function createApiHttpError(
  message: string,
  status?: number,
  retryAfterHeader?: string | null
): ApiHttpError {
  const err = new Error(message) as ApiHttpError;
  err.status = status;
  err.retryAfterHeader = retryAfterHeader ?? null;
  return err;
}

/**
 * Parse a comma-separated `GEMINI_API_KEY` env value into distinct, trimmed keys.
 * Preserves declaration order so key 0 is always the primary until rate-limited.
 */
export function parseGeminiApiKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Extract retry delay (ms) from Retry-After header or error text if present.
 */
function parseRetryAfterMs(err: unknown): number | null {
  const header = (err as ApiHttpError | undefined)?.retryAfterHeader;
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return seconds * 1000;
    }
    const dateMs = Date.parse(header);
    if (Number.isFinite(dateMs) && dateMs > Date.now()) {
      return dateMs - Date.now();
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const match = msg.match(/retry(?:\s+in|\s+after)?\s+(\d+(?:\.\d+)?)\s*s/i);
  if (match) {
    const secs = Number(match[1]);
    if (Number.isFinite(secs) && secs > 0) return Math.ceil(secs * 1000);
  }
  return null;
}

/**
 * True when a Gemini error indicates the current API key hit a usage/rate/quota
 * limit or key-level auth/billing block and another key in the pool should take over.
 */
export function isGeminiKeyLimitError(err: unknown): boolean {
  if (!err) return false;
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 429 || status === 401 || status === 403) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|quota|rate[_ -]?limit|too many requests|RequestsPerMinute|RequestsPerDay|credit balance|billing|api[_ -]?key|permission[_ -]?denied|unauthenticated/i.test(
    msg
  );
}

function isGlobalLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  return (
    status === 401 ||
    status === 403 ||
    /RequestsPerDay|PerDay|\blimit:\s*0\b|daily|billing|credit balance|api[_ -]?key|permission[_ -]?denied|unauthenticated/i.test(
      msg
    )
  );
}

function cooldownDurationMs(err: unknown): number {
  if (isGlobalLimitError(err)) {
    return DAILY_QUOTA_COOLDOWN_MS;
  }
  const retryMs = parseRetryAfterMs(err);
  if (retryMs !== null && retryMs > 0) {
    return Math.min(MAX_KEY_COOLDOWN_MS, Math.max(retryMs, 15_000));
  }
  return DEFAULT_RPM_COOLDOWN_MS;
}

// Module-scoped key pool state (persists across warm serverless / Node requests)
let _rawKeyEnv: string | undefined;
let _keys: string[] = [];
let _coolingUntil = new Map<number, number>();
let _globalCoolingUntil = new Map<number, number>();
let _modelCoolingUntil = new Map<string, number>();
let _limitedCount: number[] = [];

export function getGeminiApiKeys(): string[] {
  const current = process.env.GEMINI_API_KEY;
  if (current !== _rawKeyEnv) {
    _rawKeyEnv = current;
    _keys = parseGeminiApiKeys(current);
    _coolingUntil = new Map<number, number>();
    _globalCoolingUntil = new Map<number, number>();
    _modelCoolingUntil = new Map<string, number>();
    _limitedCount = new Array<number>(_keys.length).fill(0);
  }
  return _keys;
}

export function geminiAvailable(): boolean {
  return getGeminiApiKeys().length > 0;
}

function isKeyHealthy(
  index: number,
  now = Date.now(),
  model?: string
): boolean {
  if ((_globalCoolingUntil.get(index) ?? 0) > now) return false;
  if (model) {
    return (_modelCoolingUntil.get(`${index}:${model}`) ?? 0) <= now;
  }
  return (_coolingUntil.get(index) ?? 0) <= now;
}

/**
 * Ordered key indices to try for a single request: healthy keys first (lowest
 * index first so key 0 stays primary when healthy), followed by soonest-expiring
 * cooling key as a last resort if every key is cooling.
 */
export function orderedGeminiKeyIndices(
  now = Date.now(),
  model?: string
): number[] {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) return [];

  const healthy: number[] = [];
  const cooling: Array<{ index: number; until: number }> = [];

  for (let i = 0; i < keys.length; i += 1) {
    if (isKeyHealthy(i, now, model)) {
      healthy.push(i);
    } else {
      const until = Math.max(
        _globalCoolingUntil.get(i) ?? 0,
        model
          ? _modelCoolingUntil.get(`${i}:${model}`) ?? 0
          : _coolingUntil.get(i) ?? 0
      );
      cooling.push({ index: i, until });
    }
  }

  cooling.sort((a, b) => a.until - b.until);
  return [...healthy, ...cooling.map((c) => c.index)];
}

export function markGeminiKeyRateLimited(
  index: number,
  err?: unknown,
  now = Date.now(),
  model?: string
): void {
  const keys = getGeminiApiKeys();
  if (index < 0 || index >= keys.length) return;
  const until = now + cooldownDurationMs(err);
  _coolingUntil.set(index, Math.max(_coolingUntil.get(index) ?? 0, until));
  if (isGlobalLimitError(err) || !model) {
    _globalCoolingUntil.set(
      index,
      Math.max(_globalCoolingUntil.get(index) ?? 0, until)
    );
  } else {
    const modelKey = `${index}:${model}`;
    _modelCoolingUntil.set(
      modelKey,
      Math.max(_modelCoolingUntil.get(modelKey) ?? 0, until)
    );
  }
  _limitedCount[index] = (_limitedCount[index] ?? 0) + 1;
}

export function geminiKeyPoolSnapshot(
  now = Date.now()
): GeminiKeyPoolSnapshot {
  const keys = getGeminiApiKeys();
  const order = orderedGeminiKeyIndices(now);
  return {
    size: keys.length,
    activeIndex: order[0] ?? 0,
    healthyCount: keys.reduce(
      (acc, _k, i) => (isKeyHealthy(i, now) ? acc + 1 : acc),
      0
    ),
    coolingMs: keys.map((_k, i) =>
      Math.max(0, (_coolingUntil.get(i) ?? 0) - now)
    ),
    limitedCount: keys.map((_k, i) => _limitedCount[i] ?? 0),
  };
}

/**
 * Execute an async operation against the Gemini key pool with automatic failover
 * across comma-separated keys whenever a key hits 429 / quota / auth errors.
 */
export async function withGeminiKeyFailover<T>(
  model: string,
  invoke: (apiKey: string, keyIndex: number) => Promise<T>
): Promise<T> {
  const keys = getGeminiApiKeys();
  const order = orderedGeminiKeyIndices(Date.now(), model);
  if (order.length === 0) {
    throw createApiHttpError("GEMINI_API_KEY is not configured", 401);
  }

  let lastErr: unknown;
  for (let pos = 0; pos < order.length; pos += 1) {
    const keyIndex = order[pos];
    const apiKey = keys[keyIndex];
    try {
      return await invoke(apiKey, keyIndex);
    } catch (err) {
      lastErr = err;
      if (isGeminiKeyLimitError(err)) {
        markGeminiKeyRateLimited(keyIndex, err, Date.now(), model);
        const nextIndex = order[pos + 1];
        if (nextIndex !== undefined) {
          console.warn(
            `[basetree:gemini-pool] key #${keyIndex} hit limit on ${model}; switching to key #${nextIndex}`
          );
          continue;
        }
      }
      throw err;
    }
  }

  throw lastErr;
}
