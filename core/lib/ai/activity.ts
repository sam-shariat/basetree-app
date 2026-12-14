import { currentAgentSignal } from "./runtime";
import { safePublicFetch as fetch } from "./safePublicFetch";
import { activityDays, activityTime, recentItems, selectRecentOrLatestPosts } from "./activityPolicy";
import { alchemyTransfers } from "./activityAlchemy";
import { explorerRows, farcasterPosts } from "./activityProviderPolicy";
import { fetchVerifiedXTimeline } from "./activityX";
import * as cheerio from "cheerio";
import { formatUnits, isAddress } from "viem";
import { PAYMENT_CHAINS } from "@/core/lib/payments";
import {
  GithubEventCardItem,
  ResolvedProfileSnapshot,
  SocialPostCardItem,
  ToolExecutionResult,
  TxCardItem,
} from "./tools/types";
import { wrapUntrustedData } from "./tools/untrusted";

const MULTICHAIN_EXPLORERS = PAYMENT_CHAINS.map((c) => ({
  id: c.id,
  key: c.chainKey,
  name: c.name,
  nativeSymbol: c.nativeSymbol,
  explorerTxUrl: c.explorerTxUrl,
  accentColor: c.accentColor,
}));

function extractHandle(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length > 0) {
        return parts[0].replace(/^@/, "");
      }
    }
  } catch {
    // fall through
  }
  const clean = trimmed
    .replace(/^@/, "")
    .replace(/^(?:x\.com|twitter\.com|github\.com|warpcast\.com|farcaster\.xyz)\//i, "")
    .split(/[/?#]/)[0]
    .trim();
  return clean;
}

export async function fetchChainTransactions(
  address: string,
  chainKey: string,
  kind: string,
  limit: number,
  apiKey: string
): Promise<TxCardItem[]> {
  const target =
    MULTICHAIN_EXPLORERS.find(
      (c) => c.key === chainKey || c.name.toLowerCase() === chainKey
    ) || MULTICHAIN_EXPLORERS[0];

  const fetchList = async (action: "txlist" | "tokentx") => {
    const url = `https://api.etherscan.io/v2/api?chainid=${target.id}&module=account&action=${action}&address=${address}&page=1&offset=${limit}&sort=desc&apikey=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    const data = await res.json();
    return explorerRows(res.ok, data);
  };

  const [nativeTxs, tokenTxs] = await Promise.all([
    kind === "erc20" ? Promise.resolve([]) : fetchList("txlist"),
    kind === "native" ? Promise.resolve([]) : fetchList("tokentx"),
  ]);

  const lowerAddr = address.toLowerCase();
  const merged: TxCardItem[] = [];
  const seen = new Set<string>();

  for (const tx of tokenTxs) {
    const key = `${tx.hash}:${tx.tokenSymbol}:${tx.value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const decimals = Number(tx.tokenDecimal || 18);
    const formatted = Number(
      formatUnits(
        BigInt(tx.value || "0"),
        Number.isFinite(decimals) ? decimals : 18
      )
    );
    const from = String(tx.from || "").toLowerCase();
    const to = String(tx.to || "").toLowerCase();
    const direction: "in" | "out" | "self" =
      from === lowerAddr && to === lowerAddr
        ? "self"
        : from === lowerAddr
        ? "out"
        : "in";
    merged.push({
      hash: tx.hash,
      timestamp: Number(tx.timeStamp || 0),
      direction,
      value: formatted >= 1 ? formatted.toFixed(2) : formatted.toPrecision(3),
      asset: tx.tokenSymbol || "TOKEN",
      counterparty: direction === "out" ? tx.to : tx.from,
      method: "Token Transfer",
      chainName: target.name,
      chainColor: target.accentColor,
      explorerUrl: `${target.explorerTxUrl}${tx.hash}`,
    });
  }

  for (const tx of nativeTxs) {
    if (merged.some((m) => m.hash === tx.hash)) continue;
    const formatted = Number(formatUnits(BigInt(tx.value || "0"), 18));
    const from = String(tx.from || "").toLowerCase();
    const to = String(tx.to || "").toLowerCase();
    const direction: "in" | "out" | "self" =
      from === lowerAddr && to === lowerAddr
        ? "self"
        : from === lowerAddr
        ? "out"
        : "in";
    const fnName =
      typeof tx.functionName === "string" && tx.functionName.length > 0
        ? tx.functionName.split("(")[0]
        : formatted > 0
        ? "Transfer"
        : "Contract Call";
    merged.push({
      hash: tx.hash,
      timestamp: Number(tx.timeStamp || 0),
      direction,
      value: formatted > 0 ? formatted.toFixed(4) : "0",
      asset: target.nativeSymbol,
      counterparty: direction === "out" ? tx.to || "Contract" : tx.from,
      method: fnName,
      chainName: target.name,
      chainColor: target.accentColor,
      explorerUrl: `${target.explorerTxUrl}${tx.hash}`,
    });
  }

  merged.sort((a, b) => b.timestamp - a.timestamp);
  return merged.slice(0, limit);
}

export async function fetchMultichainTransactions(
  address: string,
  perChainLimit = 5,
  totalLimit = 12
): Promise<{ items: TxCardItem[]; chainsScanned: string[]; chainsUnavailable: string[] }> {
  const apiKey =
    process.env.BASESCAN_API_KEY ||
    process.env.ETHERSCAN_API_KEY ||
    process.env.NEXT_PUBLIC_BASESCAN_API_KEY ||
    process.env.NEXT_PUBLIC_ETHERSCAN_API_KEY ||
    "";
  if (!isAddress(address)) return { items: [], chainsScanned: [], chainsUnavailable: [] };

  const alchemyKey = process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API || "";
  const results = await Promise.allSettled(
    MULTICHAIN_EXPLORERS.map((c) =>
      (apiKey ? fetchChainTransactions(address, c.key, "all", perChainLimit, apiKey) : Promise.reject(new Error("Explorer key unavailable."))).catch(() => alchemyTransfers(address, c, alchemyKey, perChainLimit, (input, init) => fetch(String(input), init, 1_000_000)))
    )
  );

  const all: TxCardItem[] = [];
  const chainsScanned: string[] = [];
  const chainsUnavailable: string[] = [];
  results.forEach((r, idx) => {
    if (r.status === "fulfilled") chainsScanned.push(MULTICHAIN_EXPLORERS[idx].name);
    else chainsUnavailable.push(MULTICHAIN_EXPLORERS[idx].name);
    if (r.status === "fulfilled" && r.value.length > 0) {
      all.push(...r.value);
    }
  });

  all.sort((a, b) => b.timestamp - a.timestamp);
  return { items: all.slice(0, totalLimit), chainsScanned, chainsUnavailable };
}

export async function fetchGithubRecentActivity(
  rawHandle?: string
): Promise<{ handle: string; events: GithubEventCardItem[] }> {
  const handle = extractHandle(rawHandle);
  if (!handle) return { handle: "", events: [] };

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "BaseTree-Agent/1.0",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const [eventsRes, reposRes] = await Promise.allSettled([
    fetch(
      `https://api.github.com/users/${encodeURIComponent(
        handle
      )}/events/public?per_page=10`,
      { headers, redirect: "error", signal: AbortSignal.timeout(7000) }
    ).then((r) => { if (!r.ok) throw new Error("GitHub unavailable."); return r.json(); }),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(
        handle
      )}/repos?sort=pushed&per_page=5`,
      { headers, redirect: "error", signal: AbortSignal.timeout(7000) }
    ).then((r) => { if (!r.ok) throw new Error("GitHub unavailable."); return r.json(); }),
  ]);

  if (eventsRes.status === "rejected" && reposRes.status === "rejected") throw new Error("GitHub unavailable.");
  const items: GithubEventCardItem[] = [];

  if (eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value)) {
    for (const ev of eventsRes.value.slice(0, 8)) {
      const repoName = ev?.repo?.name || "";
      const repoUrl = repoName ? `https://github.com/${repoName}` : `https://github.com/${handle}`;
      const date = ev?.created_at ? String(ev.created_at) : undefined;
      let summary = String(ev?.type || "Event").replace(/Event$/, "");

      if (ev.type === "PushEvent") {
        const commits = ev?.payload?.commits || [];
        const firstMsg = commits[0]?.message?.split("\n")[0] || "";
        const count = commits.length || ev?.payload?.size || 1;
        summary = firstMsg
          ? `Pushed ${count} commit${count === 1 ? "" : "s"}: "${firstMsg.slice(0, 90)}"`
          : `Pushed ${count} commit${count === 1 ? "" : "s"}`;
      } else if (ev.type === "PullRequestEvent") {
        const action = ev?.payload?.action || "updated";
        const prTitle = ev?.payload?.pull_request?.title || "";
        summary = `${action} PR: ${prTitle.slice(0, 90)}`;
      } else if (ev.type === "CreateEvent") {
        const refType = ev?.payload?.ref_type || "repository";
        const ref = ev?.payload?.ref ? ` (${ev.payload.ref})` : "";
        summary = `Created ${refType}${ref}`;
      } else if (ev.type === "ReleaseEvent") {
        const tag = ev?.payload?.release?.tag_name || "";
        summary = `Published release ${tag}`;
      } else if (ev.type === "IssuesEvent") {
        const action = ev?.payload?.action || "updated";
        const title = ev?.payload?.issue?.title || "";
        summary = `${action} issue: ${title.slice(0, 90)}`;
      } else if (ev.type === "WatchEvent") {
        summary = "Starred repository";
      }

      items.push({
        type: String(ev?.type || "Activity").replace(/Event$/, ""),
        repo: repoName || handle,
        summary,
        date,
        url: repoUrl,
      });
    }
  }

  // If no public events returned (e.g., quiet last 90 days), fall back to recently pushed repos
  if (
    items.length === 0 &&
    reposRes.status === "fulfilled" &&
    Array.isArray(reposRes.value)
  ) {
    for (const repo of reposRes.value.slice(0, 5)) {
      if (!repo?.full_name) continue;
      items.push({
        type: "Repo",
        repo: repo.full_name,
        summary: repo.description
          ? `${String(repo.description).slice(0, 100)} (${repo.stargazers_count || 0} stars)`
          : `Updated repo (${repo.language || "code"}, ${repo.stargazers_count || 0} stars)`,
        date: repo.pushed_at ? String(repo.pushed_at) : undefined,
        url: repo.html_url || `https://github.com/${repo.full_name}`,
      });
    }
  }

  return { handle, events: items };
}

async function fetchXRecentPosts(handle: string, days = 30, now = Date.now()): Promise<SocialPostCardItem[]> {
  return fetchVerifiedXTimeline(handle, days, { now });
}

async function fetchFarcasterRecentCasts(
  handle: string
): Promise<SocialPostCardItem[]> {
  if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(handle)) throw new Error("Invalid Farcaster handle.");
  if (process.env.NEYNAR_API_KEY) {
    const headers = { 'x-api-key': process.env.NEYNAR_API_KEY };
    try {
      const user = await fetch(`https://api.neynar.com/v2/farcaster/user/by_username/?username=${encodeURIComponent(handle)}`, { headers, redirect: "error" });
      if (!user.ok) throw new Error('Farcaster unavailable.');
      const fid = (await user.json())?.user?.fid;
      if (!Number.isInteger(fid) || fid <= 0) throw new Error('Farcaster unavailable.');
      const response = await fetch(`https://api.neynar.com/v2/farcaster/feed/user/casts/?fid=${fid}&limit=25`, { headers, redirect: "error" });
      if (!response.ok) throw new Error('Farcaster unavailable.');
      const data = await response.json();
      if (!Array.isArray(data?.casts)) throw new Error('Farcaster unavailable.');
      return farcasterPosts(data.casts, fid, handle);
    } catch { /* Public endpoint remains an optional fallback. */ }
  }
  try {
    const { Impit } = await import("impit");
    const impit = new Impit({ browser: "chrome", timeout: 7000 });
    const userRes = await impit.fetch(
      `https://client.warpcast.com/v2/user-by-username?username=${encodeURIComponent(
        handle
      )}`,
      { signal: currentAgentSignal(), headers: { Accept: "application/json" } }
    );
    if (userRes.status !== 200) throw new Error("Farcaster unavailable.");
    const userJson = await userRes.json();
    const fid = userJson?.result?.user?.fid;
    if (!fid) throw new Error("Farcaster unavailable.");

    const castsRes = await impit.fetch(
      `https://client.warpcast.com/v2/casts?fid=${fid}&limit=10`,
      { signal: currentAgentSignal(), headers: { Accept: "application/json" } }
    );
    if (castsRes.status !== 200) throw new Error("Farcaster unavailable.");
    const castsJson = await castsRes.json();
    const casts: unknown = castsJson?.result?.casts;

    return farcasterPosts(casts, Number(fid), handle);
  } catch {
    throw new Error("Farcaster unavailable.");
  }
}

export async function runQueryRecentActivity(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
  const now = Date.now();
  const days = activityDays(args.days);
  const address =
    typeof args.address === "string" && isAddress(args.address.trim())
      ? args.address.trim()
      : profile.wallets?.evm || profile.resolvedAddress || profile.registryOwner || "";

  const xHandle = extractHandle(
    args.xHandle || profile.socials["com.twitter"] || profile.socials.twitter || profile.socials.x
  );
  const farcasterHandle = extractHandle(
    args.farcasterHandle ||
      profile.socials["xyz.farcaster"] ||
      profile.socials.farcaster
  );
  const githubHandle = extractHandle(
    args.githubHandle || profile.socials["com.github"] || profile.socials.github
  );

  const [txResult, ghResult, xPostsResult, fcPostsResult] =
    await Promise.allSettled([
      address
        ? fetchMultichainTransactions(address, 5, 12)
        : Promise.resolve({ items: [], chainsScanned: [], chainsUnavailable: [] }),
      githubHandle
        ? fetchGithubRecentActivity(githubHandle)
        : Promise.resolve({ handle: "", events: [] }),
      xHandle ? fetchXRecentPosts(xHandle, days, now) : Promise.resolve([]),
      farcasterHandle ? fetchFarcasterRecentCasts(farcasterHandle) : Promise.resolve([]),
    ]);

  const onchain =
    txResult.status === "fulfilled" ? recentItems(txResult.value.items, tx => tx.timestamp, now, days, tx => `${tx.chainName}:${tx.hash}:${tx.asset}`) : [];
  const chainsScanned =
    txResult.status === "fulfilled" ? txResult.value.chainsScanned : [];
  const github =
    ghResult.status === "fulfilled" ? recentItems(ghResult.value.events, ev => ev.date, now, days, ev => `${ev.url}:${ev.date}:${ev.summary}`) : [];
  const xPosts = xPostsResult.status === "fulfilled" ? xPostsResult.value : [];
  const fcPosts =
    fcPostsResult.status === "fulfilled" ? fcPostsResult.value : [];

  const xSelected = selectRecentOrLatestPosts(xPosts, (post) => post.date, now, days, 10, (post) => post.url);
  const fcSelected = selectRecentOrLatestPosts(fcPosts, (post) => post.date, now, days, 10, (post) => post.url);
  const socialFallbackSources: string[] = [];
  if (xSelected.usedLatestFallback) socialFallbackSources.push("X");
  if (fcSelected.usedLatestFallback) socialFallbackSources.push("Farcaster");
  const socialFallback = socialFallbackSources.length > 0;

  const seenSocialUrls = new Set<string>();
  const social = [...xSelected.items, ...fcSelected.items]
    .sort((a, b) => activityTime(b.date) - activityTime(a.date))
    .filter((post) => {
      if (seenSocialUrls.has(post.url)) return false;
      seenSocialUrls.add(post.url);
      return true;
    })
    .slice(0, 20);
  const coverage = [
    { source: 'On-chain', configured: Boolean(address), available: txResult.status === 'fulfilled' && txResult.value.chainsScanned.length > 0, count: onchain.length },
    { source: 'X', configured: Boolean(xHandle), available: xPostsResult.status === 'fulfilled', count: social.filter(p => p.platform === 'x').length },
    { source: 'Farcaster', configured: Boolean(farcasterHandle), available: fcPostsResult.status === 'fulfilled', count: social.filter(p => p.platform === 'farcaster').length },
    { source: 'GitHub', configured: Boolean(githubHandle), available: ghResult.status === 'fulfilled', count: github.length },
  ].map(item => ({ source: item.source, status: !item.configured ? 'not_connected' as const : !item.available ? 'unavailable' as const : item.count ? 'recent' as const : 'none' as const }));
  const chainsUnavailable = txResult.status === 'fulfilled' ? txResult.value.chainsUnavailable : MULTICHAIN_EXPLORERS.map(c => c.name);
  const freshness = {
    days,
    checkedAt: new Date(now).toISOString(),
    address: address || undefined,
    coverage,
    chainsUnavailable,
    ...(socialFallback ? { socialFallback: true, socialFallbackSources } : {}),
  };

  const parts: string[] = [];
  if (onchain.length > 0) parts.push(`${onchain.length} multichain txs`);
  if (social.length > 0) parts.push(`${social.length} social posts`);
  if (github.length > 0) parts.push(`${github.length} GitHub events`);
  const traceSummary =
    parts.length > 0
      ? `Activity scan: ${parts.join(" · ")}`
      : `Checked available sources for the past ${days} days`;

  return {
    ok: true,
    traceSummary,
    llmOutput: wrapUntrustedData(
      `recent_activity:${profile.domainName}`,
      JSON.stringify({
        domain: profile.domainName,
        freshness,
        interpretation: socialFallback
          ? `On-chain and GitHub show dated items from the past ${days} days. For social feeds with no posts in the past ${days} days (${socialFallbackSources.join(", ")}), up to the last 10 verified posts regardless of age are included—always state their actual post dates instead of calling them recent. Empty or unavailable sources do not prove inactivity.`
          : "Only dated items within the window are included. Empty or unavailable sources do not prove inactivity; coverage is limited to returned public results. Some chain feeds cover only value transfers, not zero-value contract calls. Never imply complete history.",
        address: address || null,
        handles: {
          x: xHandle || null,
          farcaster: farcasterHandle || null,
          github: githubHandle || null,
        },
        chainsScanned,
        onchain: onchain.map((t) => ({
          chain: t.chainName,
          date: t.timestamp
            ? new Date(t.timestamp * 1000).toISOString().slice(0, 16)
            : "unknown",
          direction: t.direction,
          value: `${t.value} ${t.asset}`,
          method: t.method,
          explorerUrl: t.explorerUrl,
        })),
        social: social.map((p) => ({
          platform: p.platform,
          author: p.author,
          date: p.date || null,
          text: p.text,
          url: p.url,
          likes: p.likes,
        })),
        github: github.map((g) => ({
          type: g.type,
          repo: g.repo,
          summary: g.summary,
          date: g.date || null,
          url: g.url,
        })),
      })
    ),
    card: {
      kind: "activity",
      freshness,
      domain: profile.domainName,
      xHandle: xHandle || undefined,
      farcasterHandle: farcasterHandle || undefined,
      githubHandle: githubHandle || undefined,
      chainsScanned,
      onchain,
      social,
      github,
    },
  };
}
