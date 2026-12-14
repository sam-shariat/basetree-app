/**
 * Lightweight Upstash Redis REST client with a bounded in-memory fallback.
 * Reads server-only KV_REST_API_* or UPSTASH_REDIS_REST_* credentials.
 * Cache errors never break live reads — callers handle null gracefully.
 */

export interface CacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  incr(key: string, ttlSeconds?: number): Promise<number>;
}

const MAX_MEMORY_ENTRIES = 500;
const memoryCache = new Map<string, { value: string; expiresAt: number | null }>();
const memoryCounters = new Map<string, { count: number; expiresAt: number | null }>();

function pruneMemoryCache() {
  const now = Date.now();
  for (const [k, entry] of memoryCache.entries()) {
    if (entry.expiresAt !== null && entry.expiresAt <= now) {
      memoryCache.delete(k);
    }
  }
  while (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (!oldest) break;
    memoryCache.delete(oldest);
  }
}

export function createMemoryCacheStore(): CacheStore {
  const localCache = new Map<string, { value: string; expiresAt: number | null }>();
  const localCounters = new Map<string, { count: number; expiresAt: number | null }>();
  return {
    async get(key) {
      const entry = localCache.get(key);
      if (!entry) return null;
      if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
        localCache.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, ttlSeconds) {
      while (localCache.size >= MAX_MEMORY_ENTRIES) {
        const oldest = localCache.keys().next().value;
        if (!oldest) break;
        localCache.delete(oldest);
      }
      localCache.set(key, {
        value,
        expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
      });
    },
    async incr(key, ttlSeconds) {
      const existing = localCounters.get(key);
      const valid = existing && (existing.expiresAt === null || existing.expiresAt > Date.now());
      const next = (valid ? existing.count : 0) + 1;
      localCounters.set(key, {
        count: next,
        expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
      });
      return next;
    },
  };
}

function getUpstashCredentials(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ""
  ).trim();
  if (!url || !token) return null;
  return { url, token };
}

async function runUpstashCommand<T = unknown>(
  creds: { url: string; token: string },
  args: Array<string | number>
): Promise<T> {
  const res = await fetch(creds.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const data = await res.json();
  return data?.result as T;
}

export function getDefaultCacheStore(): CacheStore {
  const creds = getUpstashCredentials();
  if (!creds) {
    return {
      async get(key) {
        const entry = memoryCache.get(key);
        if (!entry) return null;
        if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
          memoryCache.delete(key);
          return null;
        }
        return entry.value;
      },
      async set(key, value, ttlSeconds) {
        pruneMemoryCache();
        memoryCache.set(key, {
          value,
          expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
        });
      },
      async incr(key, ttlSeconds) {
        const existing = memoryCounters.get(key);
        const valid = existing && (existing.expiresAt === null || existing.expiresAt > Date.now());
        const next = (valid ? existing.count : 0) + 1;
        memoryCounters.set(key, {
          count: next,
          expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
        });
        return next;
      },
    };
  }

  return {
    async get(key) {
      try {
        const val = await runUpstashCommand<string | null>(creds, ["GET", key]);
        return typeof val === "string" ? val : null;
      } catch {
        const entry = memoryCache.get(key);
        if (!entry) return null;
        if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
          memoryCache.delete(key);
          return null;
        }
        return entry.value;
      }
    },
    async set(key, value, ttlSeconds) {
      pruneMemoryCache();
      memoryCache.set(key, {
        value,
        expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
      });
      try {
        if (ttlSeconds && ttlSeconds > 0) {
          await runUpstashCommand(creds, ["SET", key, value, "EX", Math.ceil(ttlSeconds)]);
        } else {
          await runUpstashCommand(creds, ["SET", key, value]);
        }
      } catch {
        // Non-fatal: in-memory cache still holds value
      }
    },
    async incr(key, ttlSeconds) {
      try {
        const val = await runUpstashCommand<number>(creds, ["INCR", key]);
        if (ttlSeconds && ttlSeconds > 0) {
          await runUpstashCommand(creds, ["EXPIRE", key, Math.ceil(ttlSeconds)]).catch(() => {});
        }
        return Number(val) || 1;
      } catch {
        const existing = memoryCounters.get(key);
        const valid = existing && (existing.expiresAt === null || existing.expiresAt > Date.now());
        const next = (valid ? existing.count : 0) + 1;
        memoryCounters.set(key, {
          count: next,
          expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
        });
        return next;
      }
    },
  };
}

export async function kvGetJson<T>(
  key: string,
  store: CacheStore = getDefaultCacheStore()
): Promise<T | null> {
  const raw = await store.get(key).catch(() => null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function kvSetJson(
  key: string,
  value: unknown,
  ttlSeconds?: number,
  store: CacheStore = getDefaultCacheStore()
): Promise<void> {
  await store.set(key, JSON.stringify(value), ttlSeconds).catch(() => {});
}
