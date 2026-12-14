import { createHash } from "node:crypto";
import { getDefaultCacheStore, type CacheStore } from "../cache/upstash.ts";
import { validateSafePublicUrl } from "./tools/untrusted.ts";
import { currentAgentSignal } from "./runtime.ts";
import { firecrawlScrapeMarkdown } from "./firecrawl.ts";

const MAX_PDF_EXCERPT_CHARS = 8000;
const PDF_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days (CIDs are immutable)

export interface PdfExtractionResult {
  text: string;
  status: "ready" | "pdf_scanned_or_unreadable";
}

export interface PdfKnowledgeDeps {
  apiKey?: string;
  cache?: CacheStore;
  fetcher?: typeof fetch;
}

export function normalizePdfSourceUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("ipfs://")) {
    const cidPath = trimmed.slice(7);
    if (!/^[a-zA-Z0-9]+(?:\/[a-zA-Z0-9._-]+)*$/.test(cidPath) || cidPath.includes("..")) {
      return null;
    }
    return `https://gateway.pinata.cloud/ipfs/${cidPath}`;
  }

  if (trimmed.startsWith("/api/ipfs/")) {
    const cidPath = trimmed.slice("/api/ipfs/".length);
    if (!/^[a-zA-Z0-9]+(?:\/[a-zA-Z0-9._-]+)*$/.test(cidPath) || cidPath.includes("..")) {
      return null;
    }
    return `https://gateway.pinata.cloud/ipfs/${cidPath}`;
  }

  const check = validateSafePublicUrl(trimmed);
  return check.ok && check.url ? check.url.toString() : null;
}

/**
 * Extracts printable text tokens from uncompressed PDF content streams as a
 * zero-dependency local fallback when Firecrawl is unconfigured.
 */
export function extractLiteralPdfText(bytes: Uint8Array): string {
  const raw = new TextDecoder("latin1").decode(bytes);
  if (!raw.startsWith("%PDF-")) return "";

  const fragments: string[] = [];
  const textOpRe = /\(([^()\\]{2,300}|(?:\\.|[^()\\]){2,300})\)\s*(?:Tj|')/g;
  let match: RegExpExecArray | null;
  while ((match = textOpRe.exec(raw)) !== null) {
    const cleaned = match[1]
      .replace(/\\([()\\])/g, "$1")
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, " ")
      .replace(/[^\x20-\x7E\n]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 2) {
      fragments.push(cleaned);
    }
    if (fragments.join(" ").length >= MAX_PDF_EXCERPT_CHARS) break;
  }

  return fragments.join(" ").trim().slice(0, MAX_PDF_EXCERPT_CHARS);
}

/**
 * Extracts opt-in text from a published PDF block (IPFS CID or safe HTTPS URL).
 * Caches by normalized source hash so each published CID is parsed at most once.
 */
export async function extractOptInPdfKnowledge(
  rawUrl: string,
  deps: PdfKnowledgeDeps = {}
): Promise<PdfExtractionResult> {
  const normalizedUrl = normalizePdfSourceUrl(rawUrl);
  if (!normalizedUrl) {
    return { text: "", status: "pdf_scanned_or_unreadable" };
  }

  const cache = deps.cache ?? getDefaultCacheStore();
  const cacheKey = `bt:pdf:text:v1:${createHash("sha256")
    .update(normalizedUrl)
    .digest("hex")
    .slice(0, 32)}`;

  const cachedRaw = await cache.get(cacheKey).catch(() => null);
  if (cachedRaw) {
    try {
      const parsed = JSON.parse(cachedRaw) as PdfExtractionResult;
      if (parsed && typeof parsed.text === "string") return parsed;
    } catch {
      // ignore corrupted cache
    }
  }

  const apiKey = (deps.apiKey ?? process.env.FIRECRAWL_API_KEY ?? "").trim();
  const fetcher = deps.fetcher ?? fetch;

  if (apiKey) {
    try {
      const scraped = await firecrawlScrapeMarkdown(normalizedUrl, {
        apiKey,
        cache,
        fetcher,
      });
      if (scraped && scraped.markdown.trim().length >= 30) {
        const result: PdfExtractionResult = {
          text: scraped.markdown.trim().slice(0, MAX_PDF_EXCERPT_CHARS),
          status: "ready",
        };
        await cache
          .set(cacheKey, JSON.stringify(result), PDF_CACHE_TTL_SECONDS)
          .catch(() => {});
        return result;
      }
    } catch {
      // Fall through to lightweight literal extractor
    }
  }

  try {
    const res = await fetcher(normalizedUrl, {
      redirect: "error",
      signal: currentAgentSignal() || AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength <= 3 * 1024 * 1024) {
        const text = extractLiteralPdfText(buf);
        if (text.length >= 30) {
          const result: PdfExtractionResult = { text, status: "ready" };
          await cache
            .set(cacheKey, JSON.stringify(result), PDF_CACHE_TTL_SECONDS)
            .catch(() => {});
          return result;
        }
      }
    }
  } catch {
    // scanned / unavailable
  }

  return { text: "", status: "pdf_scanned_or_unreadable" };
}
