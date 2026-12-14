import test from "node:test";
import assert from "node:assert/strict";
import { verifyMessage } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { studioAuthMessage, studioRequestDigest, verifyStudioProof, STUDIO_AUTH_MAX_AGE_MS } from "../auth.ts";
import type { StudioAuthDeps, StudioProof } from "../auth.ts";
// Public deterministic TEST KEY. Never used with a real wallet or chain write.
const account = privateKeyToAccount(`0x${"1".repeat(64)}`);
const now = Date.now();
const name = "owner.base.eth";
const payload = { name, draftProfile: { title: "Draft" }, messages: [{ role: "user", content: "Help" }] };
const digest = studioRequestDigest(payload);
async function makeProof(): Promise<StudioProof> {
  const unsigned = { address: account.address, timestamp: now, nonce: crypto.randomUUID() };
  return { ...unsigned, signature: await account.signMessage({ message: studioAuthMessage(name, unsigned, digest) }) };
}
function dependencies(): StudioAuthDeps {
  const used = new Set<string>();
  return {
    now,
    verifySignature: (address, message, signature) => verifyMessage({ address: address as `0x${string}`, message, signature: signature as `0x${string}` }),
    canManage: async () => true,
    consumeNonce: async key => { if (used.has(key)) return false; used.add(key); return true; },
  };
}

test("signed draft proof binds content/name/chain and rejects replay before any quota work", async () => {
  const proof = await makeProof();
  const deps = dependencies();
  assert.equal((await verifyStudioProof(name, proof, digest, deps)).ok, true);
  assert.equal((await verifyStudioProof(name, proof, digest, deps)).ok, false);
  assert.equal((await verifyStudioProof("another.base.eth", proof, digest, dependencies())).ok, false);
  assert.equal((await verifyStudioProof(name, proof, studioRequestDigest({ ...payload, draftProfile: { title: "Tampered" } }), dependencies())).ok, false);
  assert.match(studioAuthMessage(name, proof, digest), /Chain: 8453/);
});

test("missing, malformed, future and expired authorization fails closed", async () => {
  const proof = await makeProof();
  for (const invalid of [undefined, {}, { ...proof, address: "not-a-wallet" }, { ...proof, nonce: "bad" }, { ...proof, signature: "invalid" }, { ...proof, timestamp: now - STUDIO_AUTH_MAX_AGE_MS - 1 }, { ...proof, timestamp: now + 60_000 }]) {
    assert.equal((await verifyStudioProof(name, invalid, digest, dependencies())).ok, false);
  }
});

test("ownership is checked on each request and a transferred name cannot reuse a signature", async () => {
  const proof = await makeProof();
  let consumed = false;
  const deps = dependencies();
  deps.canManage = async () => false;
  deps.consumeNonce = async () => { consumed = true; return true; };
  assert.equal((await verifyStudioProof(name, proof, digest, deps)).ok, false);
  assert.equal(consumed, false);
});

test("smart-wallet verification is delegated to the Base client, failures do not consume a nonce", async () => {
  const proof = { ...(await makeProof()), address: "0x0000000000000000000000000000000000000001" };
  let calls = 0;
  const deps = dependencies();
  deps.verifySignature = async (address, message) => { calls++; assert.equal(address, proof.address); assert.match(message, /owner.base.eth/); return true; };
  assert.equal((await verifyStudioProof(name, proof, digest, deps)).ok, true);
  assert.equal(calls, 1);
  deps.verifySignature = async () => false;
  deps.consumeNonce = async () => { throw new Error("must not be reached"); };
  assert.equal((await verifyStudioProof(name, proof, digest, deps)).ok, false);
});

test("replay-store outages fail closed instead of silently falling back", async () => {
  const proof = await makeProof();
  const deps = dependencies();
  deps.consumeNonce = async () => { throw new Error("Unavailable"); };
  await assert.rejects(() => verifyStudioProof(name, proof, digest, deps), /Unavailable/);
});

test("proofs are bound to their purpose and private test context", async () => {
  const proof = await makeProof();
  assert.equal((await verifyStudioProof(name, proof, digest, dependencies(), "upload")).ok, false);
  assert.notEqual(studioRequestDigest({ ...payload, context: { mode: "test" } }), digest);
});
