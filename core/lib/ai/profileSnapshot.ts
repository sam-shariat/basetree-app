import { readPublicIpfs } from "./blockKnowledge";
import { normalize } from "viem/ens";
import {
  getBasenameAddress,
  getBasenameOwnership,
  getBasenameText,
} from "@/core/lib/ens";
import { main_addresses } from "@/core/utils/contractAddresses";
import {
  DEFAULT_BASETREE_RECORDS,
  DEFAULT_RECORDS,
  DEFAULT_SOCIAL_RECORDS,
  MAIN_TLD,
  getSocialTitle,
} from "@/core/utils/constants";
import { BasenameAiConfig, normalizeAiConfig } from "./config";
import type { ResolvedProfileSnapshot } from "./tools/types";
import { parseReceivingWalletsRecord } from "@/core/lib/wallets";

interface CachedSnapshot {
  expiresAt: number;
  snapshot: ResolvedProfileSnapshot;
}

const PROFILE_CACHE_TTL_MS = 60_000;
const profileCache = new Map<string, CachedSnapshot>();

export function normalizeBasenameInput(rawName: string): string {
  const cleaned = rawName.trim().toLowerCase();
  return cleaned.includes(".")
    ? normalize(cleaned)
    : normalize(`${cleaned}.${MAIN_TLD}`);
}

async function fetchIpfsJson(ipfsUri: string): Promise<any | null> {
  return readPublicIpfs(ipfsUri, 1024 * 1024);
}

export async function loadProfileSnapshot(
  rawName: string,
  forceRefresh = false
): Promise<ResolvedProfileSnapshot> {
  const domainName = normalizeBasenameInput(rawName);

  const cached = profileCache.get(domainName);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.snapshot;
  }

  const resolver = main_addresses.PublicResolver as `0x${string}`;

  const [customSocialKeysRaw, resolvedAddr, ownership] = await Promise.all([
    getBasenameText(domainName, "xyz.basetree.socials", resolver),
    getBasenameAddress(domainName, resolver),
    getBasenameOwnership(domainName).catch(() => null),
  ]);

  const socialKeys = customSocialKeysRaw
    ? customSocialKeysRaw
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
    : DEFAULT_SOCIAL_RECORDS;

  const allKeys = Array.from(
    new Set([
      ...DEFAULT_RECORDS,
      ...DEFAULT_BASETREE_RECORDS,
      "xyz.basetree.ai",
      "xyz.basetree.wallets",
      ...socialKeys,
    ])
  );

  const records = await Promise.all(
    allKeys.map(async (key) => ({
      key,
      value: await getBasenameText(domainName, key, resolver),
    }))
  );

  const recordMap = new Map<string, string>();
  const socials: Record<string, string> = {};

  for (const { key, value } of records) {
    if (!value) continue;
    recordMap.set(key, value);
    if (getSocialTitle(key) !== undefined) {
      socials[key] = value;
    }
  }

  let links: ResolvedProfileSnapshot["links"] = [];
  const rawLinks = recordMap.get("xyz.basetree.links");
  if (rawLinks) {
    if (rawLinks.startsWith("ipfs://")) {
      const data = await fetchIpfsJson(rawLinks);
      if (Array.isArray(data)) links = data;
    } else {
      try {
        const parsed = JSON.parse(rawLinks);
        if (Array.isArray(parsed)) links = parsed;
      } catch {
        // ignore malformed JSON
      }
    }
  }

  for (const urlKey of ["url", "url2", "url3"]) {
    const val = recordMap.get(urlKey);
    if (val) {
      links.push({ type: "website", title: urlKey, url: val });
    }
  }

  let aiConfig: BasenameAiConfig = normalizeAiConfig(null);
  const rawAi = recordMap.get("xyz.basetree.ai");
  if (rawAi) {
    if (rawAi.startsWith("ipfs://")) {
      const data = await fetchIpfsJson(rawAi);
      aiConfig = normalizeAiConfig(data);
    } else {
      try {
        aiConfig = normalizeAiConfig(JSON.parse(rawAi));
      } catch {
        // fallback to default
      }
    }
  }

  const wallets = parseReceivingWalletsRecord(
    recordMap.get("xyz.basetree.wallets")
  );
  if (!wallets.evm && (resolvedAddr || ownership?.registryOwner)) {
    wallets.evm = resolvedAddr || ownership?.registryOwner || undefined;
  }

  const snapshot: ResolvedProfileSnapshot = {
    domainName,
    displayName:
      recordMap.get("display") || domainName.replace(/\.base\.eth$/i, ""),
    subtitle: recordMap.get("location") || "",
    bio: recordMap.get("description") || "",
    skills: recordMap.get("keywords") || "",
    notice: recordMap.get("notice") || "",
    avatar: recordMap.get("avatar") || "",
    resolvedAddress: resolvedAddr,
    registryOwner: ownership?.registryOwner || ownership?.nftOwner || null,
    wallets,
    socials,
    links,
    aiConfig,
  };

  if (profileCache.size >= 100) profileCache.delete(profileCache.keys().next().value!);
  if (!forceRefresh) profileCache.set(domainName, {
    expiresAt: Date.now() + PROFILE_CACHE_TTL_MS,
    snapshot,
  });
  return snapshot;
}
