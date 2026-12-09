import { useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import { useSetAtom } from "jotai";
import {
  connectedAccountAtom,
  isConnectedAtom,
  primaryNameAtom,
} from "core/atoms";

/**
 * Always-mounted passive wallet state bridge inside _app.tsx.
 *
 * IMPORTANT: Never call `reconnect()` manually here — `WagmiProvider` already
 * handles silent `reconnectOnMount`. Calling `reconnect()` a second time outside
 * a user click gesture causes Base Account / Coinbase Smart Wallet to attempt to
 * open a popup window on every refresh.
 */
export default function WalletStateSync() {
  const { address, isConnected, isConnecting, isReconnecting } = useAccount();
  const setIsConnected = useSetAtom(isConnectedAtom);
  const setConnectedAccount = useSetAtom(connectedAccountAtom);
  const setPrimaryName = useSetAtom(primaryNameAtom);
  const prevAddressRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (isConnecting || isReconnecting) return;

    if (isConnected && address) {
      setIsConnected(true);
      setConnectedAccount(address);
      if (prevAddressRef.current && prevAddressRef.current !== address) {
        setPrimaryName("");
      }
      prevAddressRef.current = address;
    } else {
      setIsConnected(false);
      setConnectedAccount("");
      setPrimaryName("");
      prevAddressRef.current = undefined;
    }
  }, [
    isConnected,
    isConnecting,
    isReconnecting,
    address,
    setIsConnected,
    setConnectedAccount,
    setPrimaryName,
  ]);

  return null;
}
