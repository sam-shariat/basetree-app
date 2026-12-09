import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Flex,
  HStack,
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
  RiArrowDownLine,
  RiCheckLine,
  RiCloseLine,
  RiExternalLinkLine,
  RiRefreshLine,
  RiRestartLine,
  RiSearchLine,
  RiShieldCheckLine,
  RiSwapLine,
} from "react-icons/ri";
import {
  useAccount,
  usePublicClient,
  useSendTransaction,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { isAddress, type Address, type Hex } from "viem";
import { ConnectWalletButton } from "components/walletConnect";
import { ChainLogo, TokenLogo } from "components/TokenLogo";
import { BASE_BUILDER_DATA_SUFFIX } from "core/lib/builderCode";
import {
  PAYMENT_CHAINS,
  PaymentTokenOption,
  getDefaultUsdcToken,
  getNativeTokenOption,
  getQuickTokensForChain,
} from "core/lib/payments";
import {
  PINNED_TOKENS,
  TokenSearchResult,
  type SupportedTokenChainKey,
} from "core/lib/tokens/search";
import {
  NATIVE_TOKEN_ADDRESS,
  type SwapQuoteResult,
} from "core/lib/payments/swapQuote";
import { truncAddress } from "core/utils";

const ERC20_APPROVAL_ABI = [
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "value", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

type EvmChainKey = "base" | "ethereum" | "arbitrum" | "optimism" | "polygon";

export interface SwapToPayPanelProps {
  recipient: string;
  recipientLabel?: string;
  recipientHeading?: string;
  actionVerb?: string;
  initialFromChain?: string;
  initialFromToken?: PaymentTokenOption;
  initialToChain?: string;
  initialToToken?: PaymentTokenOption;
  initialAmount?: string;
  amountMode?: "to" | "from";
  memo?: string;
  compact?: boolean;
  onSuccess?: (info: { txHash: string; quote: SwapQuoteResult }) => void;
}

function toEvmChainKey(input?: string): EvmChainKey {
  const k = String(input || "base").toLowerCase();
  if (k === "ethereum" || k === "eth" || k === "1") return "ethereum";
  if (k === "arbitrum" || k === "arb" || k === "42161") return "arbitrum";
  if (k === "optimism" || k === "op" || k === "10") return "optimism";
  if (k === "polygon" || k === "matic" || k === "pol" || k === "137") return "polygon";
  return "base";
}

function chainByKey(key: EvmChainKey) {
  return PAYMENT_CHAINS.find((c) => c.chainKey === key) || PAYMENT_CHAINS[0];
}

export default function SwapToPayPanel({
  recipient,
  recipientLabel,
  recipientHeading,
  actionVerb,
  initialFromChain,
  initialFromToken,
  initialToChain,
  initialToToken,
  initialAmount,
  amountMode: initialAmountMode = "to",
  memo,
  compact = false,
  onSuccess,
}: SwapToPayPanelProps) {
  const toast = useToast();
  const { address: senderAddress, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { sendTransactionAsync } = useSendTransaction();

  const [fromChainKey, setFromChainKey] = useState<EvmChainKey>(() =>
    toEvmChainKey(initialFromChain || "base")
  );
  const [toChainKey, setToChainKey] = useState<EvmChainKey>(() =>
    toEvmChainKey(initialToChain || "base")
  );

  const [fromToken, setFromToken] = useState<PaymentTokenOption>(() => {
    if (initialFromToken) return initialFromToken;
    const fc = chainByKey(toEvmChainKey(initialFromChain || "base"));
    return getNativeTokenOption(fc.id);
  });

  const [toToken, setToToken] = useState<PaymentTokenOption>(() => {
    if (initialToToken) return initialToToken;
    const tc = chainByKey(toEvmChainKey(initialToChain || "base"));
    return getDefaultUsdcToken(tc.id);
  });

  const [amount, setAmount] = useState<string>(initialAmount || "10");
  const [amountMode] = useState<"to" | "from">(initialAmountMode);
  const [slippage, setSlippage] = useState<number>(0.005);

  // Source token search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TokenSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Quote & execution state
  const [quote, setQuote] = useState<SwapQuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string>("");
  const [isQuoting, setIsQuoting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [isExecuting, setIsExecuting] = useState(false);
  const [execStage, setExecStage] = useState<string>("");
  const [txHash, setTxHash] = useState<string>("");
  const [txSuccess, setTxSuccess] = useState(false);

  const fromChain = useMemo(() => chainByKey(fromChainKey), [fromChainKey]);
  const toChain = useMemo(() => chainByKey(toChainKey), [toChainKey]);
  const publicClient = usePublicClient({ chainId: fromChain.id });

  const fromQuickTokens = useMemo(
    () => getQuickTokensForChain(fromChainKey as SupportedTokenChainKey),
    [fromChainKey]
  );

  const isSameTokenAndChain =
    fromChain.id === toChain.id &&
    (fromToken.isNative ? NATIVE_TOKEN_ADDRESS : fromToken.address).toLowerCase() ===
      (toToken.isNative ? NATIVE_TOKEN_ADDRESS : toToken.address).toLowerCase();

  // Token search effect
  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/tokens/search?chain=${encodeURIComponent(
            fromChainKey
          )}&q=${encodeURIComponent(searchQuery.trim())}&limit=10`
        );
        const data = await res.json();
        if (active && Array.isArray(data?.tokens)) {
          setSearchResults(data.tokens);
        }
      } catch {
        if (active) setSearchResults(PINNED_TOKENS[fromChainKey] || []);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, fromChainKey]);

  const fetchQuote = useCallback(async () => {
    if (!isAddress(recipient)) {
      setQuote(null);
      setQuoteError("Recipient does not have a valid EVM address configured.");
      return;
    }
    const amtNum = Number(amount);
    if (!amount.trim() || !Number.isFinite(amtNum) || amtNum <= 0) {
      setQuote(null);
      setQuoteError("");
      return;
    }
    if (isSameTokenAndChain) {
      setQuote(null);
      setQuoteError(
        "Source and destination assets are the same — choose a different source token or chain."
      );
      return;
    }
    if (!senderAddress || !isAddress(senderAddress)) {
      setQuote(null);
      setQuoteError("");
      return;
    }

    setIsQuoting(true);
    setQuoteError("");
    try {
      const res = await fetch("/api/payments/swap-quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromChain: fromChain.id,
          toChain: toChain.id,
          fromToken: fromToken.isNative ? NATIVE_TOKEN_ADDRESS : fromToken.address,
          toToken: toToken.isNative ? NATIVE_TOKEN_ADDRESS : toToken.address,
          fromTokenDecimals: fromToken.decimals,
          toTokenDecimals: toToken.decimals,
          amount: amount.trim(),
          amountMode,
          fromAddress: senderAddress,
          toAddress: recipient,
          slippage,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setQuote(null);
        setQuoteError(data?.error || "Could not find a live swap route.");
      } else {
        setQuote(data as SwapQuoteResult);
      }
    } catch (err: any) {
      setQuote(null);
      setQuoteError(err?.message || "Failed to fetch live swap quote.");
    } finally {
      setIsQuoting(false);
    }
  }, [
    recipient,
    amount,
    amountMode,
    isSameTokenAndChain,
    senderAddress,
    fromChain.id,
    toChain.id,
    fromToken,
    toToken,
    slippage,
  ]);

  // Debounced auto-quote when inputs change and wallet is connected
  useEffect(() => {
    if (!isConnected || !senderAddress) return;
    const timer = setTimeout(() => {
      fetchQuote();
    }, 380);
    return () => clearTimeout(timer);
  }, [fetchQuote, isConnected, senderAddress]);

  // Quote expiry countdown timer
  useEffect(() => {
    if (!quote?.expiresAt) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((quote.expiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [quote?.expiresAt]);

  const isQuoteExpired = Boolean(quote && secondsLeft === 0);

  const handleFromChainChange = (nextKey: EvmChainKey) => {
    if (nextKey === fromChainKey) return;
    setFromChainKey(nextKey);
    setSearchOpen(false);
    setSearchQuery("");
    const nextChain = chainByKey(nextKey);
    // Avoid picking native ETH -> native ETH on the same chain (switch to USDC instead)
    if (nextKey === toChainKey && toToken.isNative) {
      setFromToken(getDefaultUsdcToken(nextChain.id));
    } else {
      setFromToken(getNativeTokenOption(nextChain.id));
    }
  };

  const handleExecuteSwap = async () => {
    if (!quote || !senderAddress || isQuoteExpired) return;

    try {
      setIsExecuting(true);
      setTxHash("");

      if (walletChainId !== quote.fromChainId) {
        setExecStage(`Switching to ${fromChain.name}…`);
        await switchChainAsync({ chainId: quote.fromChainId });
      }

      // If ERC-20 input, verify allowance and request approval first
      const isNativeInput =
        quote.fromToken.address.toLowerCase() === NATIVE_TOKEN_ADDRESS;
      if (!isNativeInput && quote.approvalAddress && isAddress(quote.fromToken.address)) {
        const needed = BigInt(quote.fromAmount);
        let currentAllowance = 0n;
        if (publicClient) {
          try {
            currentAllowance = (await publicClient.readContract({
              address: quote.fromToken.address as Address,
              abi: ERC20_APPROVAL_ABI,
              functionName: "allowance",
              args: [senderAddress, quote.approvalAddress],
            })) as bigint;
          } catch {
            currentAllowance = 0n;
          }
        }
        if (currentAllowance < needed) {
          setExecStage(`Approve ${quote.fromToken.symbol}…`);
          const approveHash = await writeContractAsync({
            address: quote.fromToken.address as Address,
            abi: ERC20_APPROVAL_ABI,
            functionName: "approve",
            args: [quote.approvalAddress, needed],
            chainId: quote.fromChainId,
            ...(quote.fromChainId === 8453
              ? { dataSuffix: BASE_BUILDER_DATA_SUFFIX }
              : {}),
          });
          if (publicClient) {
            await publicClient.waitForTransactionReceipt({ hash: approveHash });
          }
        }
      }

      setExecStage("Confirm Swap & Pay in wallet…");
      const txVal = quote.transactionRequest.value
        ? BigInt(quote.transactionRequest.value)
        : 0n;

      const hash = await sendTransactionAsync({
        to: quote.transactionRequest.to,
        data: quote.transactionRequest.data as Hex,
        value: txVal,
        chainId: quote.fromChainId,
        ...(quote.fromChainId === 8453
          ? { dataSuffix: BASE_BUILDER_DATA_SUFFIX }
          : {}),
      });

      setTxHash(hash);
      setExecStage("Confirming on-chain…");
      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash });
      }
      setTxSuccess(true);
      onSuccess?.({ txHash: hash, quote });
    } catch (err: any) {
      console.error("[basetree:swap-to-pay] execution error:", err);
      toast({
        status: "error",
        title: "Swap & Pay failed",
        description:
          err?.shortMessage || err?.message || "Transaction rejected in wallet.",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsExecuting(false);
      setExecStage("");
    }
  };

  if (txSuccess && quote) {
    return (
      <Center minH="200px" flexDir="column" gap={3.5} textAlign="center" py={2}>
        <Box
          w="48px"
          h="48px"
          rounded="full"
          bg="rgba(22, 163, 74, 0.16)"
          color="#4ADE80"
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          <RiCheckLine size={26} />
        </Box>
        <Stack spacing={1}>
          <Text fontSize="17px" fontWeight="700" color="var(--bt-ink)">
            Swapped {quote.fromAmountFormatted} {quote.fromToken.symbol} →{" "}
            {quote.toAmountFormatted} {quote.toToken.symbol}
          </Text>
          <Text fontSize="13.5px" color="var(--bt-ink-muted)">
            Delivered directly to{" "}
            <Box as="span" fontFamily="mono" color="var(--bt-ink)">
              {recipientLabel || truncAddress(recipient)}
            </Box>{" "}
            on {toChain.name}
          </Text>
        </Stack>
        {memo && (
          <Text fontSize="13px" color="var(--bt-ink-muted)" maxW="340px">
            {memo}
          </Text>
        )}
        <HStack spacing={2.5}>
          {txHash && (
            <Button
              as="a"
              href={`${fromChain.explorerTxUrl}${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              size="sm"
              h="36px"
              px={4}
              rounded="10px"
              bg="var(--bt-bg)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              rightIcon={<RiExternalLinkLine size={14} />}
            >
              View on {fromChain.explorerName}
            </Button>
          )}
          <Button
            size="sm"
            h="36px"
            px={4}
            rounded="10px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            leftIcon={<RiRestartLine size={14} />}
            onClick={() => {
              setTxSuccess(false);
              setTxHash("");
              fetchQuote();
            }}
          >
            New Swap
          </Button>
        </HStack>
      </Center>
    );
  }

  return (
    <Stack spacing={compact ? 3 : 3.5}>
      {/* Source Chain & Asset */}
      <Box
        p={3.5}
        rounded="12px"
        bg="var(--bt-bg)"
        border="1px solid var(--bt-border)"
      >
        <Stack spacing={3}>
          {/* Row 1: Clear Source Network Select Box */}
          <Stack spacing={1.5}>
            <Text
              fontFamily="mono"
              fontSize="10.5px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              From Network
            </Text>
            <HStack spacing={2.5}>
              <Center
                w="38px"
                h="38px"
                rounded="9px"
                bg="var(--bt-surface)"
                border="1px solid var(--bt-border-strong)"
                flexShrink={0}
              >
                <ChainLogo chain={fromChainKey} size={20} />
              </Center>
              <Select
                value={fromChainKey}
                onChange={(e) =>
                  handleFromChainChange(e.target.value as EvmChainKey)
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
                  <option key={`swap-from-${c.id}`} value={c.chainKey}>
                    {c.name} ({c.nativeSymbol})
                  </option>
                ))}
              </Select>
            </HStack>
          </Stack>

          {/* Row 2: Pay With Token */}
          <Stack spacing={1.5}>
            <Text
              fontFamily="mono"
              fontSize="10.5px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              Pay With Token
            </Text>
            <Flex gap={1.5} flexWrap="wrap" align="center">
              {fromQuickTokens.map((tok) => {
                const active =
                  fromToken.address.toLowerCase() === tok.address.toLowerCase();
                return (
                  <Button
                    key={`from-tok-${fromChainKey}-${tok.address}`}
                    size="xs"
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
                    onClick={() => {
                      setFromToken(tok);
                      setSearchOpen(false);
                    }}
                  >
                    <TokenLogo
                      sym={tok.symbol}
                      size={16}
                      src={tok.logoUrl}
                      address={tok.address}
                      chainId={fromChain.id}
                    />
                    {tok.symbol}
                  </Button>
                );
              })}

              {!fromQuickTokens.some(
                (t) => t.address.toLowerCase() === fromToken.address.toLowerCase()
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
                  textTransform="none"
                >
                  <TokenLogo
                    sym={fromToken.symbol}
                    size={16}
                    src={fromToken.logoUrl}
                    address={fromToken.address}
                    chainId={fromChain.id}
                  />
                  {fromToken.symbol}
                </Badge>
              )}

              <Button
                size="xs"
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
                onClick={() => setSearchOpen((v) => !v)}
              >
                {searchOpen ? "Close" : "Any token"}
              </Button>
            </Flex>
          </Stack>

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
                  placeholder="Search DEGEN, AERO, cbBTC, USDT or 0x…"
                  rounded="8px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border)"
                  color="var(--bt-ink)"
                  fontSize="12px"
                  _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
                />
                {isSearching && (
                  <InputRightElement>
                    <Spinner size="xs" color="var(--bt-accent)" />
                  </InputRightElement>
                )}
              </InputGroup>
              <Stack spacing={1} maxH="150px" overflowY="auto">
                {searchResults.map((tok) => (
                  <Flex
                    key={`sr-${tok.chainKey}-${tok.address}`}
                    px={2}
                    py={1.5}
                    rounded="7px"
                    align="center"
                    justify="space-between"
                    cursor="pointer"
                    _hover={{ bg: "var(--bt-bg)" }}
                    onClick={() => {
                      setFromToken({
                        symbol: tok.symbol,
                        name: tok.name,
                        address: tok.address,
                        decimals: tok.decimals,
                        isNative: tok.isNative,
                        logoUrl: tok.logoUrl,
                      });
                      setSearchOpen(false);
                      setSearchQuery("");
                    }}
                  >
                    <HStack spacing={2} minW={0}>
                      <TokenLogo
                        sym={tok.symbol}
                        size={18}
                        src={tok.logoUrl}
                        address={tok.address}
                        chainId={fromChain.id}
                      />
                      <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)" noOfLines={1}>
                        {tok.symbol}{" "}
                        <Box as="span" fontWeight="400" color="var(--bt-ink-muted)">
                          · {tok.name}
                        </Box>
                      </Text>
                    </HStack>
                    <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
                      {tok.isNative ? "Native" : truncAddress(tok.address)}
                    </Text>
                  </Flex>
                ))}
              </Stack>
            </Box>
          )}
        </Stack>
      </Box>

      {/* Directional Connector */}
      <Flex justify="center" my={-2} zIndex={1}>
        <Center
          w="28px"
          h="28px"
          rounded="full"
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border-strong)"
          color="var(--bt-ink-muted)"
        >
          <RiArrowDownLine size={15} />
        </Center>
      </Flex>

      {/* Recipient Output Amount & Target Token */}
      <Box
        p={3}
        rounded="12px"
        bg="var(--bt-bg)"
        border="1px solid var(--bt-border)"
      >
        <Stack spacing={2}>
          <Flex justify="space-between" align="center" gap={2}>
            <Text
              fontFamily="mono"
              fontSize="10.5px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              {recipientHeading ||
                (amountMode === "to" ? "Recipient Receives" : "Spend Amount")}{" "}
              · {recipientLabel || truncAddress(recipient)}
            </Text>
            <HStack spacing={1.5}>
              <ChainLogo chain={toChainKey} size={13} />
              <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                {toChain.name}
              </Text>
            </HStack>
          </Flex>

          <Flex gap={2} align="center">
            <Input
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10"
              h="42px"
              rounded="10px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="17px"
              fontWeight="600"
              _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
            />
            <HStack
              spacing={1.5}
              px={3}
              h="42px"
              rounded="10px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              flexShrink={0}
            >
              <TokenLogo
                sym={amountMode === "to" ? toToken.symbol : fromToken.symbol}
                size={18}
                src={amountMode === "to" ? toToken.logoUrl : fromToken.logoUrl}
                address={amountMode === "to" ? toToken.address : fromToken.address}
                chainId={amountMode === "to" ? toChain.id : fromChain.id}
              />
              <Text fontFamily="mono" fontSize="12.5px" fontWeight="700" color="var(--bt-ink)">
                {amountMode === "to" ? toToken.symbol : fromToken.symbol}
              </Text>
            </HStack>
          </Flex>

          {/* Slippage controls (clamped <= 3%) */}
          <Flex justify="space-between" align="center" pt={0.5}>
            <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
              Max slippage
            </Text>
            <HStack spacing={1}>
              {[
                { label: "0.5%", value: 0.005 },
                { label: "1%", value: 0.01 },
                { label: "2%", value: 0.02 },
              ].map((opt) => (
                <Button
                  key={opt.label}
                  size="xs"
                  h="22px"
                  px={2}
                  rounded="6px"
                  bg={
                    slippage === opt.value
                      ? "rgba(0, 82, 255, 0.18)"
                      : "var(--bt-surface)"
                  }
                  color={slippage === opt.value ? "#78A6FF" : "var(--bt-ink-muted)"}
                  border="1px solid"
                  borderColor={
                    slippage === opt.value ? "var(--bt-accent)" : "var(--bt-border)"
                  }
                  fontFamily="mono"
                  fontSize="10.5px"
                  onClick={() => setSlippage(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </HStack>
          </Flex>
        </Stack>
      </Box>

      {/* Live Quote Summary */}
      {isConnected && (
        <Box
          p={3}
          rounded="12px"
          bg="var(--bt-surface-2)"
          border="1px solid var(--bt-border)"
        >
          {isQuoting ? (
            <HStack spacing={2.5} justify="center" py={2}>
              <Spinner size="xs" color="var(--bt-accent)" />
              <Text fontSize="12.5px" color="var(--bt-ink-muted)">
                Quoting best route via LI.FI…
              </Text>
            </HStack>
          ) : quoteError ? (
            <Flex justify="space-between" align="center" gap={2}>
              <Text fontSize="12px" color="#F87171">
                {quoteError}
              </Text>
              <Button
                size="xs"
                h="26px"
                px={2.5}
                rounded="7px"
                bg="var(--bt-bg)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border)"
                onClick={fetchQuote}
              >
                Retry
              </Button>
            </Flex>
          ) : quote ? (
            <Stack spacing={2}>
              <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                <HStack spacing={1.5}>
                  <TokenLogo
                    sym={quote.fromToken.symbol}
                    size={16}
                    src={quote.fromToken.logoURI}
                    address={quote.fromToken.address}
                    chainId={quote.fromChainId}
                  />
                  <Text fontFamily="mono" fontSize="12.5px" fontWeight="700" color="var(--bt-ink)">
                    {quote.fromAmountFormatted} {quote.fromToken.symbol}
                  </Text>
                  <Text fontSize="12px" color="var(--bt-ink-muted)">
                    →
                  </Text>
                  <TokenLogo
                    sym={quote.toToken.symbol}
                    size={16}
                    src={quote.toToken.logoURI}
                    address={quote.toToken.address}
                    chainId={quote.toChainId}
                  />
                  <Text fontFamily="mono" fontSize="12.5px" fontWeight="700" color="#4ADE80">
                    {quote.toAmountFormatted} {quote.toToken.symbol}
                  </Text>
                </HStack>
                <HStack spacing={1.5}>
                  <Badge
                    px={2}
                    py={0.5}
                    rounded="full"
                    bg={
                      isQuoteExpired
                        ? "rgba(239, 68, 68, 0.16)"
                        : "rgba(34, 197, 94, 0.14)"
                    }
                    color={isQuoteExpired ? "#F87171" : "#4ADE80"}
                    fontFamily="mono"
                    fontSize="10px"
                    textTransform="none"
                  >
                    {isQuoteExpired ? "Expired" : `${secondsLeft}s`}
                  </Badge>
                  <Button
                    size="xs"
                    h="22px"
                    minW="22px"
                    px={1.5}
                    rounded="6px"
                    bg="var(--bt-bg)"
                    color="var(--bt-ink-muted)"
                    border="1px solid var(--bt-border)"
                    aria-label="Refresh quote"
                    onClick={fetchQuote}
                  >
                    <RiRefreshLine size={12} />
                  </Button>
                </HStack>
              </Flex>

              <Flex
                justify="space-between"
                align="center"
                gap={2}
                flexWrap="wrap"
                fontFamily="mono"
                fontSize="11px"
                color="var(--bt-ink-muted)"
              >
                <HStack spacing={1}>
                  <RiShieldCheckLine size={13} color="#4ADE80" />
                  <Text>
                    {quote.toolName} · Min {quote.toAmountMinFormatted}{" "}
                    {quote.toToken.symbol}
                  </Text>
                </HStack>
                <Text>
                  {quote.gasCostUSD ? `Gas ${quote.gasCostUSD}` : "Low gas"}
                  {quote.executionDurationSec > 0
                    ? ` · ~${quote.executionDurationSec}s`
                    : " · Instant"}
                </Text>
              </Flex>
            </Stack>
          ) : (
            <Text fontSize="12px" color="var(--bt-ink-muted)">
              Enter an amount to quote a single-tx swap &amp; deliver route.
            </Text>
          )}
        </Box>
      )}

      {/* Action Button */}
      {isConnected ? (
        <Button
          h="44px"
          w="100%"
          rounded="11px"
          bg="var(--bt-accent)"
          color="#FFFFFF"
          fontWeight="600"
          fontSize="14px"
          leftIcon={<RiSwapLine size={17} />}
          isLoading={isExecuting}
          loadingText={execStage || "Executing swap…"}
          isDisabled={!quote || isQuoting || isQuoteExpired}
          onClick={handleExecuteSwap}
          _hover={{ bg: "var(--bt-accent-hover)" }}
        >
          {isQuoteExpired
            ? "Quote expired — click refresh"
            : quote
            ? `${actionVerb || "Swap"} ${quote.fromAmountFormatted} ${quote.fromToken.symbol} → ${quote.toAmountFormatted} ${quote.toToken.symbol}`
            : actionVerb || "Swap & Pay"}
        </Button>
      ) : (
        <Flex justify="center" pt={1}>
          <ConnectWalletButton title="Connect wallet to Swap & Pay" />
        </Flex>
      )}
    </Stack>
  );
}
