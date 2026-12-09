import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Image,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Select,
  Spinner,
  Stack,
  Text,
  useToast,
} from "@chakra-ui/react";
import {
  RiCheckLine,
  RiCloseLine,
  RiExternalLinkLine,
  RiFileCopyLine,
  RiQrCodeLine,
  RiRestartLine,
  RiSearchLine,
  RiSwapLine,
  RiWallet3Line,
} from "react-icons/ri";
import BaseTreeQrCode from "components/BaseTreeQrCode";
import SwapToPayPanel from "./SwapToPayPanel";
import {
  useAccount,
  useBalance,
  usePublicClient,
  useReadContract,
  useSendTransaction,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { formatUnits, isAddress, parseEther, parseUnits } from "viem";
import { useAtomValue } from "jotai";
import { walletsArrayAtom } from "core/atoms";
import { ConnectWalletButton } from "components/walletConnect";
import { truncAddress } from "core/utils";
import { BASE_BUILDER_DATA_SUFFIX } from "core/lib/builderCode";
import {
  BTC_PRESETS,
  DEFAULT_PAYMENT_CHAIN_ID,
  ERC20_TRANSFER_ABI,
  NATIVE_PRESETS,
  PAYMENT_CHAINS,
  PaymentTokenOption,
  SOL_PRESETS,
  USDC_PRESETS,
  getDefaultUsdcToken,
  getNativeTokenOption,
  getPaymentChain,
  getQuickTokensForChain,
} from "core/lib/payments";
import {
  NATIVE_SOL_MINT,
  PINNED_TOKENS,
  SupportedTokenChainKey,
  TokenSearchResult,
  normalizeChainKey,
} from "core/lib/tokens/search";
import { walletsObjectToReceivingMap } from "core/lib/wallets";
import { ChainLogo, TokenLogo } from "components/TokenLogo";
import { Styles } from "types";

interface Props {
  mode: "donate" | "pay";
  recipient: string;
  recipientSolana?: string;
  recipientBitcoin?: string;
  recipientLabel?: string;
  successMessage?: string;
  style?: Styles;
}

type ActiveNetworkKey = SupportedTokenChainKey;

function isStableSymbol(sym: string): boolean {
  const s = sym.toUpperCase();
  return s === "USDC" || s === "USDT" || s === "DAI" || s === "USDbC" || s === "EURC";
}

function buildInitialToken(
  chainKey: ActiveNetworkKey,
  style?: Styles
): PaymentTokenOption {
  if (chainKey === "bitcoin") {
    return {
      symbol: "BTC",
      name: "Bitcoin",
      address: "native",
      decimals: 8,
      isNative: true,
    };
  }
  if (style?.defaultToken && style?.defaultTokenAddress) {
    return {
      symbol: style.defaultToken,
      name: style.defaultToken,
      address: style.defaultTokenAddress,
      decimals: style.defaultTokenDecimals ?? (style.defaultTokenIsNative ? 18 : 6),
      isNative: Boolean(style.defaultTokenIsNative),
    };
  }
  if (chainKey === "solana") {
    const pinned = PINNED_TOKENS.solana;
    const requested = (style?.defaultToken || "USDC").toUpperCase();
    const match =
      pinned.find((t) => t.symbol.toUpperCase() === requested) || pinned[0];
    return {
      symbol: match.symbol,
      name: match.name,
      address: match.address,
      decimals: match.decimals,
      isNative: match.isNative,
    };
  }

  const evmChain =
    PAYMENT_CHAINS.find((c) => c.chainKey === chainKey) ||
    getPaymentChain(style?.defaultChainId || DEFAULT_PAYMENT_CHAIN_ID);

  if (style?.defaultToken === "NATIVE" || style?.defaultToken === evmChain.nativeSymbol) {
    return getNativeTokenOption(evmChain.id);
  }
  if (style?.defaultToken) {
    const pinned = PINNED_TOKENS[evmChain.chainKey] || [];
    const match = pinned.find(
      (t) => t.symbol.toUpperCase() === style.defaultToken?.toUpperCase()
    );
    if (match) {
      return {
        symbol: match.symbol,
        name: match.name,
        address: match.address,
        decimals: match.decimals,
        isNative: match.isNative,
      };
    }
  }
  return getDefaultUsdcToken(evmChain.id);
}

export default function PaymentModalContent({
  mode,
  recipient,
  recipientSolana,
  recipientBitcoin,
  recipientLabel,
  successMessage,
  style,
}: Props) {
  const toast = useToast();
  const profileWalletsArray = useAtomValue(walletsArrayAtom);
  const profileWalletsMap = useMemo(
    () => walletsObjectToReceivingMap(profileWalletsArray),
    [profileWalletsArray]
  );

  const effectiveEvmRecipient = recipient || style?.eth || profileWalletsMap.evm || "";
  const effectiveSolanaRecipient =
    recipientSolana || style?.solana || profileWalletsMap.solana || "";
  const effectiveBitcoinRecipient =
    recipientBitcoin || style?.btc || profileWalletsMap.bitcoin || "";

  const { address: senderAddress, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { sendTransactionAsync } = useSendTransaction();

  const initialNetworkKey: ActiveNetworkKey = useMemo(() => {
    if (style?.defaultChainKey) {
      return normalizeChainKey(style.defaultChainKey);
    }
    if (style?.defaultChainId) {
      return normalizeChainKey(style.defaultChainId);
    }
    return "base";
  }, [style?.defaultChainKey, style?.defaultChainId]);

  const [networkKey, setNetworkKey] = useState<ActiveNetworkKey>(initialNetworkKey);
  const [selectedToken, setSelectedToken] = useState<PaymentTokenOption>(() =>
    buildInitialToken(initialNetworkKey, style)
  );
  const [amount, setAmount] = useState<string>(() => {
    if (style?.defaultAmount) return style.defaultAmount;
    const initTok = buildInitialToken(initialNetworkKey, style);
    if (networkKey === "bitcoin") return "0.001";
    if (networkKey === "solana" && initTok.isNative) return "0.5";
    if (isStableSymbol(initTok.symbol)) return mode === "pay" ? "10" : "5";
    return "0.01";
  });

  // Token search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TokenSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Tx state
  const [isSending, setIsSending] = useState(false);
  const [txHash, setTxHash] = useState<string>("");
  const [txSuccess, setTxSuccess] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [evmPayView, setEvmPayView] = useState<"wallet" | "swap" | "qr">("wallet");

  const isEvmNetwork =
    networkKey !== "solana" && networkKey !== "bitcoin";

  const chainConfig = useMemo(() => {
    return (
      PAYMENT_CHAINS.find((c) => c.chainKey === networkKey) ||
      PAYMENT_CHAINS[0]
    );
  }, [networkKey]);

  const publicClient = usePublicClient({ chainId: chainConfig.id });

  const isValidErc20Target =
    isEvmNetwork &&
    !selectedToken.isNative &&
    isAddress(selectedToken.address);

  // Setova safety rule: always read decimals() on-chain before encoding ERC-20 transfer
  const { data: onChainDecimals } = useReadContract({
    address: isValidErc20Target
      ? (selectedToken.address as `0x${string}`)
      : undefined,
    abi: ERC20_TRANSFER_ABI,
    functionName: "decimals",
    chainId: chainConfig.id,
    query: {
      enabled: isValidErc20Target,
    },
  });

  const { data: onChainSymbol } = useReadContract({
    address:
      isValidErc20Target && selectedToken.symbol === "CUSTOM"
        ? (selectedToken.address as `0x${string}`)
        : undefined,
    abi: ERC20_TRANSFER_ABI,
    functionName: "symbol",
    chainId: chainConfig.id,
    query: {
      enabled: isValidErc20Target && selectedToken.symbol === "CUSTOM",
    },
  });

  const resolvedDecimals =
    typeof onChainDecimals === "number"
      ? onChainDecimals
      : selectedToken.decimals;
  const resolvedSymbol =
    typeof onChainSymbol === "string" && onChainSymbol.trim()
      ? onChainSymbol.trim()
      : selectedToken.symbol;

  // Live ERC-20 balance for ANY selected EVM token
  const { data: erc20RawBalance, isLoading: isErc20Loading } = useReadContract({
    address: isValidErc20Target
      ? (selectedToken.address as `0x${string}`)
      : undefined,
    abi: ERC20_TRANSFER_ABI,
    functionName: "balanceOf",
    args: senderAddress ? [senderAddress] : undefined,
    chainId: chainConfig.id,
    query: {
      enabled: Boolean(senderAddress && isValidErc20Target),
    },
  });

  // Live native balance on selected EVM chain
  const { data: nativeBalance, isLoading: isNativeLoading } = useBalance({
    address: senderAddress,
    chainId: chainConfig.id,
    query: {
      enabled: Boolean(senderAddress && isEvmNetwork && selectedToken.isNative),
    },
  });

  // Debounced token search against /api/tokens/search (LI.FI for EVM, Jupiter for Solana)
  useEffect(() => {
    if (!searchOpen || networkKey === "bitcoin") return;
    let active = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/tokens/search?chain=${encodeURIComponent(
            networkKey
          )}&q=${encodeURIComponent(searchQuery.trim())}&limit=12`
        );
        const data = await res.json();
        if (active && Array.isArray(data?.tokens)) {
          setSearchResults(data.tokens);
        }
      } catch {
        if (active) setSearchResults(PINNED_TOKENS[networkKey] || []);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, networkKey]);

  const formattedBalance = useMemo(() => {
    if (!senderAddress || !isEvmNetwork) return null;
    if (!selectedToken.isNative) {
      if (isErc20Loading) return "Loading…";
      if (typeof erc20RawBalance !== "bigint") return "0.00";
      const num = Number(formatUnits(erc20RawBalance, resolvedDecimals));
      return num < 1 && num > 0 ? num.toFixed(4) : num.toFixed(2);
    }
    if (isNativeLoading) return "Loading…";
    if (!nativeBalance) return "0.0000";
    return Number(
      formatUnits(nativeBalance.value, nativeBalance.decimals)
    ).toFixed(4);
  }, [
    senderAddress,
    isEvmNetwork,
    selectedToken.isNative,
    isErc20Loading,
    erc20RawBalance,
    resolvedDecimals,
    isNativeLoading,
    nativeBalance,
  ]);

  const numericAmount = Number(amount);
  const numericBalance =
    formattedBalance && formattedBalance !== "Loading…"
      ? Number(formattedBalance)
      : null;
  const hasInsufficientBalance =
    isEvmNetwork &&
    isConnected &&
    numericBalance !== null &&
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    numericAmount > numericBalance;

  const quickTokens = useMemo(
    () => getQuickTokensForChain(networkKey),
    [networkKey]
  );

  const presets = useMemo(() => {
    if (networkKey === "bitcoin") return BTC_PRESETS;
    if (networkKey === "solana" && selectedToken.isNative) return SOL_PRESETS;
    if (isStableSymbol(resolvedSymbol)) return USDC_PRESETS;
    return NATIVE_PRESETS;
  }, [networkKey, selectedToken.isNative, resolvedSymbol]);

  const handleNetworkSwitch = (nextNet: ActiveNetworkKey) => {
    if (nextNet === networkKey) return;
    setNetworkKey(nextNet);
    setSearchOpen(false);
    setSearchQuery("");
    if (nextNet === "bitcoin") {
      setSelectedToken({
        symbol: "BTC",
        name: "Bitcoin",
        address: "native",
        decimals: 8,
        isNative: true,
      });
      setAmount("0.001");
      return;
    }
    const quick = getQuickTokensForChain(nextNet);
    const sameSym = quick.find(
      (t) => t.symbol.toUpperCase() === selectedToken.symbol.toUpperCase()
    );
    const nextTok = sameSym || quick[0];
    if (nextTok) {
      setSelectedToken(nextTok);
      if (isStableSymbol(nextTok.symbol)) {
        setAmount(mode === "pay" ? "10" : "5");
      } else if (nextNet === "solana" && nextTok.isNative) {
        setAmount("0.5");
      } else {
        setAmount("0.01");
      }
    }
  };

  const handleSelectToken = (tok: PaymentTokenOption) => {
    setSelectedToken(tok);
    setSearchOpen(false);
    setSearchQuery("");
    if (isStableSymbol(tok.symbol)) {
      if (!amount || Number(amount) < 1) setAmount(mode === "pay" ? "10" : "5");
    } else if (tok.isNative && networkKey === "solana") {
      setAmount("0.5");
    } else if (tok.isNative && isEvmNetwork) {
      setAmount("0.01");
    }
  };

  const handleEvmSubmit = async () => {
    if (!senderAddress || !isAddress(effectiveEvmRecipient)) {
      toast({
        status: "warning",
        title: "Invalid recipient address",
        description: "This profile does not have a valid EVM address configured.",
      });
      return;
    }

    const trimmed = amount.trim();
    if (!trimmed || !Number.isFinite(Number(trimmed)) || Number(trimmed) <= 0) {
      toast({
        status: "warning",
        title: `Enter a valid ${resolvedSymbol} amount`,
      });
      return;
    }

    try {
      setIsSending(true);
      setTxHash("");

      if (walletChainId !== chainConfig.id) {
        await switchChainAsync({ chainId: chainConfig.id });
      }

      let hash: `0x${string}`;
      if (!selectedToken.isNative) {
        if (!isAddress(selectedToken.address)) {
          throw new Error("Invalid ERC-20 token contract address.");
        }
        // Double-check on-chain decimals directly from publicClient before encoding
        let verifiedDecimals = resolvedDecimals;
        if (publicClient) {
          try {
            const liveDec = await publicClient.readContract({
              address: selectedToken.address as `0x${string}`,
              abi: ERC20_TRANSFER_ABI,
              functionName: "decimals",
            });
            if (typeof liveDec === "number") verifiedDecimals = liveDec;
          } catch {
            // Fall back to hook/cached decimals
          }
        }
        const parsedAmount = parseUnits(trimmed, verifiedDecimals);
        hash = await writeContractAsync({
          address: selectedToken.address as `0x${string}`,
          abi: ERC20_TRANSFER_ABI,
          functionName: "transfer",
          args: [effectiveEvmRecipient as `0x${string}`, parsedAmount],
          chainId: chainConfig.id,
          dataSuffix: BASE_BUILDER_DATA_SUFFIX,
        });
      } else {
        const parsedValue = parseEther(trimmed);
        hash = await sendTransactionAsync({
          to: effectiveEvmRecipient as `0x${string}`,
          value: parsedValue,
          chainId: chainConfig.id,
          dataSuffix: BASE_BUILDER_DATA_SUFFIX,
        });
      }

      setTxHash(hash);

      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash });
      }
      setTxSuccess(true);
    } catch (e: any) {
      console.error("Multichain payment error:", e);
      toast({
        status: "error",
        title: mode === "pay" ? "Payment failed" : "Deposit failed",
        description:
          e?.shortMessage || e?.message || "Transaction rejected in wallet",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsSending(false);
    }
  };

  const copyToClipboard = (val: string, label: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedAddr(true);
    toast({
      status: "success",
      title: `Copied ${label}`,
      duration: 2000,
    });
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  // Build Solana Pay URI & Bitcoin BIP-21 URI
  const solanaPayUri = useMemo(() => {
    if (!effectiveSolanaRecipient) return "";
    const params = new URLSearchParams();
    if (amount && Number(amount) > 0) params.set("amount", amount.trim());
    if (!selectedToken.isNative && selectedToken.address !== NATIVE_SOL_MINT) {
      params.set("spl-token", selectedToken.address);
    }
    if (recipientLabel) params.set("label", recipientLabel);
    const qs = params.toString();
    return `solana:${effectiveSolanaRecipient}${qs ? `?${qs}` : ""}`;
  }, [effectiveSolanaRecipient, amount, selectedToken, recipientLabel]);

  const bitcoinUri = useMemo(() => {
    if (!effectiveBitcoinRecipient) return "";
    const params = new URLSearchParams();
    if (amount && Number(amount) > 0) params.set("amount", amount.trim());
    if (recipientLabel) params.set("label", recipientLabel);
    const qs = params.toString();
    return `bitcoin:${effectiveBitcoinRecipient}${qs ? `?${qs}` : ""}`;
  }, [effectiveBitcoinRecipient, amount, recipientLabel]);

  const showSolanaTab = Boolean(effectiveSolanaRecipient) || networkKey === "solana";
  const showBitcoinTab = Boolean(effectiveBitcoinRecipient) || networkKey === "bitcoin";

  if (txSuccess && !isSending) {
    return (
      <Center minH="220px" flexDir="column" gap={4} textAlign="center" py={2}>
        <Box
          w="52px"
          h="52px"
          rounded="full"
          bg="rgba(22, 163, 74, 0.16)"
          color="#4ADE80"
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          <RiCheckLine size={28} />
        </Box>
        <Stack spacing={1}>
          <Text fontSize="18px" fontWeight="700" color="var(--bt-ink)">
            Sent {amount} {resolvedSymbol} on {chainConfig.name}
          </Text>
          <Text fontSize="14px" color="var(--bt-ink-muted)">
            To{" "}
            <Box as="span" fontFamily="mono" color="var(--bt-ink)">
              {recipientLabel || truncAddress(effectiveEvmRecipient)}
            </Box>
          </Text>
        </Stack>
        <Text fontSize="14px" color="var(--bt-ink-muted)" maxW="340px">
          {successMessage && successMessage.trim().length > 0
            ? successMessage
            : mode === "pay"
            ? "Payment confirmed on-chain."
            : "Thank you for supporting this creator."}
        </Text>
        <HStack spacing={2.5} pt={1}>
          {txHash && (
            <Button
              as="a"
              href={`${chainConfig.explorerTxUrl}${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              size="sm"
              h="38px"
              px={4}
              rounded="10px"
              bg="var(--bt-bg)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              rightIcon={<RiExternalLinkLine size={15} />}
            >
              View on {chainConfig.explorerName}
            </Button>
          )}
          <Button
            size="sm"
            h="38px"
            px={4}
            rounded="10px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            leftIcon={<RiRestartLine size={15} />}
            onClick={() => {
              setTxSuccess(false);
              setTxHash("");
            }}
          >
            Send again
          </Button>
        </HStack>
      </Center>
    );
  }

  return (
    <Stack spacing={3.5}>
      {/* Top Recipient + Payment Method Bar */}
      <Flex
        align="center"
        justify="space-between"
        gap={2}
        flexWrap="wrap"
      >
        <Text
          fontFamily="mono"
          fontSize="11px"
          color="var(--bt-ink-muted)"
          noOfLines={1}
        >
          To{" "}
          <Box as="span" color="var(--bt-ink)" fontWeight="600">
            {recipientLabel ||
              (networkKey === "solana"
                ? truncAddress(effectiveSolanaRecipient)
                : networkKey === "bitcoin"
                ? truncAddress(effectiveBitcoinRecipient)
                : truncAddress(effectiveEvmRecipient))}
          </Box>
        </Text>
        {isEvmNetwork && (
          <HStack
            spacing={0.5}
            p="2px"
            rounded="full"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
          >
            <Button
              size="xs"
              h="26px"
              px={2.5}
              rounded="full"
              bg={evmPayView === "wallet" ? "var(--bt-accent)" : "transparent"}
              color={evmPayView === "wallet" ? "#FFFFFF" : "var(--bt-ink-muted)"}
              fontSize="11px"
              fontWeight="600"
              leftIcon={<RiWallet3Line size={12} />}
              _hover={{ color: "#FFFFFF" }}
              onClick={() => setEvmPayView("wallet")}
            >
              Direct
            </Button>
            <Button
              size="xs"
              h="26px"
              px={2.5}
              rounded="full"
              bg={evmPayView === "swap" ? "var(--bt-accent)" : "transparent"}
              color={evmPayView === "swap" ? "#FFFFFF" : "var(--bt-ink-muted)"}
              fontSize="11px"
              fontWeight="600"
              leftIcon={<RiSwapLine size={12} />}
              _hover={{ color: "#FFFFFF" }}
              onClick={() => setEvmPayView("swap")}
            >
              Swap
            </Button>
            <Button
              size="xs"
              h="26px"
              px={2.5}
              rounded="full"
              bg={evmPayView === "qr" ? "var(--bt-accent)" : "transparent"}
              color={evmPayView === "qr" ? "#FFFFFF" : "var(--bt-ink-muted)"}
              fontSize="11px"
              fontWeight="600"
              leftIcon={<RiQrCodeLine size={12} />}
              _hover={{ color: "#FFFFFF" }}
              onClick={() => setEvmPayView("qr")}
            >
              QR
            </Button>
          </HStack>
        )}
      </Flex>

      {/* Network & Asset Card (hidden in Swap mode since SwapToPayPanel renders its own From/To selectors) */}
      {!(isEvmNetwork && evmPayView === "swap") && (
        <Box
          p={3.5}
          rounded="12px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <Stack spacing={3}>
            {/* Network Select Box */}
            <Stack spacing={1.5}>
              <Flex align="center" justify="space-between" gap={2}>
                <Text
                  fontFamily="mono"
                  fontSize="10.5px"
                  textTransform="uppercase"
                  letterSpacing="0.08em"
                  color="var(--bt-ink-muted)"
                >
                  Network
                </Text>
                {!isEvmNetwork && (
                  <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                    {networkKey === "solana"
                      ? effectiveSolanaRecipient
                        ? truncAddress(effectiveSolanaRecipient)
                        : "No Solana wallet"
                      : effectiveBitcoinRecipient
                      ? truncAddress(effectiveBitcoinRecipient)
                      : "No BTC wallet"}
                  </Text>
                )}
              </Flex>
              <HStack spacing={2.5}>
                <Center
                  w="38px"
                  h="38px"
                  rounded="9px"
                  bg="var(--bt-surface)"
                  border="1px solid var(--bt-border-strong)"
                  flexShrink={0}
                >
                  {networkKey === "bitcoin" ? (
                    <TokenLogo sym="BTC" size={20} />
                  ) : (
                    <ChainLogo chain={networkKey} size={20} />
                  )}
                </Center>
                <Select
                  value={networkKey}
                  onChange={(e) =>
                    handleNetworkSwitch(e.target.value as ActiveNetworkKey)
                  }
                  h="38px"
                  rounded="9px"
                  bg="var(--bt-surface)"
                  border="1px solid var(--bt-border-strong)"
                  color="var(--bt-ink)"
                  fontSize="13.5px"
                  fontWeight="600"
                  iconColor="var(--bt-ink-muted)"
                  _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
                  sx={{
                    option: {
                      background: "#10151E",
                      color: "#F4F6FA",
                    },
                  }}
                >
                  {PAYMENT_CHAINS.map((c) => (
                    <option key={c.id} value={c.chainKey}>
                      {c.name} ({c.nativeSymbol})
                    </option>
                  ))}
                  {showSolanaTab && <option value="solana">Solana (SOL / SPL)</option>}
                  {showBitcoinTab && <option value="bitcoin">Bitcoin (BTC)</option>}
                </Select>
              </HStack>
            </Stack>

            {/* Token Selector (Quick pills + Search any token via LI.FI / Jupiter) */}
            {networkKey !== "bitcoin" && (
              <Stack spacing={1.5}>
                <Flex align="center" justify="space-between" gap={2}>
                  <Text
                    fontFamily="mono"
                    fontSize="10.5px"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    color="var(--bt-ink-muted)"
                  >
                    Token
                  </Text>
                  {!selectedToken.isNative && (
                    <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
                      {truncAddress(selectedToken.address)} · {resolvedDecimals}d
                    </Text>
                  )}
                </Flex>

                <Flex gap={1.5} flexWrap="wrap" align="center">
                  {quickTokens.map((tok) => {
                    const active =
                      selectedToken.address.toLowerCase() === tok.address.toLowerCase();
                    return (
                      <Button
                        key={`${networkKey}-${tok.address}`}
                        size="sm"
                        h="34px"
                        px={2.5}
                        rounded="8px"
                        bg={active ? "rgba(0, 82, 255, 0.18)" : "var(--bt-surface)"}
                        color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                        border="1px solid"
                        borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
                        fontSize="12px"
                        fontWeight="600"
                        gap={1.5}
                        onClick={() => handleSelectToken(tok)}
                      >
                        <TokenLogo
                          sym={tok.symbol}
                          size={16}
                          src={tok.logoUrl}
                          address={tok.address}
                          chainId={networkKey === "solana" ? "solana" : chainConfig.id}
                        />
                        {tok.symbol}
                      </Button>
                    );
                  })}

                  {/* Show active custom/searched token pill if not in quickTokens */}
                  {!quickTokens.some(
                    (t) =>
                      t.address.toLowerCase() === selectedToken.address.toLowerCase()
                  ) && (
                    <Badge
                      px={2.5}
                      h="34px"
                      display="inline-flex"
                      alignItems="center"
                      gap={1.5}
                      rounded="8px"
                      bg="rgba(0, 82, 255, 0.2)"
                      color="#FFFFFF"
                      border="1px solid var(--bt-accent)"
                      fontSize="12px"
                      fontWeight="600"
                      textTransform="none"
                    >
                      <TokenLogo
                        sym={resolvedSymbol}
                        size={16}
                        src={selectedToken.logoUrl}
                        address={selectedToken.address}
                        chainId={networkKey === "solana" ? "solana" : chainConfig.id}
                      />
                      {resolvedSymbol}
                    </Badge>
                  )}

                  <Button
                    size="sm"
                    h="34px"
                    px={2.5}
                    rounded="8px"
                    bg={searchOpen ? "var(--bt-surface-2)" : "var(--bt-surface)"}
                    color="var(--bt-ink)"
                    border="1px solid"
                    borderColor={searchOpen ? "var(--bt-accent)" : "var(--bt-border)"}
                    fontSize="11.5px"
                    fontWeight="600"
                    leftIcon={searchOpen ? <RiCloseLine size={13} /> : <RiSearchLine size={13} />}
                    onClick={() => setSearchOpen((prev) => !prev)}
                  >
                    {searchOpen ? "Close" : "Any token"}
                  </Button>
                </Flex>

                {searchOpen && (
                  <Box
                    p={2.5}
                    rounded="10px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border-strong)"
                  >
                    <InputGroup size="sm" mb={2}>
                      <InputLeftElement pointerEvents="none" color="var(--bt-ink-muted)">
                        <RiSearchLine size={13} />
                      </InputLeftElement>
                      <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          networkKey === "solana"
                            ? "Search SPL token (JUP, BONK, WIF) or mint…"
                            : "Search symbol (USDT, AERO, DEGEN, cbBTC) or 0x…"
                        }
                        rounded="8px"
                        bg="var(--bt-bg)"
                        border="1px solid var(--bt-border)"
                        color="var(--bt-ink)"
                        fontSize="12px"
                        autoFocus
                        _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
                      />
                      {isSearching && (
                        <InputRightElement>
                          <Spinner size="xs" color="var(--bt-accent)" />
                        </InputRightElement>
                      )}
                    </InputGroup>

                    <Stack spacing={1} maxH="170px" overflowY="auto">
                      {searchResults.length === 0 && !isSearching ? (
                        <Text fontSize="12px" color="var(--bt-ink-muted)" py={2} textAlign="center">
                          No matching tokens found on {networkKey}.
                        </Text>
                      ) : (
                        searchResults.map((tok) => (
                          <Flex
                            key={`${tok.chainKey}-${tok.address}`}
                            px={2.5}
                            py={1.5}
                            rounded="8px"
                            align="center"
                            justify="space-between"
                            cursor="pointer"
                            _hover={{ bg: "var(--bt-bg)" }}
                            onClick={() =>
                              handleSelectToken({
                                symbol: tok.symbol,
                                name: tok.name,
                                address: tok.address,
                                decimals: tok.decimals,
                                isNative: tok.isNative,
                                logoUrl: tok.logoUrl,
                              })
                            }
                          >
                            <HStack spacing={2} minW={0}>
                              <TokenLogo
                                sym={tok.symbol}
                                size={20}
                                src={tok.logoUrl}
                                address={tok.address}
                                chainId={tok.chainId || tok.chainKey}
                              />
                              <Stack spacing={0} minW={0}>
                                <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)" noOfLines={1}>
                                  {tok.symbol}{" "}
                                  <Box as="span" fontWeight="400" color="var(--bt-ink-muted)">
                                    · {tok.name}
                                  </Box>
                                </Text>
                                <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
                                  {tok.isNative ? "Native asset" : truncAddress(tok.address)}
                                </Text>
                              </Stack>
                            </HStack>
                            {tok.priceUsd !== undefined && (
                              <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)" flexShrink={0}>
                                ${tok.priceUsd < 0.01 ? tok.priceUsd.toFixed(5) : tok.priceUsd.toFixed(2)}
                              </Text>
                            )}
                          </Flex>
                        ))
                      )}
                    </Stack>
                  </Box>
                )}
              </Stack>
            )}
          </Stack>
        </Box>
      )}

      {/* Amount + Presets (hidden in EVM QR receive mode and Swap mode) */}
      {!(isEvmNetwork && (evmPayView === "qr" || evmPayView === "swap")) && (
      <Stack spacing={2}>
        <Flex align="center" justify="space-between">
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Amount ({resolvedSymbol})
          </Text>
          {formattedBalance !== null && (
            <Text fontFamily="mono" fontSize="11.5px" color="var(--bt-ink-muted)">
              Balance: {formattedBalance} {resolvedSymbol}
            </Text>
          )}
        </Flex>

        <InputGroup size="lg">
          <Input
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            h="48px"
            rounded="12px"
            bg="var(--bt-bg)"
            border="1px solid"
            borderColor={hasInsufficientBalance ? "red.400" : "var(--bt-border-strong)"}
            color="var(--bt-ink)"
            fontFamily="mono"
            fontSize="18px"
            fontWeight="600"
            pr="84px"
            _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
          />
          <InputRightElement h="48px" w="auto" pr={3}>
            <HStack
              spacing={1.5}
              px={2}
              py={1}
              rounded="md"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
            >
              <TokenLogo
                sym={resolvedSymbol}
                size={16}
                src={selectedToken.logoUrl}
                address={selectedToken.address}
                chainId={networkKey === "solana" ? "solana" : networkKey === "bitcoin" ? undefined : chainConfig.id}
              />
              <Text fontFamily="mono" fontSize="11px" fontWeight="600" color="var(--bt-ink)">
                {resolvedSymbol}
              </Text>
            </HStack>
          </InputRightElement>
        </InputGroup>

        <HStack spacing={2}>
          {presets.map((val) => {
            const active = amount === val;
            return (
              <Button
                key={val}
                flex={1}
                size="xs"
                h="30px"
                rounded="8px"
                bg={active ? "rgba(0, 82, 255, 0.16)" : "var(--bt-bg)"}
                color={active ? "#78A6FF" : "var(--bt-ink-muted)"}
                border="1px solid"
                borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
                fontFamily="mono"
                fontSize="11.5px"
                onClick={() => setAmount(val)}
              >
                {val}
              </Button>
            );
          })}
        </HStack>

        {hasInsufficientBalance && (
          <Flex
            align="center"
            justify="space-between"
            gap={2}
            flexWrap="wrap"
            px={3}
            py={2}
            rounded="10px"
            bg="rgba(239, 68, 68, 0.08)"
            border="1px solid rgba(239, 68, 68, 0.25)"
          >
            <Text fontSize="12px" color="red.300">
              Insufficient {resolvedSymbol} on {chainConfig.name}.
            </Text>
            <Button
              size="xs"
              h="26px"
              px={2.5}
              rounded="7px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontSize="11.5px"
              fontWeight="600"
              leftIcon={<RiSwapLine size={12} />}
              _hover={{ bg: "var(--bt-accent-hover)" }}
              onClick={() => setEvmPayView("swap")}
            >
              Pay with another token
            </Button>
          </Flex>
        )}
      </Stack>
      )}

      {/* Action Footer by Network */}
      {isEvmNetwork ? (
        evmPayView === "swap" ? (
          <SwapToPayPanel
            recipient={effectiveEvmRecipient}
            recipientLabel={recipientLabel}
            initialFromChain={chainConfig.chainKey}
            initialFromToken={
              selectedToken.isNative
                ? getDefaultUsdcToken(chainConfig.id)
                : getNativeTokenOption(chainConfig.id)
            }
            initialToChain={chainConfig.chainKey}
            initialToToken={selectedToken}
            initialAmount={amount || "10"}
            amountMode="to"
            memo={successMessage}
          />
        ) : evmPayView === "qr" ? (
          <Box
            p={4}
            rounded="14px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border)"
          >
            <Stack spacing={3.5} align="center" textAlign="center">
              <HStack spacing={2}>
                <TokenLogo
                  sym={resolvedSymbol}
                  size={20}
                  src={selectedToken.logoUrl}
                  address={selectedToken.address}
                  chainId={chainConfig.id}
                  showChainBadge
                />
                <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                  Send {resolvedSymbol} on {chainConfig.name}
                </Text>
              </HStack>

              <BaseTreeQrCode
                value={effectiveEvmRecipient}
                size={196}
                alt={`Deposit QR code for ${recipientLabel || effectiveEvmRecipient}`}
              />

              <Stack spacing={1.5} w="100%" align="center">
                <Text
                  fontFamily="mono"
                  fontSize="11.5px"
                  color="var(--bt-ink-muted)"
                  wordBreak="break-all"
                  maxW="320px"
                >
                  {effectiveEvmRecipient}
                </Text>
                <HStack spacing={2} pt={1}>
                  <Button
                    size="sm"
                    h="34px"
                    px={4}
                    rounded="9px"
                    bg="var(--bt-accent)"
                    color="#FFFFFF"
                    fontSize="12.5px"
                    fontWeight="600"
                    leftIcon={copiedAddr ? <RiCheckLine size={15} /> : <RiFileCopyLine size={15} />}
                    _hover={{ bg: "var(--bt-accent-hover)" }}
                    onClick={() =>
                      copyToClipboard(effectiveEvmRecipient, `${chainConfig.name} address`)
                    }
                  >
                    {copiedAddr ? "Copied" : "Copy Address"}
                  </Button>
                  <Button
                    size="sm"
                    h="34px"
                    px={3.5}
                    rounded="9px"
                    bg="var(--bt-surface)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border)"
                    fontSize="12.5px"
                    onClick={() => setEvmPayView("wallet")}
                  >
                    Pay with Wallet
                  </Button>
                </HStack>
              </Stack>
            </Stack>
          </Box>
        ) : isConnected ? (
          <Button
            h="46px"
            w="100%"
            rounded="12px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            fontWeight="600"
            fontSize="14.5px"
            isLoading={isSending}
            loadingText={
              walletChainId !== chainConfig.id
                ? `Switching to ${chainConfig.name}…`
                : "Confirm in wallet…"
            }
            isDisabled={!amount || Number(amount) <= 0 || hasInsufficientBalance}
            onClick={handleEvmSubmit}
            _hover={{ bg: "var(--bt-accent-hover)" }}
          >
            {mode === "pay" ? "Pay" : "Send"} {amount || "0"} {resolvedSymbol} on{" "}
            {chainConfig.name}
          </Button>
        ) : (
          <Flex justify="center" gap={2} pt={1} flexWrap="wrap">
            <ConnectWalletButton title="Connect wallet to pay" />
            <Button
              h="40px"
              px={4}
              rounded="10px"
              bg="var(--bt-bg)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              fontSize="13.5px"
              fontWeight="600"
              leftIcon={<RiQrCodeLine size={16} />}
              _hover={{ bg: "var(--bt-surface-2)" }}
              onClick={() => setEvmPayView("qr")}
            >
              Show QR
            </Button>
          </Flex>
        )
      ) : networkKey === "solana" ? (
        effectiveSolanaRecipient ? (
          <Box
            p={4}
            rounded="14px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border)"
          >
            <Flex gap={4} align="center" direction={["column", "row"]}>
              <BaseTreeQrCode
                value={solanaPayUri}
                size={156}
                alt={`Solana Pay QR code for ${recipientLabel || effectiveSolanaRecipient}`}
              />
              <Stack spacing={2} flex={1} minW={0} w="100%">
                <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                  Solana Pay · {amount || "0"} {resolvedSymbol}
                </Text>
                <Text fontSize="12px" color="var(--bt-ink-muted)">
                  Scan with Phantom, Solflare, or any Solana Pay wallet, or copy the recipient address below.
                </Text>
                <HStack spacing={2} pt={1} flexWrap="wrap">
                  <Button
                    as="a"
                    href={solanaPayUri}
                    size="sm"
                    h="34px"
                    px={3}
                    rounded="8px"
                    bg="#14F195"
                    color="#05070A"
                    fontWeight="700"
                    fontSize="12px"
                    _hover={{ opacity: 0.9 }}
                  >
                    Open Solana Wallet
                  </Button>
                  <Button
                    size="sm"
                    h="34px"
                    px={3}
                    rounded="8px"
                    bg="var(--bt-surface)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border)"
                    fontSize="12px"
                    leftIcon={copiedAddr ? <RiCheckLine size={14} /> : <RiFileCopyLine size={14} />}
                    onClick={() => copyToClipboard(effectiveSolanaRecipient, "Solana address")}
                  >
                    Copy Address
                  </Button>
                </HStack>
              </Stack>
            </Flex>
          </Box>
        ) : (
          <Box p={3} rounded="10px" bg="var(--bt-bg)" border="1px dashed var(--bt-border-strong)">
            <Text fontSize="12.5px" color="var(--bt-ink-muted)">
              {recipientLabel || "This Basename"} has not added a Solana receiving wallet yet. Owners can add one in Studio → Socials &amp; Wallets.
            </Text>
          </Box>
        )
      ) : effectiveBitcoinRecipient ? (
        <Box
          p={4}
          rounded="14px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <Flex gap={4} align="center" direction={["column", "row"]}>
            <BaseTreeQrCode
              value={bitcoinUri}
              size={156}
              alt={`Bitcoin QR code for ${recipientLabel || effectiveBitcoinRecipient}`}
            />
            <Stack spacing={2} flex={1} minW={0} w="100%">
              <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                Bitcoin Payment · {amount || "0"} BTC
              </Text>
              <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)" wordBreak="break-all">
                {effectiveBitcoinRecipient}
              </Text>
              <HStack spacing={2}>
                <Button
                  as="a"
                  href={bitcoinUri}
                  size="sm"
                  h="34px"
                  px={3}
                  rounded="8px"
                  bg="#F7931A"
                  color="#05070A"
                  fontWeight="700"
                  fontSize="12px"
                  _hover={{ opacity: 0.9 }}
                >
                  Open BTC Wallet
                </Button>
                <Button
                  size="sm"
                  h="34px"
                  px={3}
                  rounded="8px"
                  bg="var(--bt-surface)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border)"
                  fontSize="12px"
                  leftIcon={copiedAddr ? <RiCheckLine size={14} /> : <RiFileCopyLine size={14} />}
                  onClick={() => copyToClipboard(effectiveBitcoinRecipient, "Bitcoin address")}
                >
                  Copy Address
                </Button>
              </HStack>
            </Stack>
          </Flex>
        </Box>
      ) : (
        <Box p={3} rounded="10px" bg="var(--bt-bg)" border="1px dashed var(--bt-border-strong)">
          <Text fontSize="12.5px" color="var(--bt-ink-muted)">
            {recipientLabel || "This Basename"} has not added a Bitcoin receiving wallet yet. Owners can add one in Studio → Socials &amp; Wallets.
          </Text>
        </Box>
      )}
    </Stack>
  );
}
