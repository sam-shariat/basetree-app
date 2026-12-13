const nonces = new Map<string, number>();
/** Atomic shared replay protection in production. Never silently downgrade when KV fails. */
export async function consumeStudioNonce(key: string, ttlSeconds: number): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    const response = await fetch(url.replace(/\/+$/, ""), {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["SET", `bt:studio:nonce:${key}`, "1", "NX", "EX", ttlSeconds]),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Studio replay protection unavailable.");
    const result = await response.json();
    if (result.error) throw new Error("Studio replay protection unavailable.");
    return result.result === "OK";
  }
  if (process.env.NODE_ENV === "production") throw new Error("Studio replay protection requires Redis in production.");
  const now = Date.now();
  for (const [nonce, expiry] of nonces) if (expiry <= now) nonces.delete(nonce);
  if (nonces.has(key)) return false;
  if (nonces.size >= 5000) throw new Error("Studio request limit reached.");
  nonces.set(key, now + ttlSeconds * 1000);
  return true;
}
