import { agentFetch as fetch, currentAgentSignal } from "./runtime";
/**
 * Ported directly from Setova's `packages/ingest/src/clients/debank.ts`.
 *
 * Calls DeBank's signed web API (`api.debank.com`) with Chrome TLS impersonation
 * via `impit`, single-flight throttling, exponential retry backoff on 429/5xx,
 * and a circuit breaker — returning live multichain wallet tokens + DeFi protocols
 * with zero paid DeBank API key required.
 */

import { createHash, randomUUID } from "node:crypto";

const DEBANK_BASE = process.env.DEBANK_WEB_BASE_URL ?? "https://api.debank.com";
const TIMEOUT_MS = Number(process.env.DEBANK_TIMEOUT_MS ?? 15_000);
const MIN_GAP_MS = Math.max(0, Number(process.env.DEBANK_MIN_GAP_MS ?? 120));
const RETRY_BACKOFF_MS = (
  process.env.DEBANK_RETRY_BACKOFF_MS ?? "1000,2000,4000,8000"
)
  .split(",")
  .map(Number)
  .filter((n) => Number.isFinite(n) && n >= 0);

const BREAKER_COOLDOWN_MS = Number(process.env.DEBANK_COOLDOWN_MS ?? 2 * 60_000);
const BREAKER_FAILURES = 3;
const PORTFOLIO_CACHE_TTL_MS = 90_000;

export const DEBANK_CHAIN_LABELS: Record<string, { name: string; color: string; chainId: number }> = {
  base: { name: "Base", color: "#0052FF", chainId: 8453 },
  eth: { name: "Ethereum", color: "#627EEA", chainId: 1 },
  arb: { name: "Arbitrum", color: "#28A0F0", chainId: 42161 },
  op: { name: "Optimism", color: "#FF0420", chainId: 10 },
  matic: { name: "Polygon", color: "#8247E5", chainId: 137 },
  bsc: { name: "BNB Chain", color: "#F3BA2F", chainId: 56 },
  avax: { name: "Avalanche", color: "#E84142", chainId: 43114 },
  linea: { name: "Linea", color: "#61DFFF", chainId: 59144 },
  scrl: { name: "Scroll", color: "#FFEEDA", chainId: 534352 },
  blast: { name: "Blast", color: "#FCFC03", chainId: 81457 },
  mnt: { name: "Mantle", color: "#65B3AE", chainId: 5000 },
  sonic: { name: "Sonic", color: "#4D7CFE", chainId: 146 },
  uni: { name: "Unichain", color: "#FF007A", chainId: 130 },
  xdai: { name: "Gnosis", color: "#04795B", chainId: 100 },
  hyper: { name: "HyperEVM", color: "#50E3C2", chainId: 999 },
  ink: { name: "Ink", color: "#7132F5", chainId: 57073 },
  monad: { name: "Monad", color: "#836EF9", chainId: 143 },
};

// ── Single-flight throttle (matches Setova's 1 in-flight, 120ms gap) ─────────
let queueTail: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;

function runThrottled<T>(fn: () => Promise<T>): Promise<T> {
  const next = queueTail.then(async () => {
    const wait = lastCallAt + MIN_GAP_MS - Date.now();
    if (wait > 0) {
      await new Promise((r) => setTimeout(r, wait));
    }
    try {
      return await fn();
    } finally {
      lastCallAt = Date.now();
    }
  });
  queueTail = next.catch(() => {});
  return next;
}

// ── Signing (ported from Setova / debank-re) ─────────────────────────────────
const NONCE_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXTZabcdefghiklmnopqrstuvwxyz";

class DebankNonce {
  private state = BigInt(0);

  private pcg32(): number {
    this.state = BigInt.asIntN(
      64,
      this.state * BigInt("6364136223846793005") + BigInt(1)
    );
    return Number(BigInt.asUintN(64, this.state) >> BigInt(33));
  }

  next(): string {
    let out = "";
    for (let i = 0; i < 40; i++) {
      out += NONCE_ALPHABET[Math.floor((this.pcg32() / 2147483647.0) * 61.0)];
    }
    return out;
  }
}

