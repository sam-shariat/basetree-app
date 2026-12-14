import { createHash } from "node:crypto";
import { getDefaultCacheStore, type CacheStore } from "../cache/upstash.ts";
import { validateSafePublicUrl } from "./tools/untrusted.ts";
import { currentAgentSignal } from "./runtime.ts";

const SEARCH_CACHE_TTL_SECONDS = 15 * 60; // 15 minutes
const SCRAPE_CACHE_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const MAX_SCRAPE_CHARS = 8000;

export interface FirecrawlSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface FirecrawlScrapeResult {
  url: string;
  title: string;
  description: string;
  markdown: string;
}

export interface FirecrawlDeps {
  apiKey?: string;
  cache?: CacheStore;
  fetcher?: typeof fetch;
}

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 32);
}

/**
 * Bounded Firecrawl v2 web search cached in Upstash Redis (15m TTL)
 * so repeated user queries avoid consuming credits.
 */
export async function firecrawlSearch(
  rawQuery: string,
  limit = 5,
  deps: FirecrawlDeps = {}
): Promise<FirecrawlSearchResult[] | null> {
  const apiKey = (deps.apiKey ?? process.env.FIRECRAWL_API_KEY ?? "").trim();
  if (!apiKey) return null;

  const query = rawQuery.trim();
  if (!query) return [];
  const boundedLimit = Math.min(Math.max(1, limit), 8);

  const cache = deps.cache ?? getDefaultCacheStore();
  const cacheKey = `bt:fc:search:v1:${sha256(`${boundedLimit}|${query.toLowerCase()}`)}`;
  const cachedRaw = await cache.get(cacheKey).catch(() => null);
  if (cachedRaw) {
    try {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed)) return parsed as FirecrawlSearchResult[];
    } catch {
      // ignore corrupted cache
    }
  }

  const fetcher = deps.fetcher ?? fetch;
  const response = await fetcher("https://api.firecrawl.dev/v2/search", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      limit: boundedLimit,
      sources: ["web"],
    }),
    signal: currentAgentSignal() || AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Firecrawl search HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data?.success === false || !Array.isArray(data?.data?.web)) {
    throw new Error("Unexpected Firecrawl search response.");
  }

  const seen = new Set<string>();
  const results: FirecrawlSearchResult[] = [];
  for (const item of data.data.web) {
    const rawUrl = String(item?.url || "").trim();
    const check = validateSafePublicUrl(rawUrl);
    if (!check.ok || !check.url) continue;
    const normalizedUrl = check.url.toString();
    if (seen.has(normalizedUrl)) continue;
    seen.add(normalizedUrl);

    const title = String(item?.title || check.url.hostname).trim().slice(0, 120);
    const snippet = String(item?.description || item?.markdown || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 320);

    results.push({ title, url: normalizedUrl, snippet });
    if (results.length >= boundedLimit) break;
  }

  await cache
    .set(cacheKey, JSON.stringify(results), SEARCH_CACHE_TTL_SECONDS)
    .catch(() => {});

  return results;
}

/**
 * Bounded Firecrawl v2 Markdown page reader cached in Upstash Redis (24h TTL).
 * Enforces `validateSafePublicUrl` before contacting Firecrawl.
 */
export async function firecrawlScrapeMarkdown(
  rawUrl: string,
  deps: FirecrawlDeps = {}
): Promise<FirecrawlScrapeResult | null> {
  const apiKey = (deps.apiKey ?? process.env.FIRECRAWL_API_KEY ?? "").trim();
  if (!apiKey) return null;

  const check = validateSafePublicUrl(rawUrl);
  if (!check.ok || !check.url) {
    throw new Error(check.error || "Only public HTTPS URLs can be read.");
  }

  const normalizedUrl = check.url.toString();
  const cache = deps.cache ?? getDefaultCacheStore();
  const cacheKey = `bt:fc:scrape:v1:${sha256(normalizedUrl)}`;
  const cachedRaw = await cache.get(cacheKey).catch(() => null);
  if (cachedRaw) {
    try {
      const parsed = JSON.parse(cachedRaw) as FirecrawlScrapeResult;
      if (parsed && typeof parsed.markdown === "string") return parsed;
    } catch {
      // ignore corrupted cache
    }
  }

  const fetcher = deps.fetcher ?? fetch;
  const response = await fetcher("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: normalizedUrl,
      formats: ["markdown"],
      onlyMainContent: true,
      timeout: 12000,
    }),
    signal: currentAgentSignal() || AbortSignal.timeout(14_000),
  });

  if (!response.ok) {
    throw new Error(`Firecrawl scrape HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data?.success === false || !data?.data) {
    throw new Error("Firecrawl could not extract page content.");
  }

  const markdown = String(data.data.markdown || "").trim().slice(0, MAX_SCRAPE_CHARS);
  if (!markdown) {
    throw new Error("Extracted page content was empty.");
  }

  const result: FirecrawlScrapeResult = {
    url: normalizedUrl,
    title: String(data.data?.metadata?.title || check.url.hostname).trim().slice(0, 140),
    description: String(data.data?.metadata?.description || "").trim().slice(0, 300),
    markdown,
  };

  await cache
    .set(cacheKey, JSON.stringify(result), SCRAPE_CACHE_TTL_SECONDS)
    .catch(() => {});

  return result;
}
