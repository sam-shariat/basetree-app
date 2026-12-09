import { Attribution } from "ox/erc8021";
import type { Hex } from "viem";

/**
 * Base Builder Code (ERC-8021) registered on base.dev.
 * Automatically appended as an ERC-8021 data suffix to all BaseTree on-chain writes.
 */
export const BASE_BUILDER_CODE =
  process.env.NEXT_PUBLIC_BASE_BUILDER_CODE?.trim() || "bc_5fe0nhow";

export const BASE_BUILDER_DATA_SUFFIX: Hex = Attribution.toDataSuffix({
  codes: [BASE_BUILDER_CODE],
}) as Hex;

/**
 * EIP-5792 wallet_sendCalls capabilities payload for smart wallets (e.g. Coinbase Smart Wallet).
 */
export const BASE_BUILDER_CAPABILITIES = {
  dataSuffix: {
    value: BASE_BUILDER_DATA_SUFFIX,
    optional: true,
  },
} as const;