const sha256 = (data: string | Buffer): Buffer =>
  createHash("sha256").update(data).digest();

function signDebankRequest(
  req: { method: string; pathname: string; query: string },
  auth: { nonce: string; ts: number }
): string {
  const hash1 = sha256(
    `${req.method}\n${req.pathname}\n${req.query}`
  ).toString("hex");
  const hash2 = sha256(
    `debank-api\nn_${auth.nonce}\n${auth.ts}`
  ).toString("hex");
  let inner = "";
  let outer = "";
  for (let i = 0; i < 64; i++) {
    const c = hash2.charCodeAt(i);
    inner += String.fromCharCode(c ^ 54);
    outer += String.fromCharCode(c ^ 92);
  }
  const h1 = sha256(Buffer.from(inner + hash1, "utf-8"));
  return sha256(Buffer.concat([Buffer.from(outer, "utf-8"), h1])).toString(
    "hex"
  );
}

/** DeBank signs the query with its parameters in REVERSE insertion order. */
function encodeQuery(params: Record<string, string>): string {
  return Object.entries(params)
    .reverse()
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

// ── Transport (impit Chrome TLS impersonation) ───────────────────────────────
type DebankHttp = (
  url: string,
  init: { method: string; headers: Record<string, string> }
) => Promise<{ status: number; text(): Promise<string> }>;

let httpPromise: Promise<DebankHttp> | null = null;

const breaker = {
  failures: 0,
  openUntil: 0,
  unavailable: null as string | null,
};

function debankUnavailableReason(now = Date.now()): string | null {
  if (breaker.unavailable) return breaker.unavailable;
  if (breaker.openUntil > now) {
    return `rate-limit cooldown (${Math.ceil((breaker.openUntil - now) / 1000)}s remaining)`;
  }
  return null;
}

function recordFailure(rateLimited: boolean): void {
  breaker.failures += 1;
  if (rateLimited || breaker.failures >= BREAKER_FAILURES) {
    breaker.openUntil = Date.now() + BREAKER_COOLDOWN_MS;
    breaker.failures = 0;
  }
}

async function loadHttp(): Promise<DebankHttp> {
  if (!httpPromise) {
    httpPromise = (async () => {
      const { Impit } = await import("impit");
      const impit = new Impit({ browser: "chrome", timeout: TIMEOUT_MS });
      return (url: string, init: { method: string; headers: Record<string, string> }) =>
        impit.fetch(url, { method: "GET", headers: init.headers, signal: currentAgentSignal() });
    })();
  }
  try {
    return await httpPromise;
  } catch (e: any) {
    breaker.unavailable = `impit failed to load: ${
      e instanceof Error ? e.message.split("\n")[0] : String(e)
    }`;
    throw new Error(`debank: ${breaker.unavailable}`);
  }
}

const accountHeader = JSON.stringify({
  random_at: Math.floor(Date.now() / 1000),
  random_id: randomUUID().replace(/-/g, ""),
  user_addr: null,
});
const nonces = new DebankNonce();

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`timeout after ${TIMEOUT_MS}ms`)),
      TIMEOUT_MS
    );
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (err) => {
        clearTimeout(t);
        reject(err);
      }
    );
  });
}

