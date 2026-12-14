import { isAddress, keccak256, toBytes } from "viem";

export const STUDIO_AUTH_MAX_AGE_MS = 5 * 60_000;
export interface StudioProof { address: string; timestamp: number; nonce: string; signature: string }
export function studioRequestDigest(payload: { name: string; draftProfile: unknown; messages: unknown; context?: unknown }): string {
  return keccak256(toBytes(JSON.stringify({ name: payload.name, draftProfile: payload.draftProfile, messages: payload.messages, ...(payload.context === undefined ? {} : { context: payload.context }) })));
}
export function studioAuthMessage(name: string, proof: Omit<StudioProof, "signature">, digest: string, purpose: "assistance" | "upload" = "assistance"): string {
  return ["BaseTree Studio authorization", `This signature authorizes one ${purpose === "upload" ? "public file upload" : "AI request"}. It does not publish or transfer funds.`, `Action: ${purpose}`, "Chain: 8453", `Basename: ${name}`, `Wallet: ${proof.address.toLowerCase()}`, `Request: ${digest}`, `Nonce: ${proof.nonce}`, `Timestamp: ${proof.timestamp}`].join("\n");
}
export interface StudioAuthDeps {
  verifySignature: (address: string, message: string, signature: string) => Promise<boolean>;
  canManage: (name: string, address: string) => Promise<boolean>;
  consumeNonce: (key: string, ttlSeconds: number) => Promise<boolean>;
  now?: number;
}
export async function verifyStudioProof(name: string, raw: unknown, digest: string, deps: StudioAuthDeps, purpose: "assistance" | "upload" = "assistance"): Promise<{ ok: true; address: string } | { ok: false; error: string }> {
  const proof = raw as StudioProof | undefined;
  const now = deps.now ?? Date.now();
  if (!proof || !isAddress(proof.address || "") || typeof proof.signature !== "string" || !/^0x[0-9a-f]+$/i.test(proof.signature) || !/^[a-f0-9-]{36}$/i.test(proof.nonce || "") || !Number.isSafeInteger(proof.timestamp) || proof.timestamp > now + 10_000 || now - proof.timestamp > STUDIO_AUTH_MAX_AGE_MS) {
    return { ok: false, error: "Sign a new Studio request with the wallet that manages this Basename." };
  }
  if (!await deps.verifySignature(proof.address, studioAuthMessage(name, proof, digest, purpose), proof.signature)) return { ok: false, error: "Studio wallet signature is invalid." };
  if (!await deps.canManage(name, proof.address)) return { ok: false, error: "This wallet cannot manage this Basename." };
  if (!await deps.consumeNonce(`${proof.address.toLowerCase()}:${proof.nonce}`, 360)) return { ok: false, error: "This Studio request was already used. Sign a new request." };
  return { ok: true, address: proof.address };
}
