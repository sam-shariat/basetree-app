import { keccak256, namehash, toBytes, zeroAddress } from "viem";
import { normalize } from "viem/ens";
import { mainViemClient } from "./viemClients";
import { main_addresses } from "@/core/utils/contractAddresses";
import { MAIN_TLD } from "@/core/utils/constants";

const ENS_REGISTRY_ABI = [
  {
    name: "owner",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "node", type: "bytes32" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    name: "resolver",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "node", type: "bytes32" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    name: "isApprovedForAll",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "operator", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

const RESOLVER_CACHE_TTL_MS = 60_000;
const resolverCache = new Map<
  string,
  { resolver: `0x${string}`; expiresAt: number }
>();

const BASE_REGISTRAR_ABI = [
  {
    name: "ownerOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
] as const;

const L2_RESOLVER_ABI = [
  {
    name: "text",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "node", type: "bytes32" },
      { name: "key", type: "string" },
    ],
    outputs: [{ name: "", type: "string" }],
  },
  {
    name: "addr",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "node", type: "bytes32" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    name: "isApprovedFor",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "node", type: "bytes32" },
      { name: "delegate", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

function safeNamehash(domainName: string): `0x${string}` | null {
  try {
    if (!domainName) return null;
    return namehash(normalize(domainName.toLowerCase()));
  } catch {
    return null;
  }
}

/**
 * Resolves the active Base L2Resolver registered for `domainName` in Base's ENSRegistry.
 * Newer Basenames use UpgradeableL2Resolver (0x426fA0...) while legacy Basenames use 0xC6d566...
 */
export async function getBasenameResolver(
  domainName: string,
  client: typeof mainViemClient = mainViemClient,
  options: { forceRefresh?: boolean; strict?: boolean } = {},
): Promise<`0x${string}`> {
  const fallback = main_addresses.PublicResolver as `0x${string}`;
  const key = domainName.trim().toLowerCase();
  const cached = resolverCache.get(key);
  if (!options.forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.resolver;
  }

  const node = safeNamehash(domainName);
  if (!node) {
    if (options.strict) throw new Error("Invalid Basename.");
    return fallback;
  }

  try {
    const active = await client.readContract({
      address: main_addresses.ENSRegistry as `0x${string}`,
      abi: ENS_REGISTRY_ABI,
      functionName: "resolver",
      args: [node],
    });
    const resolved =
      active && active !== zeroAddress
        ? (active as `0x${string}`)
        : fallback;
    resolverCache.set(key, {
      resolver: resolved,
      expiresAt: Date.now() + RESOLVER_CACHE_TTL_MS,
    });
    return resolved;
  } catch {
    if (options.strict) throw new Error("Could not read this page's resolver. Check your connection and reload the page.");
    return fallback;
  }
}

/**
 * Reads a text record directly from Base's L2Resolver (`text(bytes32,string)`).
 * Automatically checks the domain's active ENSRegistry resolver (e.g. UpgradeableL2Resolver
 * for newly minted Basenames) and falls back to the legacy PublicResolver for migrated names.
 * Avoids viem v2.58+ `getEnsText` calling `resolveWithGateways` (ENSIP-16).
 */
export async function getBasenameText(
  domainName: string,
  key: string,
  resolverAddress: `0x${string}` = main_addresses.PublicResolver as `0x${string}`,
  client: typeof mainViemClient = mainViemClient
): Promise<string | null> {
  const node = safeNamehash(domainName);
  if (!node) return null;

  const isDefaultMainnetResolver =
    resolverAddress.toLowerCase() === main_addresses.PublicResolver.toLowerCase() &&
    client === mainViemClient;
  const primaryResolver = isDefaultMainnetResolver
    ? await getBasenameResolver(domainName, client)
    : resolverAddress;

  try {
    const value = await client.readContract({
      address: primaryResolver,
      abi: L2_RESOLVER_ABI,
      functionName: "text",
      args: [node, key],
    });
    if (value && value.length > 0) return value;
  } catch {
    // Fall through to legacy fallback if applicable
  }

  if (
    isDefaultMainnetResolver &&
    primaryResolver.toLowerCase() !== main_addresses.PublicResolver.toLowerCase()
  ) {
    try {
      const legacyVal = await client.readContract({
        address: main_addresses.PublicResolver as `0x${string}`,
        abi: L2_RESOLVER_ABI,
        functionName: "text",
        args: [node, key],
      });
      return legacyVal && legacyVal.length > 0 ? legacyVal : null;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Reads the resolved ETH address directly from Base's active L2Resolver (`addr(bytes32)`),
 * with legacy PublicResolver fallback if unset on the active resolver.
 */
export async function getBasenameAddress(
  domainName: string,
  resolverAddress: `0x${string}` = main_addresses.PublicResolver as `0x${string}`,
  client: typeof mainViemClient = mainViemClient
): Promise<`0x${string}` | null> {
  const node = safeNamehash(domainName);
  if (!node) return null;

  const isDefaultMainnetResolver =
    resolverAddress.toLowerCase() === main_addresses.PublicResolver.toLowerCase() &&
    client === mainViemClient;
  const primaryResolver = isDefaultMainnetResolver
    ? await getBasenameResolver(domainName, client)
    : resolverAddress;

  try {
    const address = await client.readContract({
      address: primaryResolver,
      abi: L2_RESOLVER_ABI,
      functionName: "addr",
      args: [node],
    });
    if (address && address !== zeroAddress) return address;
  } catch {
    // Fall through to legacy fallback
  }

  if (
    isDefaultMainnetResolver &&
    primaryResolver.toLowerCase() !== main_addresses.PublicResolver.toLowerCase()
  ) {
    try {
      const legacyAddr = await client.readContract({
        address: main_addresses.PublicResolver as `0x${string}`,
        abi: L2_RESOLVER_ABI,
        functionName: "addr",
        args: [node],
      });
      return legacyAddr && legacyAddr !== zeroAddress ? legacyAddr : null;
    } catch {
      return null;
    }
  }

  return null;
}

export interface BasenameOwnership {
  registryOwner: string | null;
  nftOwner: string | null;
  resolvedAddress: string | null;
  canManage: boolean;
}

export async function getBasenameOwnership(
  domainName: string,
  accountAddress?: string
): Promise<BasenameOwnership> {
  const normalized = normalize(domainName.toLowerCase());
  const node = namehash(normalized);

  const label = normalized.endsWith(`.${MAIN_TLD}`)
    ? normalized.slice(0, -`.${MAIN_TLD}`.length)
    : null;
  const isDirectSubname = Boolean(label && !label.includes("."));

  const [registryOwnerRaw, nftOwnerRaw, resolvedAddressRaw] = await Promise.all([
    mainViemClient
      .readContract({
        address: main_addresses.ENSRegistry as `0x${string}`,
        abi: ENS_REGISTRY_ABI,
        functionName: "owner",
        args: [node],
      })
      .catch(() => null),
    isDirectSubname && label
      ? mainViemClient
          .readContract({
            address: main_addresses.BaseRegistrar as `0x${string}`,
            abi: BASE_REGISTRAR_ABI,
            functionName: "ownerOf",
            args: [BigInt(keccak256(toBytes(label)))],
          })
          .catch(() => null)
      : Promise.resolve(null),
    getBasenameAddress(
      normalized,
      main_addresses.PublicResolver as `0x${string}`
    ),
  ]);

  const registryOwner =
    registryOwnerRaw && registryOwnerRaw !== zeroAddress
      ? registryOwnerRaw
      : null;
  const nftOwner =
    nftOwnerRaw && nftOwnerRaw !== zeroAddress ? nftOwnerRaw : null;
  const resolvedAddress =
    resolvedAddressRaw && resolvedAddressRaw !== zeroAddress
      ? resolvedAddressRaw
      : null;

  const activeResolver = await getBasenameResolver(normalized);

  let canManage = false;
  if (accountAddress) {
    const accountLower = accountAddress.toLowerCase();
    if (
      registryOwner?.toLowerCase() === accountLower ||
      nftOwner?.toLowerCase() === accountLower
    ) {
      canManage = true;
    } else if (registryOwner) {
      const [approvedForAll, approvedForNode] = await Promise.all([
        mainViemClient
          .readContract({
            address: main_addresses.ENSRegistry as `0x${string}`,
            abi: ENS_REGISTRY_ABI,
            functionName: "isApprovedForAll",
            args: [
              registryOwner as `0x${string}`,
              accountAddress as `0x${string}`,
            ],
          })
          .catch(() => false),
        mainViemClient
          .readContract({
            address: activeResolver,
            abi: L2_RESOLVER_ABI,
            functionName: "isApprovedFor",
            args: [
              registryOwner as `0x${string}`,
              node,
              accountAddress as `0x${string}`,
            ],
          })
          .catch(() => false),
      ]);
      canManage = Boolean(approvedForAll || approvedForNode);
    }
  }

  return { registryOwner, nftOwner, resolvedAddress, canManage };
}