async function debankGet<T>(
  pathname: string,
  params: Record<string, string>
): Promise<T> {
  const reason = debankUnavailableReason();
  if (reason) throw new Error(`debank ${pathname}: ${reason}`);
  const http = await loadHttp();

  return runThrottled(async () => {
    const queuedReason = debankUnavailableReason();
    if (queuedReason) throw new Error(`debank ${pathname}: ${queuedReason}`);
    const query = encodeQuery(params);

    let res: { status: number; text(): Promise<string> };
    for (let attempt = 0; ; attempt += 1) {
      const nonce = nonces.next();
      const ts = Math.floor(Date.now() / 1000);
      const headers: Record<string, string> = {
        source: "web",
        account: accountHeader,
        "x-api-nonce": `n_${nonce}`,
        "x-api-sign": signDebankRequest(
          { method: "GET", pathname, query },
          { nonce, ts }
        ),
        "x-api-ts": String(ts),
        "x-api-ver": "v2",
      };

      try {
        res = await withTimeout(
          http(`${DEBANK_BASE}${pathname}${query ? `?${query}` : ""}`, {
            method: "GET",
            headers,
          })
        );
      } catch (e: any) {
        const wait = RETRY_BACKOFF_MS[attempt];
        if (wait !== undefined && attempt < 2) {
          await new Promise((r) => setTimeout(r, wait));
          continue;
        }
        recordFailure(false);
        throw new Error(
          `debank ${pathname}: ${e instanceof Error ? e.message : String(e)}`
        );
      }

      if (res.status !== 429 && res.status < 500) break;

      const wait = RETRY_BACKOFF_MS[attempt];
      if (wait === undefined) {
        recordFailure(res.status === 429);
        throw new Error(
          `debank ${pathname}: HTTP ${res.status} after ${attempt + 1} attempts`
        );
      }
      await res.text().catch(() => "");
      await new Promise((r) => setTimeout(r, wait));
    }

    let body: { error_code?: number | string; error_msg?: string; data?: T };
    try {
      body = JSON.parse(await res.text()) as typeof body;
    } catch {
      recordFailure(false);
      throw new Error(`debank ${pathname}: ${res.status} non-JSON response`);
    }

    if (res.status >= 400 || body?.error_code) {
      recordFailure(false);
      throw new Error(
        `debank ${pathname}: ${res.status} ${body?.error_code ?? ""} ${
          body?.error_msg ?? ""
        }`.trim()
      );
    }
    if (body?.data === undefined || body.data === null) {
      recordFailure(false);
      throw new Error(`debank ${pathname}: ${res.status} response without data`);
    }

    breaker.failures = 0;
    return body.data;
  });
}

// ── Portfolio Data Types & Normalization ─────────────────────────────────────

interface DebankToken {
  id: string;
  chain?: string;
  symbol?: string;
  optimized_symbol?: string | null;
  display_symbol?: string | null;
  logo_url?: string | null;
  amount?: number;
  price?: number | null;
  is_scam?: boolean;
  is_suspicious?: boolean;
  is_verified?: boolean | null;
  is_core?: boolean | null;
  is_wallet?: boolean | null;
}

interface DebankProject {
  id?: string;
  name?: string;
  chain?: string;
  logo_url?: string | null;
  portfolio_item_list?: Array<{
    name?: string;
    detail?: {
      supply_token_list?: DebankToken[];
      borrow_token_list?: DebankToken[];
      reward_token_list?: DebankToken[];
    };
    asset_token_list?: DebankToken[];
  }>;
}

export interface DebankPortfolioTokenRow {
  symbol: string;
  chain: string;
  chainName: string;
  chainColor: string;
  amount: number;
  priceUsd: number;
  valueUsd: number;
  logoUrl?: string;
}

export interface DebankDefiRow {
  protocol: string;
  positionType: string;
  chain: string;
  chainName: string;
  chainColor: string;
  tokensLabel: string;
  valueUsd: number;
}

export interface DebankPortfolioSnapshot {
  address: string;
  totalNetUsd: number;
  walletUsd: number;
  defiUsd: number;
  chainsActive: number;
  tokens: DebankPortfolioTokenRow[];
  defi: DebankDefiRow[];
}

function isDisplayableToken(t: DebankToken): boolean {
  if (t.is_scam || t.is_suspicious) return false;
  if (t.is_wallet === false) return false;
  if (t.is_verified === false && t.is_core !== true) return false;
  return true;
}

function usdOf(t: DebankToken): number {
  const v = Number(t.amount ?? 0) * Number(t.price ?? 0);
  return Number.isFinite(v) ? v : 0;
}

function chainMeta(chainIdStr: string) {
  const meta = DEBANK_CHAIN_LABELS[chainIdStr];
  if (meta) return meta;
  return {
    name: chainIdStr.toUpperCase(),
    color: "#64748B",
    chainId: 0,
  };
}

const portfolioCache = new Map<
  string,
  { expiresAt: number; snapshot: DebankPortfolioSnapshot }
>();

/**
 * Fetches live multichain wallet tokens + DeFi protocol positions for any EVM
 * address directly from DeBank (Setova pattern, retries built in, 90s cache).
 */
