import { activityTime } from './activityPolicy.ts';
/** API errors are not an empty activity history. */
export function explorerRows(ok: boolean, data: any): any[] {
  if (!ok) throw new Error('Explorer unavailable.');
  if (Array.isArray(data?.result)) return data.result;
  if (String(data?.status) === '0' && /^no transactions found$/i.test(String(data?.message)) && (data?.result === '' || data?.result === null)) return [];
  throw new Error('Explorer unavailable.');
}
export function farcasterPosts(casts: unknown, fid: number, handle: string) {
  if (!Array.isArray(casts)) throw new Error('Farcaster unavailable.');
  return casts.filter((cast: any) => Number(cast?.author?.fid) === fid && /^0x[0-9a-f]{40}$/i.test(cast?.hash) && cast.text).slice(0,25).map((cast: any) => ({
    platform: 'farcaster' as const, author: `@${handle}`, text: String(cast.text).slice(0,260),
    date: Number.isFinite(activityTime(cast.timestamp)) ? new Date(activityTime(cast.timestamp)).toISOString() : undefined,
    url: `https://farcaster.xyz/${handle}/${cast.hash.slice(0,10)}`,
    likes: cast.reactions?.likes_count ?? cast.reactions?.count, reposts: cast.reactions?.recasts_count ?? cast.recasts?.count,
  }));
}
