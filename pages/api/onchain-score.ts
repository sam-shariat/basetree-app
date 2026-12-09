import type { NextApiRequest, NextApiResponse } from "next";

type RawTx = {
  timeStamp: string;
  from: string;
  to: string;
  functionName?: string;
  input: string;
  hash: string;
};

const ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

async function fetchEtherscanV2(
  chainId: number,
  address: string,
  action: "txlist" | "txlistinternal",
  apiKey: string
): Promise<RawTx[]> {
  if (!apiKey) return [];
  const url = `https://api.etherscan.io/v2/api?chainid=${chainId}&module=account&action=${action}&address=${address}&startblock=0&endblock=99999999&sort=asc&apikey=${apiKey}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return [];
    const data = (await response.json()) as {
      status?: string;
      result?: RawTx[] | string;
    };
    if (data.status === "1" && Array.isArray(data.result)) {
      return data.result;
    }
    return [];
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const address = String(req.query.address || "").trim();
  if (!ADDRESS_REGEX.test(address)) {
    return res.status(400).json({ error: "Invalid EVM address" });
  }

  const ethKey =
    process.env.ETHERSCAN_API_KEY ||
    process.env.NEXT_PUBLIC_ETHERSCAN_API_KEY ||
    "";
  const baseKey =
    process.env.BASESCAN_API_KEY ||
    process.env.NEXT_PUBLIC_BASESCAN_API_KEY ||
    ethKey;

  const [
    ethereumTransactions,
    baseTransactions,
    baseInternalTransactions,
    sepoliaTransactions,
  ] = await Promise.all([
    fetchEtherscanV2(1, address, "txlist", ethKey),
    fetchEtherscanV2(8453, address, "txlist", baseKey),
    fetchEtherscanV2(8453, address, "txlistinternal", baseKey),
    fetchEtherscanV2(84532, address, "txlistinternal", baseKey),
  ]);

  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=600"
  );
  return res.status(200).json({
    ethereumTransactions,
    baseTransactions,
    baseInternalTransactions,
    sepoliaTransactions,
  });
}
