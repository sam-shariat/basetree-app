/** Dates used in the digest are event dates, never retrieval/index dates. */
export function activityTime(value: unknown): number {
  if (typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value)) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? (n < 1e12 ? n * 1000 : n) : NaN;
  }
  return typeof value === 'string' && value.trim() ? Date.parse(value) : NaN;
}
export function activityDays(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) ? Math.min(90, Math.max(1, value)) : 30;
}
export function recentItems<T>(items: T[], date: (item: T) => unknown, now: number, days = 30, key?: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    const time = activityTime(date(item));
    return Number.isFinite(time) && time >= now - activityDays(days) * 86_400_000 && time <= now;
  }).sort((a, b) => activityTime(date(b)) - activityTime(date(a))).filter(item => {
    if (!key) return true;
    const id = key(item); if (seen.has(id)) return false; seen.add(id); return true;
  });
}
export interface SocialWindowResult<T> {
  items: T[];
  usedLatestFallback: boolean;
}
/** Returns items within `days` when available, or up to the latest `latestLimit` valid dated items regardless of age. */
export function selectRecentOrLatestPosts<T>(items: T[], date: (item: T) => unknown, now: number, days = 30, latestLimit = 10, key?: (item: T) => string): SocialWindowResult<T> {
  const seen = new Set<string>();
  const sorted = items.filter((item) => {
    const time = activityTime(date(item));
    return Number.isFinite(time) && time <= now;
  }).sort((a, b) => activityTime(date(b)) - activityTime(date(a))).filter((item) => {
    if (!key) return true;
    const id = key(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const cutoff = now - activityDays(days) * 86_400_000;
  const inWindow = sorted.filter((item) => activityTime(date(item)) >= cutoff);
  if (inWindow.length > 0) return { items: inWindow, usedLatestFallback: false };
  return { items: sorted.slice(0, Math.max(1, latestLimit)), usedLatestFallback: sorted.length > 0 };
}
export function friendlyActivityDate(value: unknown): string {
  const time = activityTime(value);
  if (!Number.isFinite(time)) return 'Date unavailable';
  const d = new Date(time);
  return `${d.getUTCDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(-2)}`;
}
/** An X post ID encodes its creation time; a search result date does not. */
export function verifiedXPost(rawUrl: string, handle: string): { url: string; date: string } | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || !['x.com','www.x.com','twitter.com','www.twitter.com'].includes(url.hostname) || url.username || url.password || url.port) return null;
    const match = url.pathname.match(/^\/([a-zA-Z0-9_]{1,15})\/status\/(\d{15,20})\/?$/);
    if (!match || match[1].toLowerCase() !== handle.toLowerCase()) return null;
    const time = Number((BigInt(match[2]) >> 22n) + 1288834974657n);
    return { url: `https://x.com/${handle}/status/${match[2]}`, date: new Date(time).toISOString() };
  } catch { return null; }
}
export function firecrawlPosts(data: any, handle: string) {
  const list = data?.data?.web;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item: any) => {
    const post = verifiedXPost(String(item?.url || ''), handle);
    const text = String(item?.description || item?.markdown || '').trim().slice(0, 260);
    return post && text ? [{ platform: 'x' as const, author: `@${handle}`, text, ...post }] : [];
  });
}
