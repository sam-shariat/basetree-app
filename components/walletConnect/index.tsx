import ConnectWalletButton from "./ConnectButton";
import { createPublicClient, fallback, http } from "viem";
import { base, baseSepolia } from "viem/chains";
import { addEnsContracts, createEnsPublicClient } from "@base-tree/js";

const alchemyApiKey = process.env.NEXT_PUBLIC_ALCHEMY_API;

const baseMainnetRpcUrl = alchemyApiKey
  ? `https://base-mainnet.g.alchemy.com/v2/${alchemyApiKey}`
  : "https://mainnet.base.org";

const baseSepoliaRpcUrl = alchemyApiKey
  ? `https://base-sepolia.g.alchemy.com/v2/${alchemyApiKey}`
  : "https://sepolia.base.org";

const baseMainnetTransport = alchemyApiKey
  ? fallback([
      http(baseMainnetRpcUrl, {
        batch: true,
      }),
      http("https://mainnet.base.org"),
    ])
  : http("https://mainnet.base.org");

const baseSepoliaTransport = alchemyApiKey
  ? fallback([
      http(baseSepoliaRpcUrl, {
        batch: true,
      }),
      http("https://sepolia.base.org"),
    ])
  : http("https://sepolia.base.org");

const viemClient = createEnsPublicClient({
  chain: addEnsContracts(baseSepolia),
  transport: baseSepoliaTransport,
});

const sepoliaViemClient = createPublicClient({
  chain: baseSepolia,
  batch: { multicall: true },
  transport: baseSepoliaTransport,
});

const mainViemClient = createPublicClient({
  chain: base,
  batch: { multicall: true },
  transport: baseMainnetTransport,
});

export { ConnectWalletButton, viemClient, sepoliaViemClient, mainViemClient };
