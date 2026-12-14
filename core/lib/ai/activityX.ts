import * as cheerio from "cheerio";
import { activityDays, selectRecentOrLatestPosts, verifiedXPost } from "./activityPolicy.ts";
import { currentAgentSignal } from "./runtime.ts";
import { getDefaultCacheStore, type CacheStore } from "../cache/upstash.ts";
import type { SocialPostCardItem } from "./tools/types.ts";

const X_FRESH_TTL_SECONDS = 30 * 60; // 30 minutes
const X_STALE_TTL_SECONDS = 2 * 60 * 60; // 2 hours stale resilience

export interface XTimelineDeps {
  fetcher?: typeof fetch;
  cache?: CacheStore;
  now?: number;
  twitterApiIoKey?: string;
  apifyToken?: string;
  xBearerToken?: string;
}

function normalizeTweetUrl(handle: string, rawUrl?: unknown, rawId?: unknown): string {
  const id = String(rawId || "").trim();
  if (/^\d{15,20}$/.test(id)) {
    return `https://x.com/${handle}/status/${id}`;
  }
  const url = String(rawUrl || "").trim();
  if (url) return url;
  return "";
}

export function parseTwitterApiIoTweets(
  payload: unknown,
  handle: string,
  days: number,
  now: number
): SocialPostCardItem[] {
  const data = payload as any;
  const list = Array.isArray(data?.data?.tweets)
    ? data.data.tweets
    : Array.isArray(data?.tweets)
    ? data.tweets
    : null;
  if (!list) throw new Error("Unexpected TwitterAPI.io payload.");

  const out: SocialPostCardItem[] = [];
  for (const tweet of list) {
    if (!tweet || tweet.isRetweet || tweet.retweeted_tweet) continue;
    const authorName = String(tweet?.author?.userName || tweet?.author?.username || handle).trim();
    if (authorName.toLowerCase() !== handle.toLowerCase()) continue;

    const candidateUrl = normalizeTweetUrl(handle, tweet.url, tweet.id);
    const verified = verifiedXPost(candidateUrl, handle);
    if (!verified) continue;

    const text = String(tweet.text || tweet.full_text || "").trim().slice(0, 260);
    if (!text) continue;

    out.push({
      platform: "x",
      author: `@${handle}`,
      text,
      date: verified.date,
      url: verified.url,
      likes: typeof tweet.likeCount === "number" ? tweet.likeCount : undefined,
      reposts: typeof tweet.retweetCount === "number" ? tweet.retweetCount : undefined,
    });
  }

  return selectRecentOrLatestPosts(out, (p) => p.date, now, days, 10, (p) => p.url).items.slice(0, 12);
}

export function parseApifyTweets(
  payload: unknown,
  handle: string,
  days: number,
  now: number
): SocialPostCardItem[] {
  if (!Array.isArray(payload)) throw new Error("Unexpected Apify dataset payload.");

  const out: SocialPostCardItem[] = [];
  for (const item of payload) {
    if (!item || typeof item !== "object") continue;
    if ((item as any).isRetweet === true || (item as any).retweeted_tweet) continue;

    const authorHandle = String(
      (item as any).author?.userName ||
        (item as any).author?.username ||
        (item as any).user?.screen_name ||
        (item as any).username ||
        handle
    ).replace(/^@/, "");
    if (authorHandle.toLowerCase() !== handle.toLowerCase()) continue;

    const candidateUrl = normalizeTweetUrl(
      handle,
      (item as any).url || (item as any).twitterUrl,
      (item as any).id || (item as any).id_str
    );
    const verified = verifiedXPost(candidateUrl, handle);
    if (!verified) continue;

    const text = String(
      (item as any).text || (item as any).fullText || (item as any).full_text || ""
    )
      .trim()
      .slice(0, 260);
    if (!text) continue;

    const likes =
      typeof (item as any).likeCount === "number"
        ? (item as any).likeCount
        : typeof (item as any).favorite_count === "number"
        ? (item as any).favorite_count
        : undefined;
    const reposts =
      typeof (item as any).retweetCount === "number"
        ? (item as any).retweetCount
        : typeof (item as any).retweet_count === "number"
        ? (item as any).retweet_count
        : undefined;

    out.push({
      platform: "x",
      author: `@${handle}`,
      text,
      date: verified.date,
      url: verified.url,
      likes,
      reposts,
    });
  }

  return selectRecentOrLatestPosts(out, (p) => p.date, now, days, 10, (p) => p.url).items.slice(0, 12);
}

