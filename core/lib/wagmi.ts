import { fallback, http } from "viem";
import { createConfig, createStorage, noopStorage } from "wagmi";
import type { CreateConnectorFn } from "wagmi";
import { coinbaseWallet, injected, walletConnect } from "wagmi/connectors";
import { SITE_LOGO_URL_PNG } from "core/utils/constants";
import {
  arbitrum,
  base,
  baseSepolia,
  mainnet,
  optimism,
  polygon,
} from "wagmi/chains";

const alchemyApiKey = process.env.NEXT_PUBLIC_ALCHEMY_API;

function makeTransport(alchemyHost: string, publicRpc: string) {
  if (!alchemyApiKey) {
    return http(publicRpc);
  }
  return fallback([
    http(`https://${alchemyHost}.g.alchemy.com/v2/${alchemyApiKey}`, {
      batch: true,
    }),
    http(publicRpc),
  ]);
}

export const SUPPORTED_CHAINS = [
  base,
  mainnet,
  arbitrum,
  optimism,
  polygon,
  baseSepolia,
] as const;

/**
 * Clean up any legacy RainbowKit `baseAccount` connector state from localStorage
 * so passive reconnect never attempts to open the old Base Account popup window.
 */
if (typeof window !== "undefined") {
  try {
    const recent = window.localStorage.getItem("wagmi.recentConnectorId");
    if (recent && /baseAccount|app\.base\.account/i.test(recent)) {
      window.localStorage.removeItem("wagmi.recentConnectorId");
    }
    const storeRaw = window.localStorage.getItem("wagmi.store");
    if (storeRaw && /baseAccount|app\.base\.account/i.test(storeRaw)) {
      window.localStorage.removeItem("wagmi.store");
    }
  } catch {
    // ignore storage access errors
  }
}

/**
 * Wraps wagmi connectors so passive `reconnect()` on page load NEVER calls
 * `eth_requestAccounts` or `wallet_connect` (which trigger browser popups).
 * Instead, it silently reads cached accounts via `getAccounts()` + `getChainId()`.
 */
function withSilentReconnect(connectorFn: CreateConnectorFn): CreateConnectorFn {
  return (config) => {
    const connector = connectorFn(config);
    const originalConnect = connector.connect.bind(connector);
    let listenersAttached = false;

    return {
      ...connector,
      async connect(parameters) {
        if (parameters?.isReconnecting) {
          const accounts = await connector.getAccounts().catch(() => []);
          if (!accounts || accounts.length === 0) {
            throw new Error("Silent reconnect skipped: no authorized accounts");
          }
          const chainId = await connector.getChainId().catch(() => base.id);
          if (!listenersAttached) {
            const provider: any = await connector
              .getProvider?.()
              .catch(() => null);
            if (provider?.on) {
              if (typeof connector.onAccountsChanged === "function") {
                provider.on(
                  "accountsChanged",
                  connector.onAccountsChanged.bind(connector)
                );
              }
              if (typeof connector.onChainChanged === "function") {
                provider.on(
                  "chainChanged",
                  connector.onChainChanged.bind(connector)
                );
              }
              if (typeof connector.onDisconnect === "function") {
                provider.on(
                  "disconnect",
                  connector.onDisconnect.bind(connector)
                );
              }
              listenersAttached = true;
            }
          }
          return {
            accounts: parameters.withCapabilities
              ? accounts.map((address: any) =>
                  typeof address === "string"
                    ? { address, capabilities: {} }
                    : address
                )
              : accounts,
            chainId,
          } as any;
        }
        return originalConnect(parameters);
      },
    };
  };
}

const wcProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim();
const hasRealWcProjectId =
  Boolean(wcProjectId) && wcProjectId !== "basetree000000000000000000000000";

const rawConnectors: CreateConnectorFn[] = [
  coinbaseWallet({
    appName: "BaseTree",
    appLogoUrl: SITE_LOGO_URL_PNG,
    preference: "all",
    version: "4",
  }),
  injected({ shimDisconnect: true }),
  ...(hasRealWcProjectId && wcProjectId
    ? [
        walletConnect({
          projectId: wcProjectId,
          showQrModal: true,
        }),
      ]
    : []),
];

const connectors = rawConnectors.map(withSilentReconnect);

export const wagmiConfig = createConfig({
  connectors,
  chains: SUPPORTED_CHAINS,
  multiInjectedProviderDiscovery: true,
  ssr: true,
  storage: createStorage({
    storage:
      typeof window !== "undefined" ? window.localStorage : noopStorage,
  }),
  transports: {
    [base.id]: makeTransport("base-mainnet", "https://mainnet.base.org"),
    [mainnet.id]: makeTransport("eth-mainnet", "https://eth.llamarpc.com"),
    [arbitrum.id]: makeTransport("arb-mainnet", "https://arb1.arbitrum.io/rpc"),
    [optimism.id]: makeTransport(
      "opt-mainnet",
      "https://mainnet.optimism.io"
    ),
    [polygon.id]: makeTransport("polygon-mainnet", "https://polygon-rpc.com"),
    [baseSepolia.id]: makeTransport("base-sepolia", "https://sepolia.base.org"),
  },
});