export async function fetchDebankPortfolio(
  address: string
): Promise<DebankPortfolioSnapshot> {
  const addr = address.toLowerCase();
  const cached = portfolioCache.get(addr);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.snapshot;
  }

  const used = await debankGet<{ chains?: string[] }>("/user/used_chains", {
    id: addr,
  });
  const projects = await debankGet<DebankProject[]>("/portfolio/project_list", {
    user_addr: addr,
  });

  // Prioritize known readable EVM chains (cap to top 10 to keep chat turns crisp)
  const rawChains = Array.isArray(used?.chains) ? used.chains : [];
  const prioritized = [
    ...rawChains.filter((c) => c in DEBANK_CHAIN_LABELS),
    ...rawChains.filter((c) => !(c in DEBANK_CHAIN_LABELS)),
  ].slice(0, 10);

  const tokenLists: DebankToken[] = [];
  for (const chain of prioritized) {
    const rows = await debankGet<DebankToken[]>("/token/balance_list", {
      user_addr: addr,
      chain,
    });
    if (Array.isArray(rows)) {
      for (const r of rows) {
        tokenLists.push({ ...r, chain });
      }
    }
  }

  const tokens: DebankPortfolioTokenRow[] = [];
  let walletUsd = 0;
  const activeChainSet = new Set<string>();

  for (const t of tokenLists) {
    if (!isDisplayableToken(t)) continue;
    const valueUsd = usdOf(t);
    if (valueUsd < 0.05) continue;
    const c = t.chain || "eth";
    const meta = chainMeta(c);
    activeChainSet.add(c);
    walletUsd += valueUsd;
    tokens.push({
      symbol: (t.display_symbol || t.optimized_symbol || t.symbol || "TOKEN").trim(),
      chain: c,
      chainName: meta.name,
      chainColor: meta.color,
      amount: Number(t.amount ?? 0),
      priceUsd: Number(t.price ?? 0),
      valueUsd,
      logoUrl: t.logo_url || undefined,
    });
  }
  tokens.sort((a, b) => b.valueUsd - a.valueUsd);

  const defi: DebankDefiRow[] = [];
  let defiUsd = 0;

  for (const p of Array.isArray(projects) ? projects : []) {
    const c = p.chain || "eth";
    const meta = chainMeta(c);
    const protocol = (p.name || p.id || "Protocol").trim();

    for (const item of p.portfolio_item_list ?? []) {
      const d = item.detail ?? {};
      const supply = d.supply_token_list ?? item.asset_token_list ?? [];
      const borrow = d.borrow_token_list ?? [];
      const rewards = d.reward_token_list ?? [];

      let net = 0;
      const symbols: string[] = [];

      for (const t of [...supply, ...rewards]) {
        if (t.is_scam || t.is_suspicious) continue;
        const v = usdOf(t);
        net += v;
        const sym = (t.display_symbol || t.optimized_symbol || t.symbol || "").trim();
        if (sym && !symbols.includes(sym)) symbols.push(sym);
      }
      for (const t of borrow) {
        if (t.is_scam || t.is_suspicious) continue;
        net -= Math.abs(usdOf(t));
      }

      if (Math.abs(net) < 0.05) continue;
      activeChainSet.add(c);
      defiUsd += net;
      defi.push({
        protocol,
        positionType: (item.name || "Position").trim(),
        chain: c,
        chainName: meta.name,
        chainColor: meta.color,
        tokensLabel: symbols.slice(0, 3).join(" / ") || protocol,
        valueUsd: net,
      });
    }
  }
  defi.sort((a, b) => Math.abs(b.valueUsd) - Math.abs(a.valueUsd));

  const snapshot: DebankPortfolioSnapshot = {
    address: addr,
    totalNetUsd: walletUsd + defiUsd,
    walletUsd,
    defiUsd,
    chainsActive: activeChainSet.size,
    tokens: tokens.slice(0, 20),
    defi: defi.slice(0, 12),
  };

  portfolioCache.set(addr, {
    expiresAt: Date.now() + PORTFOLIO_CACHE_TTL_MS,
    snapshot,
  });

  return snapshot;
}
