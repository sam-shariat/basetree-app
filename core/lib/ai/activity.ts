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
    return Array.isArray(data?.result) ? data.result : [];
  };

  const [nativeTxs, tokenTxs] = await Promise.all([
    kind === "erc20" ? Promise.resolve([]) : fetchList("txlist").catch(() => []),
    kind === "native" ? Promise.resolve([]) : fetchList("tokentx").catch(() => []),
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
): Promise<{ items: TxCardItem[]; chainsScanned: string[] }> {
  const apiKey =
    process.env.BASESCAN_API_KEY ||
    process.env.ETHERSCAN_API_KEY ||
    process.env.NEXT_PUBLIC_BASESCAN_API_KEY ||
    process.env.NEXT_PUBLIC_ETHERSCAN_API_KEY ||
    "";
  if (!apiKey || !isAddress(address)) {
    return { items: [], chainsScanned: [] };
  }

  const results = await Promise.allSettled(
    MULTICHAIN_EXPLORERS.map((c) =>
      fetchChainTransactions(address, c.key, "all", perChainLimit, apiKey)
    )
  );

  const all: TxCardItem[] = [];
  const chainsScanned: string[] = [];
  results.forEach((r, idx) => {
    chainsScanned.push(MULTICHAIN_EXPLORERS[idx].name);
    if (r.status === "fulfilled" && r.value.length > 0) {
      all.push(...r.value);
    }
  });

  all.sort((a, b) => b.timestamp - a.timestamp);
  return { items: all.slice(0, totalLimit), chainsScanned };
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
      { headers, signal: AbortSignal.timeout(7000) }
    ).then((r) => (r.ok ? r.json() : [])),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(
        handle
      )}/repos?sort=pushed&per_page=5`,
      { headers, signal: AbortSignal.timeout(7000) }
    ).then((r) => (r.ok ? r.json() : [])),
  ]);

  const items: GithubEventCardItem[] = [];

  if (eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value)) {
    for (const ev of eventsRes.value.slice(0, 8)) {
      const repoName = ev?.repo?.name || "";
      const repoUrl = repoName ? `https://github.com/${repoName}` : `https://github.com/${handle}`;
      const date = ev?.created_at ? String(ev.created_at).slice(0, 10) : undefined;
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
        date: repo.pushed_at ? String(repo.pushed_at).slice(0, 10) : undefined,
        url: repo.html_url || `https://github.com/${repo.full_name}`,
      });
    }
  }

  return { handle, events: items };
}

