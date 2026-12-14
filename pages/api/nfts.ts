import type { NextApiRequest, NextApiResponse } from "next";
import { filterLegitimateNfts } from "@/core/lib/nfts/spamFilter";

const ALCHEMY_HOSTS: Record<string, string> = {
  base: "base-mainnet.g.alchemy.com",
  ethereum: "eth-mainnet.g.alchemy.com",
  eth: "eth-mainnet.g.alchemy.com",
  polygon: "polygon-mainnet.g.alchemy.com",
  matic: "polygon-mainnet.g.alchemy.com",
  arbitrum: "arb-mainnet.g.alchemy.com",
  optimism: "opt-mainnet.g.alchemy.com",
};

const ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

function normalizeNft(nft: any, network: string) {
  const imageUrl =
    nft?.image?.cachedUrl ||
    nft?.image?.thumbnailUrl ||
    nft?.image?.pngUrl ||
    nft?.image?.originalUrl ||
    nft?.raw?.metadata?.image ||
    "";

  const displayImage =
    nft?.image?.thumbnailUrl || nft?.image?.cachedUrl || imageUrl;

  return {
    name: nft?.name || nft?.raw?.metadata?.name || `#${nft?.tokenId || ""}`,
    identifier: String(nft?.tokenId || ""),
    description: nft?.description || nft?.raw?.metadata?.description || "",
    contract: nft?.contract?.address || "",
    network,
    metadata_url: nft?.tokenUri || "",
    image_url: imageUrl,
    display_image_url: displayImage,
    content_type: nft?.image?.contentType || "",
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const alchemyKey =
    process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API || "";
  if (!alchemyKey) {
    return res.status(503).json({ nfts: [], error: "Alchemy API key missing" });
  }

  const chainParam = String(req.query.chain || "base").toLowerCase();
  const host = ALCHEMY_HOSTS[chainParam] || ALCHEMY_HOSTS.base;
  const mode = String(req.query.mode || "owner").toLowerCase();
  const address = String(req.query.address || "").trim();

  if (!ADDRESS_REGEX.test(address)) {
    return res.status(400).json({ nfts: [], error: "Invalid EVM address" });
  }

  const includeSpam = req.query.includeSpam === "1";

  const url =
    mode === "collection"
      ? `https://${host}/nft/v3/${alchemyKey}/getNFTsForContract?contractAddress=${address}&withMetadata=true&limit=60`
      : `https://${host}/nft/v3/${alchemyKey}/getNFTsForOwner?owner=${address}&withMetadata=true&pageSize=60`;

  try {
    const upstream = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      return res
        .status(upstream.status)
        .json({ nfts: [], error: `NFT service returned HTTP ${upstream.status}` });
    }
    const body = await upstream.json();
    const rawList = Array.isArray(body?.ownedNfts)
      ? body.ownedNfts
      : Array.isArray(body?.nfts)
      ? body.nfts
      : [];

    const filtered = includeSpam
      ? { items: rawList, filteredSpamCount: 0 }
      : filterLegitimateNfts(rawList);

    const nfts = filtered.items
      .map((item: any) => normalizeNft(item, chainParam))
      .filter((item: any) => Boolean(item.display_image_url || item.image_url));

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=120, stale-while-revalidate=300"
    );
    return res.status(200).json({ nfts, filteredSpamCount: filtered.filteredSpamCount });
  } catch (err: any) {
    return res
      .status(502)
      .json({ nfts: [], error: err?.message || "Failed to fetch NFTs" });
  }
}