async function fetchFromTwitterApiIo(
  handle: string,
  days: number,
  now: number,
  apiKey: string,
  fetcher: typeof fetch
): Promise<SocialPostCardItem[]> {
  const res = await fetcher(
    `https://api.twitterapi.io/twitter/user/last_tweets?userName=${encodeURIComponent(handle)}`,
    {
      method: "GET",
      redirect: "error",
      headers: {
        "X-API-Key": apiKey,
        Accept: "application/json",
      },
      signal: currentAgentSignal() || AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) throw new Error(`TwitterAPI.io HTTP ${res.status}`);
  const data = await res.json();
  return parseTwitterApiIoTweets(data, handle, days, now);
}

async function fetchFromApify(
  handle: string,
  days: number,
  now: number,
  token: string,
  fetcher: typeof fetch
): Promise<SocialPostCardItem[]> {
  const signal = currentAgentSignal() || AbortSignal.timeout(22_000);
  const res = await fetcher(
    "https://api.apify.com/v2/acts/apidojo~tweet-scraper/run-sync-get-dataset-items?timeout=20",
    {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        twitterHandles: [handle],
        maxItems: 10,
      }),
      signal,
    }
  );
  if (res.ok) {
    const data = await res.json();
    const parsed = parseApifyTweets(data, handle, days, now);
    if (parsed.length > 0) return parsed;
  }

  // Secondary Apify fallback (pay-per-result actor)
  const fallbackRes = await fetcher(
    "https://api.apify.com/v2/acts/kaitoeasyapi~twitter-x-data-tweet-scraper-pay-per-result-cheapest/run-sync-get-dataset-items?timeout=15",
    {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        twitterContent: `from:${handle}`,
        maxItems: 10,
      }),
      signal: currentAgentSignal() || AbortSignal.timeout(16_000),
    }
  );
  if (!fallbackRes.ok) {
    throw new Error(`Apify HTTP ${res.ok ? fallbackRes.status : res.status}`);
  }
  const fallbackData = await fallbackRes.json();
  return parseApifyTweets(fallbackData, handle, days, now);
}

async function fetchFromOfficialXApi(
  handle: string,
  days: number,
  now: number,
  bearer: string,
  fetcher: typeof fetch
): Promise<SocialPostCardItem[]> {
  const userRes = await fetcher(
    `https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}`,
    {
      headers: { Authorization: `Bearer ${bearer}` },
      redirect: "error",
      signal: currentAgentSignal() || AbortSignal.timeout(6000),
    }
  );
  if (!userRes.ok) throw new Error("X user lookup unavailable");
  const userData = await userRes.json();
  const userId = userData?.data?.id;
  if (!userId) throw new Error("X user ID missing");

  const tweetsRes = await fetcher(
    `https://api.x.com/2/users/${userId}/tweets?max_results=20&tweet.fields=created_at,public_metrics&exclude=retweets`,
    {
      headers: { Authorization: `Bearer ${bearer}` },
      redirect: "error",
      signal: currentAgentSignal() || AbortSignal.timeout(6000),
    }
  );
  if (!tweetsRes.ok) throw new Error("X timeline unavailable");
  const tweetsData = await tweetsRes.json();
  const list: any[] = Array.isArray(tweetsData?.data) ? tweetsData.data : [];
  const mapped: SocialPostCardItem[] = list.slice(0, 20).flatMap((t) => {
    const post = verifiedXPost(`https://x.com/${handle}/status/${t.id}`, handle);
    return post
      ? [
          {
            platform: "x" as const,
            author: `@${handle}`,
            text: String(t.text || "").slice(0, 260),
            date: post.date,
            url: post.url,
            likes: t.public_metrics?.like_count,
            reposts: t.public_metrics?.retweet_count,
          },
        ]
      : [];
  });
  return selectRecentOrLatestPosts(mapped, (p) => p.date, now, days, 10, (p) => p.url).items;
}

