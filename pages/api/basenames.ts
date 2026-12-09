import type { NextApiRequest, NextApiResponse } from "next";
import { main_addresses } from "@/core/utils/contractAddresses";

const ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const owner = String(req.query.owner || "").trim();
  if (!ADDRESS_REGEX.test(owner)) {
    return res.status(400).json({ ownedNfts: [], error: "Invalid owner address" });
  }

  const alchemyKey =
    process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API || "";
  if (!alchemyKey) {
    return res
      .status(503)
      .json({ ownedNfts: [], error: "Alchemy API key is not configured" });
  }

  const url = `https://base-mainnet.g.alchemy.com/nft/v3/${alchemyKey}/getNFTsForOwner?contractAddresses[]=${main_addresses.BaseRegistrar}&owner=${owner}&withMetadata=true&pageSize=100`;

  try {
    const upstream = await fetch(url, {
      headers: { accept: "application/json" },
    });
    if (!upstream.ok) {
      return res
        .status(upstream.status)
        .json({ ownedNfts: [], error: `Alchemy returned ${upstream.status}` });
    }
    const data = await upstream.json();
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=180"
    );
    return res.status(200).json({ ownedNfts: data?.ownedNfts || [] });
  } catch (err: any) {
    return res
      .status(502)
      .json({ ownedNfts: [], error: err?.message || "Failed to load Basenames" });
  }
}
