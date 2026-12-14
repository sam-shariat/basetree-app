/**
 * Shared NFT spam detection & canonical Base/ENS allowlist.
 *
 * Alchemy's `excludeFilters[]=SPAM` query parameter rejects free-tier keys with HTTP 403,
 * AND Alchemy periodically misclassifies official Basenames (`0x03c4...`) as `isSpam: true`.
 * Filtering locally lets us work reliably on any Alchemy tier while preserving genuine names
 * and removing airdrop phishing tokens from both AI tool results and NFT pickers.
 */

export const CANONICAL_NFT_ALLOWLIST = new Set<string>([
  "0x03c4738ee98ae44591e1a4a4f3cab6641d95dd9a", // Base Mainnet BaseRegistrar (Basenames)
  "0x55f9099e2a0f92c1c8d703bc0d12cbae134f5f46", // Base Sepolia BaseRegistrar
  "0x57f1887a8bf19b14fc0df6fd9b2acc9af147ea85", // ENS Mainnet BaseRegistrar
  "0xd4416b13d2b3a9abae7acd5d6c2bbdbe25686401", // ENS NameWrapper
  "0x000000000022d473030f116ddee9f6b43ac78ba3", // Permit2 / attestations safety
  "0x4c298f3274d44d8f28917d011e8be2917b544c95", // Coinbase Onchain Summer
]);

const SCAM_URL_RE = /(?:t\.ly|t\.me|bit\.ly|tinyurl\.com|cutt\.ly|shorturl\.at)\//i;
const SCAM_DOMAIN_AMOUNT_RE = /\b\d+[\d.,]*\s*\$\s*(?:drop|win|airdrop|jup|pepe|shib|brett|eth|usdc)\b|\.(?:pro|cfd|top|vip)\s*-\s*\d+/i;
const SCAM_CLAIM_RE = /\b(claim\s*(?:your|free|now|reward|rewards|airdrop|drop|bonus|tokens?)|airdrop\s*voucher|shiba\s*voucher|reward\s*pool|wlfi\s*#\d+\s*nft\s*pass|\$\s*(?:pepe|brett|wlfi|jup)\s*airdrop)\b/i;
const FAKE_SEED_RE = /^#?\s*\[\s*(?:[a-z]+\s+){10,}[a-z]+\s*\]$/i;

function extractContractAddress(raw: any): string {
  const addr =
    (typeof raw?.contract === "string" ? raw.contract : raw?.contract?.address) ||
    raw?.contractAddress ||
    "";
  return String(addr).trim().toLowerCase();
}

export function isAllowlistedNftContract(contractAddress?: string | null): boolean {
  if (!contractAddress) return false;
  return CANONICAL_NFT_ALLOWLIST.has(contractAddress.trim().toLowerCase());
}

export function isSpamNftRecord(raw: any): boolean {
  if (!raw || typeof raw !== "object") return true;

  const contractAddress = extractContractAddress(raw);
  if (isAllowlistedNftContract(contractAddress)) {
    return false;
  }

  if (raw?.contract?.isSpam === true || raw?.isSpam === true) {
    return true;
  }

  if (
    Array.isArray(raw?.contract?.spamClassifications) &&
    raw.contract.spamClassifications.length > 0
  ) {
    return true;
  }

  const name = String(raw?.name || raw?.raw?.metadata?.name || "").trim();
  const collection = String(
    raw?.contract?.openSeaMetadata?.collectionName ||
      raw?.contract?.name ||
      raw?.collection ||
      ""
  ).trim();
  const combined = `${name} ${collection}`.trim();

  if (!combined) return false;
  if (SCAM_URL_RE.test(combined)) return true;
  if (SCAM_DOMAIN_AMOUNT_RE.test(combined)) return true;
  if (SCAM_CLAIM_RE.test(combined)) return true;
  if (FAKE_SEED_RE.test(name) || FAKE_SEED_RE.test(collection)) return true;
  if (/^https?:\/\//i.test(name) && !name.endsWith(".base.eth") && !name.endsWith(".eth")) {
    return true;
  }

  return false;
}

export function filterLegitimateNfts<T>(items: readonly T[]): {
  items: T[];
  filteredSpamCount: number;
} {
  const kept: T[] = [];
  let filteredSpamCount = 0;

  for (const item of items) {
    if (isSpamNftRecord(item)) {
      filteredSpamCount++;
    } else {
      kept.push(item);
    }
  }

  return { items: kept, filteredSpamCount };
}