async function fetchFromSyndication(
  handle: string,
  days: number,
  now: number
): Promise<SocialPostCardItem[]> {
  const { Impit } = await import("impit");
  const impit = new Impit({ browser: "chrome", timeout: 8000 });
  const res = await impit.fetch(
    `https://syndication.twitter.com/srv/timeline-profile/screen-name/${encodeURIComponent(handle)}`,
    {
      signal: currentAgentSignal(),
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    }
  );
  if (res.status !== 200) throw new Error(`X syndication HTTP ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);
  const nextDataRaw = $("#__NEXT_DATA__").html();
  if (!nextDataRaw) throw new Error("X syndication missing payload");
  const parsed = JSON.parse(nextDataRaw);
  const entries: any[] = parsed?.props?.pageProps?.timeline?.entries || [];
  const tweets: SocialPostCardItem[] = [];
  for (const entry of entries) {
    const t = entry?.content?.tweet;
    if (!t?.full_text && !t?.text) continue;
    if (String(t.user?.screen_name || "").toLowerCase() !== handle.toLowerCase()) continue;
    const id = t.id_str || "";
    const verified = verifiedXPost(`https://x.com/${handle}/status/${id}`, handle);
    if (!verified) continue;
    tweets.push({
      platform: "x",
      author: `@${handle}`,
      text: String(t.full_text || t.text || "").slice(0, 260),
      date: verified.date,
      url: verified.url,
      likes: typeof t.favorite_count === "number" ? t.favorite_count : undefined,
      reposts: typeof t.retweet_count === "number" ? t.retweet_count : undefined,
    });
    if (tweets.length >= 20) break;
  }
  return selectRecentOrLatestPosts(tweets, (post) => post.date, now, days, 10, (post) => post.url).items;
}

/**
 * Fetches recent X posts with Redis caching (30m fresh / 2h stale fallback)
 * and a cheap-first provider waterfall:
 *   TwitterAPI.io ($0.15/1k, <1s) -> Apify xquik ($0.15/1k, free $5 credit) ->
 *   Official X API -> Public Syndication.
 */
export async function fetchVerifiedXTimeline(
  rawHandle: string,
  days = 30,
  deps: XTimelineDeps = {}
): Promise<SocialPostCardItem[]> {
  const handle = rawHandle.trim().replace(/^@/, "");
  if (!/^[a-zA-Z0-9_]{1,15}$/.test(handle)) {
    throw new Error("Invalid X handle.");
  }

  const now = deps.now ?? Date.now();
  const windowDays = activityDays(days);
  const cache = deps.cache ?? getDefaultCacheStore();
  const fetcher = deps.fetcher ?? fetch;
  const keyBase = handle.toLowerCase();
  const freshKey = `bt:x:timeline:v1:${keyBase}`;
  const staleKey = `bt:x:stale:v1:${keyBase}`;

  const cachedRaw = await cache.get(freshKey).catch(() => null);
  if (cachedRaw) {
    try {
      const parsed = JSON.parse(cachedRaw) as SocialPostCardItem[];
      if (Array.isArray(parsed)) {
        return selectRecentOrLatestPosts(parsed, (p) => p.date, now, windowDays, 10, (p) => p.url).items;
      }
    } catch {
      // ignore corrupted cache entry
    }
  }

  const twitterApiIoKey =
    (deps.twitterApiIoKey ?? process.env.TWITTERAPI_IO_KEY ?? "").trim();
  const apifyToken = (deps.apifyToken ?? process.env.APIFY_TOKEN ?? "").trim();
  const xBearer = (deps.xBearerToken ?? process.env.X_BEARER_TOKEN ?? "").trim();

  const attempts: Array<() => Promise<SocialPostCardItem[]>> = [];
  if (twitterApiIoKey) {
    attempts.push(() => fetchFromTwitterApiIo(handle, windowDays, now, twitterApiIoKey, fetcher));
  }
  if (apifyToken) {
    attempts.push(() => fetchFromApify(handle, windowDays, now, apifyToken, fetcher));
  }
  if (xBearer) {
    attempts.push(() => fetchFromOfficialXApi(handle, windowDays, now, xBearer, fetcher));
  }
  attempts.push(() => fetchFromSyndication(handle, windowDays, now));

  let anySucceeded = false;
  for (const runAttempt of attempts) {
    try {
      const posts = await runAttempt();
      anySucceeded = true;
      if (posts.length > 0) {
        const serialized = JSON.stringify(posts);
        await Promise.all([
          cache.set(freshKey, serialized, X_FRESH_TTL_SECONDS).catch(() => {}),
          cache.set(staleKey, serialized, X_STALE_TTL_SECONDS).catch(() => {}),
        ]);
        return posts;
      }
    } catch {
      // try next tier
    }
  }

  const staleRaw = await cache.get(staleKey).catch(() => null);
  if (staleRaw) {
    try {
      const parsed = JSON.parse(staleRaw) as SocialPostCardItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return selectRecentOrLatestPosts(parsed, (p) => p.date, now, windowDays, 10, (p) => p.url).items;
      }
    } catch {
      // fall through
    }
  }

  if (anySucceeded) {
    await cache.set(freshKey, "[]", 90).catch(() => {});
    return [];
  }

  throw new Error("Fresh X data unavailable.");
}
