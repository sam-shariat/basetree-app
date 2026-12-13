import test from "node:test";
import assert from "node:assert/strict";
import { consumeStudioNonce } from "../nonceStore.ts";

async function isolated(run: () => Promise<void>) {
  const keys = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "NODE_ENV"];
  const previous = keys.map(key => process.env[key]);
  const originalFetch = globalThis.fetch;
  for (const key of keys) delete process.env[key];
  try { await run(); }
  finally {
    keys.forEach((key, index) => { if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index]; });
    globalThis.fetch = originalFetch;
  }
}

test("development nonces allow only one concurrent use; production requires shared storage", async () => isolated(async () => {
  Object.assign(process.env, { NODE_ENV: "development" });
  const key = crypto.randomUUID();
  assert.deepEqual(await Promise.all([consumeStudioNonce(key, 60), consumeStudioNonce(key, 60)]), [true, false]);
  Object.assign(process.env, { NODE_ENV: "production" });
  await assert.rejects(() => consumeStudioNonce(crypto.randomUUID(), 60), /requires Redis/);
}));

test("Redis replay protection uses atomic NX/EX and fails closed on upstream errors", async () => isolated(async () => {
  Object.assign(process.env, { NODE_ENV: "production" });
  process.env.UPSTASH_REDIS_REST_URL = "https://kv.example.com";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const used = new Set<string>();
  globalThis.fetch = async (_, init) => {
    const args = JSON.parse(String(init?.body));
    assert.deepEqual(args.slice(2), ["1", "NX", "EX", 360]);
    assert.equal(args[0], "SET");
    const result = used.has(args[1]) ? null : "OK";
    used.add(args[1]);
    return new Response(JSON.stringify({ result }));
  };
  assert.deepEqual(await Promise.all([consumeStudioNonce("same", 360), consumeStudioNonce("same", 360)]), [true, false]);
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "internal provider detail" }));
  await assert.rejects(() => consumeStudioNonce("other", 360), /unavailable/);
  globalThis.fetch = async () => new Response("Bad", { status: 503 });
  await assert.rejects(() => consumeStudioNonce("other", 360), /unavailable/);
}));
