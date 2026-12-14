import { firecrawlPosts, activityDays, recentItems } from './activityPolicy.ts';
/** Search is optional, bounded and only follows canonical post IDs, never result URLs. */
export async function searchRecentX(handle: string, days: number, now: number, apiKey: string, request: typeof fetch) {
  if (!/^[a-zA-Z0-9_]{1,15}$/.test(handle) || !apiKey) throw new Error('Social search is unavailable.');
  const since = new Date(now - activityDays(days) * 86_400_000).toISOString().slice(0, 10);
  const response = await request('https://api.firecrawl.dev/v2/search', {
    method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: `site:x.com/${handle}/status after:${since}`, limit: 5, sources: ['web'], tbs: days <= 30 ? 'sbd:1,qdr:m' : 'sbd:1,qdr:y' }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Social search is unavailable.');
  const data = await response.json();
  if (data?.success === false || !Array.isArray(data?.data?.web)) throw new Error('Social search is unavailable.');
  return recentItems(firecrawlPosts(data, handle), item => item.date, now, days, item => item.url);
}
