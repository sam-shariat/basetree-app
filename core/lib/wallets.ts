export interface ReceivingWalletsMap {
  evm?: string;
  solana?: string;
  bitcoin?: string;
}

const EVM_RE = /^0x[a-fA-F0-9]{40}$/;
// Base58 Solana public key (32-44 chars, excludes 0, O, I, l)
const SOLANA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
// Bitcoin Bech32 (bc1...), P2PKH (1...), or P2SH (3...)
const BTC_RE = /^(bc1[a-z0-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/;

export function isValidEvmAddress(addr?: string): boolean {
  return Boolean(typeof addr === "string" && EVM_RE.test(addr.trim()));
}

export function isValidSolanaAddress(addr?: string): boolean {
  return Boolean(typeof addr === "string" && SOLANA_RE.test(addr.trim()));
}

export function isValidBitcoinAddress(addr?: string): boolean {
  return Boolean(typeof addr === "string" && BTC_RE.test(addr.trim()));
}

export function parseReceivingWalletsRecord(
  raw: string | Record<string, string> | null | undefined
): ReceivingWalletsMap {
  const out: ReceivingWalletsMap = {};
  if (!raw) return out;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") obj = parsed;
    } catch {
      return out;
    }
  } else if (typeof raw === "object") {
    obj = raw;
  }
  if (!obj) return out;

  const evm = String(obj.evm || obj.eth || obj.base || "").trim();
  const sol = String(obj.solana || obj.sol || "").trim();
  const btc = String(obj.bitcoin || obj.btc || "").trim();

  if (evm) out.evm = evm;
  if (sol) out.solana = sol;
  if (btc) out.bitcoin = btc;
  return out;
}

export function walletsObjectToReceivingMap(
  wallets:
    | Record<string, string>
    | Array<{ key: string; value?: string }>
    | undefined
    | null
): ReceivingWalletsMap {
  const out: ReceivingWalletsMap = {};
  if (!wallets) return out;

  const entries: Array<[string, string]> = Array.isArray(wallets)
    ? wallets.map((w) => [String(w.key || "").toLowerCase(), String(w.value || "").trim()])
    : Object.entries(wallets).map(([k, v]) => [k.toLowerCase(), String(v || "").trim()]);

  for (const [k, v] of entries) {
    if (!v) continue;
    if ((k === "evm" || k === "eth" || k === "ethereum" || k === "base") && !out.evm) {
      out.evm = v;
    } else if ((k === "solana" || k === "sol") && !out.solana) {
      out.solana = v;
    } else if ((k === "bitcoin" || k === "btc") && !out.bitcoin) {
      out.bitcoin = v;
    }
  }
  return out;
}

export function serializeReceivingWallets(map: ReceivingWalletsMap): string {
  const clean: ReceivingWalletsMap = {};
  if (map.evm?.trim()) clean.evm = map.evm.trim();
  if (map.solana?.trim()) clean.solana = map.solana.trim();
  if (map.bitcoin?.trim()) clean.bitcoin = map.bitcoin.trim();
  return JSON.stringify(clean);
}
