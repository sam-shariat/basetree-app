import { agentFetch as fetch } from "./runtime.ts";
import type { ResolvedProfileSnapshot, ToolExecutionResult } from "./tools/types.ts";
import { listPublishedBlocks, readPublishedBlock } from "../blocks/knowledge.ts";
import { extractOptInPdfKnowledge } from "./pdfKnowledge.ts";
import { wrapUntrustedData } from "./tools/untrusted.ts";

const cache = new Map<string, { value: unknown; bytes: number }>();
let cacheBytes = 0;
export async function readPublicIpfs(uri: string, maxBytes = 128 * 1024): Promise<unknown> {
  const cidPath = uri.slice(7);
  if (!/^[a-zA-Z0-9]+(?:\/[a-zA-Z0-9._-]+)*$/.test(cidPath) || cidPath.includes("..")) throw new Error("Invalid public content reference.");
  const cached = cache.get(cidPath);
  if (cached) {
    if (cached.bytes > maxBytes) throw new Error("This document is too large for assistant retrieval.");
    return structuredClone(cached.value);
  }
  const response = await fetch(`https://gateway.pinata.cloud/ipfs/${cidPath}`, { signal: AbortSignal.timeout(5000), redirect: "error" });
  if (!response.ok || !response.body) throw new Error("Published document is temporarily unavailable.");
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error("This document is too large for assistant retrieval.");
      parts.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  while (cache.size && (cache.size >= 100 || cacheBytes + size > 8 * 1024 * 1024)) {
    const oldest = cache.keys().next().value!;
    cacheBytes -= cache.get(oldest)!.bytes; cache.delete(oldest);
  }
  cache.set(cidPath, { value: parsed, bytes: size }); cacheBytes += size;
  return structuredClone(parsed);
}
export async function runBlockKnowledge(name: string, args: Record<string, any>, profile: ResolvedProfileSnapshot): Promise<ToolExecutionResult> {
  try {
    const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://basetree.app";
    const rawResult = name === "list_profile_blocks"
      ? listPublishedBlocks(profile.links, profile.domainName, origin)
      : await readPublishedBlock(profile.links, String(args.blockId || ""), profile.domainName, origin, readPublicIpfs, (url) => extractOptInPdfKnowledge(url));
    const privateSource = (block: any) => ({ ...block, source: "private_draft_preview", citation: null });
    const result = profile.isDraftPreview ? Array.isArray(rawResult) ? rawResult.map(privateSource) : privateSource(rawResult) : rawResult;
    return { ok: true, traceSummary: name === "list_profile_blocks" ? "Listed published page content" : "Read published page content", llmOutput: wrapUntrustedData("published-profile-block", JSON.stringify(result)), ...(name === "read_profile_block" && !profile.isDraftPreview ? { citations: [{ title: (result as any).title || "Published page content", url: (result as any).citation }] } : {}) };
  } catch (error) {
    return { ok: false, traceSummary: "Page content could not be read", llmOutput: JSON.stringify({ error: error instanceof Error ? error.message : "Content unavailable" }) };
  }
}