async function fetchXRecentPosts(handle: string): Promise<SocialPostCardItem[]> {
  if (!handle) return [];

  // Tier 1: Official X Bearer API if configured
  const bearer = process.env.X_BEARER_TOKEN?.trim();
  if (bearer) {
    try {
      const userRes = await fetch(
        `https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}`,
        {
          headers: { Authorization: `Bearer ${bearer}` },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (userRes.ok) {
        const userData = await userRes.json();
        const userId = userData?.data?.id;
        if (userId) {
          const tweetsRes = await fetch(
            `https://api.x.com/2/users/${userId}/tweets?max_results=10&tweet.fields=created_at,public_metrics&exclude=retweets`,
            {
              headers: { Authorization: `Bearer ${bearer}` },
              signal: AbortSignal.timeout(6000),
            }
          );
          if (tweetsRes.ok) {
            const tweetsData = await tweetsRes.json();
            const list: any[] = tweetsData?.data || [];
            if (list.length > 0) {
              return list.slice(0, 10).map((t) => ({
                platform: "x" as const,
                author: `@${handle}`,
                text: String(t.text || "").slice(0, 260),
                date: t.created_at ? String(t.created_at).slice(0, 10) : undefined,
                url: `https://x.com/${handle}/status/${t.id}`,
                likes: t.public_metrics?.like_count,
                reposts: t.public_metrics?.retweet_count,
              }));
            }
          }
        }
      }
    } catch {
      // fall through to Tier 2/3
    }
  }

  // Tier 2: X public syndication timeline via impit Chrome TLS impersonation
  try {
    const { Impit } = await import("impit");
    const impit = new Impit({ browser: "chrome", timeout: 8000 });
    const res = await impit.fetch(
      `https://syndication.twitter.com/srv/timeline-profile/screen-name/${encodeURIComponent(
        handle
      )}`,
      {
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
      }
    );
    if (res.status === 200) {
      const html = await res.text();
      const $ = cheerio.load(html);
      const nextDataRaw = $("#__NEXT_DATA__").html();
      if (nextDataRaw) {
        const parsed = JSON.parse(nextDataRaw);
        const entries: any[] =
          parsed?.props?.pageProps?.timeline?.entries || [];
        const tweets: SocialPostCardItem[] = [];
        for (const entry of entries) {
          const t = entry?.content?.tweet;
          if (!t?.full_text && !t?.text) continue;
          const id = t.id_str || t.conversation_id_str || "";
          const rawDate = t.created_at ? new Date(t.created_at) : null;
          tweets.push({
            platform: "x",
            author: `@${handle}`,
            text: String(t.full_text || t.text || "").slice(0, 260),
            date:
              rawDate && !Number.isNaN(rawDate.getTime())
                ? rawDate.toISOString().slice(0, 10)
                : undefined,
            url: id
              ? `https://x.com/${handle}/status/${id}`
              : `https://x.com/${handle}`,
            likes: typeof t.favorite_count === "number" ? t.favorite_count : undefined,
            reposts: typeof t.retweet_count === "number" ? t.retweet_count : undefined,
          });
          if (tweets.length >= 10) break;
        }
        if (tweets.length > 0) return tweets;
      }
    }
  } catch {
    // fall through to Tier 3
  }

  // Tier 3: DuckDuckGo live indexed posts for site:x.com/{handle}
  try {
    const { Impit } = await import("impit");
    const impit = new Impit({ browser: "chrome", timeout: 8000 });
    const q = `site:x.com/${handle}/status OR site:twitter.com/${handle}/status`;
    const res = await impit.fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
      { headers: { "Accept-Language": "en-US,en;q=0.9" } }
    );
    if (res.status === 200) {
      const html = await res.text();
      const $ = cheerio.load(html);
      const posts: SocialPostCardItem[] = [];
      $(".result").each((_, el) => {
        if (posts.length >= 10) return;
        const rawHref = $(el).find(".result__a").attr("href") || "";
        let url = rawHref;
        try {
          if (rawHref.includes("uddg=")) {
            const full = rawHref.startsWith("//") ? `https:${rawHref}` : rawHref;
            url = new URL(full).searchParams.get("uddg") || rawHref;
          }
        } catch {
          // ignore
        }
        const snippet = $(el)
          .find(".result__snippet")
          .text()
          .replace(/\s+/g, " ")
          .trim();
        if (snippet && /^https?:\/\//i.test(url)) {
          posts.push({
            platform: "x",
            author: `@${handle}`,
            text: snippet.slice(0, 240),
            url,
          });
        }
      });
      if (posts.length > 0) return posts;
    }
  } catch {
    // ignore
  }

  return [];
}

async function fetchFarcasterRecentCasts(
  handle: string
): Promise<SocialPostCardItem[]> {
  if (!handle) return [];
  try {
    const { Impit } = await import("impit");
    const impit = new Impit({ browser: "chrome", timeout: 7000 });
    const userRes = await impit.fetch(
      `https://client.warpcast.com/v2/user-by-username?username=${encodeURIComponent(
        handle
      )}`,
      { headers: { Accept: "application/json" } }
    );
    if (userRes.status !== 200) return [];
    const userJson = await userRes.json();
    const fid = userJson?.result?.user?.fid;
    if (!fid) return [];

    const castsRes = await impit.fetch(
      `https://client.warpcast.com/v2/casts?fid=${fid}&limit=10`,
      { headers: { Accept: "application/json" } }
    );
    if (castsRes.status !== 200) return [];
    const castsJson = await castsRes.json();
    const casts: any[] = castsJson?.result?.casts || [];

    return casts
      .filter((c) => c && c.text)
      .slice(0, 10)
      .map((c) => ({
        platform: "farcaster" as const,
        author: `@${handle}`,
        text: String(c.text).slice(0, 260),
        date: c.timestamp
          ? new Date(Number(c.timestamp)).toISOString().slice(0, 10)
          : undefined,
        url: c.hash
          ? `https://warpcast.com/${handle}/${String(c.hash).slice(0, 10)}`
          : `https://warpcast.com/${handle}`,
        likes: c.reactions?.count,
        reposts: c.recasts?.count,
      }));
  } catch {
    return [];
  }
}

export async function runQueryRecentActivity(
  args: Record<string, any>,
  profile: ResolvedProfileSnapshot
): Promise<ToolExecutionResult> {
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
        : Promise.resolve({ items: [], chainsScanned: [] }),
      githubHandle
        ? fetchGithubRecentActivity(githubHandle)
        : Promise.resolve({ handle: "", events: [] }),
      xHandle ? fetchXRecentPosts(xHandle) : Promise.resolve([]),
      farcasterHandle ? fetchFarcasterRecentCasts(farcasterHandle) : Promise.resolve([]),
    ]);

  const onchain =
    txResult.status === "fulfilled" ? txResult.value.items : [];
  const chainsScanned =
    txResult.status === "fulfilled" ? txResult.value.chainsScanned : [];
  const github =
    ghResult.status === "fulfilled" ? ghResult.value.events : [];
  const xPosts = xPostsResult.status === "fulfilled" ? xPostsResult.value : [];
  const fcPosts =
    fcPostsResult.status === "fulfilled" ? fcPostsResult.value : [];

  // Prefer X posts up to 10; include Farcaster casts when no X or alongside X
  const social: SocialPostCardItem[] =
    xPosts.length > 0
      ? [...xPosts.slice(0, 8), ...fcPosts.slice(0, 4)]
      : fcPosts.slice(0, 10);

  const parts: string[] = [];
  if (onchain.length > 0) parts.push(`${onchain.length} multichain txs`);
  if (social.length > 0) parts.push(`${social.length} social posts`);
  if (github.length > 0) parts.push(`${github.length} GitHub events`);
  const traceSummary =
    parts.length > 0
      ? `Activity scan: ${parts.join(" · ")}`
      : `Scanned ${chainsScanned.length || 5} chains, GitHub & socials`;

  return {
    ok: true,
    traceSummary,
    llmOutput: wrapUntrustedData(
      `recent_activity:${profile.domainName}`,
      JSON.stringify({
        domain: profile.domainName,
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
