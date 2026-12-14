import React, { useCallback, useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Spinner,
  Stack,
  Switch,
  Text,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiExternalLinkLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiSwapLine,
} from "react-icons/ri";
import {
  useAccount,
  useBalance,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { arbitrum, base, mainnet, optimism } from "wagmi/chains";
import { formatEther, formatUnits } from "viem";
import { ConnectWalletButton } from "components/walletConnect";
import { ChainLogo, TokenLogo } from "components/TokenLogo";
import SwapToPayPanel from "components/Profile/SwapToPayPanel";
import { BASE_BUILDER_DATA_SUFFIX } from "core/lib/builderCode";
import {
  clearStoredReferrer,
  getStoredReferrer,
} from "core/lib/billing/referralClient";
import {
  ERC20_TRANSFER_ABI,
  getDefaultUsdcToken,
  getNativeTokenOption,
} from "core/lib/payments";
import {
  BASENAME_REGISTRAR_CONTROLLER,
  SECONDS_PER_YEAR,
  UPGRADEABLE_REGISTRAR_CONTROLLER_ABI,
  buildBasenameRegisterRequest,
  clampRegistrationYears,
  computeBridgeTopUpEth,
  computeBufferedRegistrationValue,
  formatEthPrice,
  normalizeBasenameLabel,
  pickBestFundingChain,
  type BasenameAvailabilityResult,
  type FundingChainKey,
} from "core/lib/basenames/registrar";
import { MAIN_TLD } from "core/utils/constants";

const DURATION_OPTIONS = [1, 2, 3, 5] as const;
const BASE_USDC_ADDRESS =
  "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;

export interface RegisterBasenameCardProps {
  label: string;
  initialData?: Partial<BasenameAvailabilityResult>;
  compact?: boolean;
}

function fmtShortEth(val?: bigint): string {
  if (!val || val <= 0n) return "0";
  const n = Number(formatEther(val));
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < 0.0001) return "<0.0001";
  if (n < 0.01) return n.toFixed(4);
  return n.toFixed(3);
}

export default function RegisterBasenameCard({
  label,
  initialData,
  compact = false,
}: RegisterBasenameCardProps) {
  const toast = useToast();
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const basePublicClient = usePublicClient({ chainId: base.id });

  const normalized = normalizeBasenameLabel(label);
  const cleanLabel = normalized.label;
  const fullName = normalized.fullName || `${cleanLabel}.${MAIN_TLD}`;

  const [years, setYears] = useState<number>(() =>
    clampRegistrationYears(initialData?.years ?? 1)
  );
  const [setAsPrimary, setSetAsPrimary] = useState<boolean>(true);
  const [initBaseTreeProfile, setInitBaseTreeProfile] = useState<boolean>(true);
  const [showBridgePanel, setShowBridgePanel] = useState<boolean>(false);
  const [selectedFundingChain, setSelectedFundingChain] =
    useState<FundingChainKey | null>(null);
  const [bridgeKey, setBridgeKey] = useState<number>(0);

  const [quote, setQuote] = useState<BasenameAvailabilityResult | null>(() => {
    if (
      initialData &&
      typeof initialData.available === "boolean" &&
      initialData.priceWei
    ) {
      return {
        ok: true,
        label: cleanLabel,
        fullName,
        available: initialData.available,
        years: clampRegistrationYears(initialData.years ?? 1),
        durationSeconds:
          initialData.durationSeconds ||
          (
            BigInt(clampRegistrationYears(initialData.years ?? 1)) *
            SECONDS_PER_YEAR
          ).toString(),
        priceWei: initialData.priceWei,
        priceEth:
          initialData.priceEth || formatEthPrice(BigInt(initialData.priceWei)),
        priceUsd: initialData.priceUsd ?? null,
        ethUsdPrice: initialData.ethUsdPrice ?? null,
        feeMarkupBps: 0,
        controllerAddress: BASENAME_REGISTRAR_CONTROLLER,
        resolverAddress:
          initialData.resolverAddress ||
          "0x426fA03fB86E510d0Dd9F70335Cf102a98b10875",
      };
    }
    return null;
  });
  const [isLoadingQuote, setIsLoadingQuote] = useState<boolean>(false);
  const [quoteError, setQuoteError] = useState<string>("");

  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [txStage, setTxStage] = useState<string>("");
  const [txHash, setTxHash] = useState<string>("");
  const [registered, setRegistered] = useState<boolean>(false);

  const available = quote?.available ?? false;
  const checkMultiBalances = Boolean(address && isConnected && available);

  // Live Base ETH balance
  const {
    data: baseEthBalance,
    refetch: refetchBaseEth,
    isRefetching: isRefetchingBaseEth,
  } = useBalance({
    address,
    chainId: base.id,
    query: { enabled: Boolean(address && isConnected) },
  });

  // Live ETH balances on Optimism, Arbitrum, Ethereum + Base USDC so we can detect funds across chains
  const { data: opEthBalance } = useBalance({
    address,
    chainId: optimism.id,
    query: { enabled: checkMultiBalances },
  });
  const { data: arbEthBalance } = useBalance({
    address,
    chainId: arbitrum.id,
    query: { enabled: checkMultiBalances },
  });
  const { data: ethMainnetBalance } = useBalance({
    address,
    chainId: mainnet.id,
    query: { enabled: checkMultiBalances },
  });
  const { data: baseUsdcBalanceRaw } = useReadContract({
    address: BASE_USDC_ADDRESS,
    abi: ERC20_TRANSFER_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: base.id,
    query: { enabled: checkMultiBalances },
  });

  const refreshQuote = useCallback(
    async (targetLabel: string, targetYears: number) => {
      if (!targetLabel) return;
      setIsLoadingQuote(true);
      setQuoteError("");
      try {
        const res = await fetch(
          `/api/basenames/check?name=${encodeURIComponent(
            targetLabel
          )}&years=${targetYears}`
        );
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          setQuote(null);
          setQuoteError(data?.error || "Could not verify availability on Base.");
        } else {
          setQuote(data as BasenameAvailabilityResult);
        }
      } catch (err: any) {
        setQuoteError(
          err?.message || "Failed to reach Base Mainnet registrar."
        );
      } finally {
        setIsLoadingQuote(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!normalized.ok) {
      setQuote(null);
      setQuoteError(normalized.error || "Invalid Basename label.");
      return;
    }
    if (
      initialData &&
      initialData.label === cleanLabel &&
      clampRegistrationYears(initialData.years ?? 1) === years &&
      initialData.priceWei &&
      quote &&
      quote.label === cleanLabel &&
      quote.years === years
    ) {
      return;
    }
    refreshQuote(cleanLabel, years);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanLabel, years, normalized.ok]);

  const priceWeiBig = quote?.priceWei ? BigInt(quote.priceWei) : 0n;
  const bufferedValueBig = computeBufferedRegistrationValue(priceWeiBig, 200n);
  const currentBaseEthWei = baseEthBalance?.value ?? 0n;
  const hasInsufficientEth =
    Boolean(isConnected && baseEthBalance && priceWeiBig > 0n) &&
    currentBaseEthWei < bufferedValueBig;

  const formattedEthBal = baseEthBalance
    ? Number(formatEther(baseEthBalance.value)).toFixed(5)
    : null;

  const recommendedTopUpEth = useMemo(
    () =>
      computeBridgeTopUpEth({
        requiredWei: bufferedValueBig,
        currentBaseEthWei,
      }),
    [bufferedValueBig, currentBaseEthWei]
  );

  const bestDetectedChain = useMemo(
    () =>
      pickBestFundingChain(
        {
          optimismEthWei: opEthBalance?.value,
          arbitrumEthWei: arbEthBalance?.value,
          ethereumEthWei: ethMainnetBalance?.value,
          baseUsdcRaw:
            typeof baseUsdcBalanceRaw === "bigint" ? baseUsdcBalanceRaw : 0n,
        },
        bufferedValueBig
      ),
    [
      opEthBalance?.value,
      arbEthBalance?.value,
      ethMainnetBalance?.value,
      baseUsdcBalanceRaw,
      bufferedValueBig,
    ]
  );

  const detectedFundingOptions = useMemo(() => {
    const items: Array<{
      chainKey: FundingChainKey;
      label: string;
      balanceLabel: string;
      symbol: "ETH" | "USDC";
    }> = [];
    if (opEthBalance && opEthBalance.value > 0n) {
      items.push({
        chainKey: "optimism",
        label: "Optimism",
        balanceLabel: `${fmtShortEth(opEthBalance.value)} ETH`,
        symbol: "ETH",
      });
    }
    if (arbEthBalance && arbEthBalance.value > 0n) {
      items.push({
        chainKey: "arbitrum",
        label: "Arbitrum",
        balanceLabel: `${fmtShortEth(arbEthBalance.value)} ETH`,
        symbol: "ETH",
      });
    }
    if (ethMainnetBalance && ethMainnetBalance.value > 0n) {
      items.push({
        chainKey: "ethereum",
        label: "Ethereum",
        balanceLabel: `${fmtShortEth(ethMainnetBalance.value)} ETH`,
        symbol: "ETH",
      });
    }
    if (typeof baseUsdcBalanceRaw === "bigint" && baseUsdcBalanceRaw >= 100_000n) {
      const usdcVal = Number(formatUnits(baseUsdcBalanceRaw, 6)).toFixed(2);
      items.push({
        chainKey: "base",
        label: "Base",
        balanceLabel: `${usdcVal} USDC`,
        symbol: "USDC",
      });
    }
    return items;
  }, [
    opEthBalance,
    arbEthBalance,
    ethMainnetBalance,
    baseUsdcBalanceRaw,
  ]);

  const activeFundingChain: FundingChainKey =
    selectedFundingChain || bestDetectedChain || "optimism";

  const handleSelectFundingOption = (chainKey: FundingChainKey) => {
    setSelectedFundingChain(chainKey);
    setShowBridgePanel(true);
    setBridgeKey((k) => k + 1);
  };

  const handleBridgeSuccess = () => {
    toast({
      status: "info",
      title: "Base ETH bridge submitted",
      description:
        "Refreshing your Base ETH balance automatically — usually lands in 1–5s.",
      duration: 5000,
      isClosable: true,
    });
    refetchBaseEth();
    setTimeout(() => refetchBaseEth(), 2500);
    setTimeout(() => refetchBaseEth(), 6000);
    setTimeout(() => refetchBaseEth(), 12000);
  };

  // Auto-collapse bridge drawer once Base ETH arrives and covers registration
  useEffect(() => {
    if (!hasInsufficientEth && showBridgePanel && currentBaseEthWei >= bufferedValueBig && priceWeiBig > 0n) {
      setShowBridgePanel(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInsufficientEth]);

  const handleRegister = async () => {
    if (!address || !normalized.ok || !quote?.available) return;

    try {
      setIsRegistering(true);
      setTxHash("");

      if (walletChainId !== base.id) {
        setTxStage("Switching to Base Mainnet…");
        await switchChainAsync({ chainId: base.id });
      }

      const duration = BigInt(years) * SECONDS_PER_YEAR;
      let freshPriceWei = priceWeiBig;

      if (basePublicClient) {
        setTxStage("Verifying live Base price…");
        const [stillAvailable, livePrice] = await Promise.all([
          basePublicClient.readContract({
            address: BASENAME_REGISTRAR_CONTROLLER,
            abi: UPGRADEABLE_REGISTRAR_CONTROLLER_ABI,
            functionName: "available",
            args: [cleanLabel],
          }),
          basePublicClient.readContract({
            address: BASENAME_REGISTRAR_CONTROLLER,
            abi: UPGRADEABLE_REGISTRAR_CONTROLLER_ABI,
            functionName: "registerPrice",
            args: [cleanLabel, duration],
          }),
        ]);

        if (!stillAvailable) {
          throw new Error(`${fullName} was just registered by another wallet.`);
        }
        freshPriceWei = livePrice as bigint;
      }

      const valueToSend = computeBufferedRegistrationValue(freshPriceWei, 200n);
      const registerReq = buildBasenameRegisterRequest({
        label: cleanLabel,
        owner: address,
        years,
        setAsPrimary,
        initBaseTreeProfile,
      });

      setTxStage("Confirm in your wallet…");
      const hash = await writeContractAsync({
        address: BASENAME_REGISTRAR_CONTROLLER,
        abi: UPGRADEABLE_REGISTRAR_CONTROLLER_ABI,
        functionName: "register",
        args: [registerReq],
        value: valueToSend,
        chainId: base.id,
        dataSuffix: BASE_BUILDER_DATA_SUFFIX,
      });

      setTxHash(hash);
      setTxStage("Minting Basename on Base…");

      if (basePublicClient) {
        const receipt = await basePublicClient.waitForTransactionReceipt({
          hash,
        });
        if (receipt.status !== "success") {
          throw new Error("Transaction reverted on Base Mainnet.");
        }
      }

      setRegistered(true);
      toast({
        status: "success",
        title: `${fullName} registered!`,
        description: "Your Basename NFT and BaseTree agent are live on Base.",
        duration: 6000,
        isClosable: true,
      });

      const referrer = getStoredReferrer();
      if (referrer && address && referrer !== fullName.toLowerCase()) {
        fetch("/api/referrals/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            referrerBasename: referrer,
            referredBasename: fullName,
            referredWallet: address,
            txHash: hash,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.ok) {
              clearStoredReferrer();
              toast({
                status: "success",
                title: `+${data.referredCreditsAwarded} bonus AI messages unlocked!`,
                description: `Referral credited with ${referrer}.`,
                duration: 5000,
              });
            }
          })
          .catch(() => {});
      }
    } catch (err: any) {
      console.error("[basetree:register-basename] error:", err);
      toast({
        status: "error",
        title: "Registration failed",
        description:
          err?.shortMessage || err?.message || "Transaction rejected in wallet.",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsRegistering(false);
      setTxStage("");
    }
  };

  if (registered) {
    return (
      <Box
        p={compact ? 4 : 6}
        rounded="16px"
        bg="var(--bt-surface)"
        border="1px solid rgba(34, 197, 94, 0.45)"
      >
        <Center flexDir="column" textAlign="center" gap={3.5} py={2}>
          <Box
            w="50px"
            h="50px"
            rounded="full"
            bg="rgba(34, 197, 94, 0.16)"
            color="#4ADE80"
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            <RiCheckLine size={26} />
          </Box>
          <Stack spacing={1}>
            <Text
              fontFamily="mono"
              fontSize={compact ? "17px" : "20px"}
              fontWeight="700"
              color="var(--bt-ink)"
            >
              {fullName} is yours
            </Text>
            <Text fontSize="13.5px" color="var(--bt-ink-muted)" maxW="420px">
              Registered for {years} year{years === 1 ? "" : "s"} on Base Mainnet
              with 0% BaseTree fee. Your public AI agent and Studio are ready.
            </Text>
          </Stack>

          <HStack spacing={2.5} flexWrap="wrap" justify="center" pt={1}>
            <Button
              as={NextLink}
              href={`/name/${fullName}`}
              h="42px"
              px={5}
              rounded="10px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontWeight="600"
              fontSize="14px"
              rightIcon={<RiArrowRightLine size={16} />}
              _hover={{ bg: "var(--bt-accent-hover)" }}
            >
              Customize in Studio
            </Button>
            <Button
              as={NextLink}
              href={`/${fullName}`}
              h="42px"
              px={4}
              rounded="10px"
              bg="var(--bt-bg)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              fontWeight="600"
              fontSize="14px"
              _hover={{ bg: "var(--bt-surface-2)" }}
            >
              View Public Agent
            </Button>
            {txHash && (
              <Button
                as="a"
                href={`https://basescan.org/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                h="42px"
                px={3.5}
                rounded="10px"
                bg="transparent"
                color="var(--bt-ink-muted)"
                border="1px solid var(--bt-border)"
                fontFamily="mono"
                fontSize="12px"
                rightIcon={<RiExternalLinkLine size={13} />}
                _hover={{ color: "var(--bt-ink)" }}
              >
                BaseScan
              </Button>
            )}
          </HStack>
        </Center>
      </Box>
    );
  }

  if (quoteError && !isLoadingQuote) {
    return (
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid rgba(239, 68, 68, 0.35)"
      >
        <Text fontSize="13.5px" color="#F87171">
          {quoteError}
        </Text>
      </Box>
    );
  }

  const initialBridgeFromToken =
    activeFundingChain === "base"
      ? getDefaultUsdcToken(base.id)
      : getNativeTokenOption(
          activeFundingChain === "optimism"
            ? optimism.id
            : activeFundingChain === "arbitrum"
            ? arbitrum.id
            : mainnet.id
        );

  return (
    <Box
      p={compact ? 4 : 5}
      rounded="16px"
      bg="var(--bt-surface)"
      border="1px solid"
      borderColor={
        available ? "rgba(34, 197, 94, 0.42)" : "var(--bt-border-strong)"
      }
    >
      <Stack spacing={compact ? 3.5 : 4}>
        {/* Header Row */}
        <Flex
          direction={["column", "row"]}
          align={["flex-start", "center"]}
          justify="space-between"
          gap={3}
        >
          <Stack spacing={1}>
            <HStack spacing={2.5} flexWrap="wrap">
              <Box
                w="9px"
                h="9px"
                rounded="full"
                bg={
                  isLoadingQuote && !quote
                    ? "var(--bt-accent)"
                    : available
                    ? "#22C55E"
                    : "#EF4444"
                }
              />
              <Text
                fontFamily="mono"
                fontSize={compact ? "16px" : "19px"}
                fontWeight="700"
                color="var(--bt-ink)"
              >
                {fullName}
              </Text>
              {quote && (
                <Badge
                  px={2}
                  py={0.5}
                  rounded="full"
                  bg={
                    available
                      ? "rgba(34, 197, 94, 0.14)"
                      : "rgba(239, 68, 68, 0.14)"
                  }
                  color={available ? "#4ADE80" : "#F87171"}
                  fontFamily="mono"
                  fontSize="10.5px"
                  textTransform="none"
                >
                  {available ? "Available" : "Registered"}
                </Badge>
              )}
            </HStack>
            <HStack spacing={1.5} color="var(--bt-ink-muted)" fontSize="12.5px">
              <ChainLogo chain="base" size={14} />
              <Text>
                {available
                  ? "Direct Base Mainnet registration · 0% BaseTree fee"
                  : "Already claimed on Base Mainnet"}
              </Text>
            </HStack>
          </Stack>

          {!available && quote && (
            <HStack spacing={2}>
              <Button
                as={NextLink}
                href={`/${fullName}`}
                h="38px"
                px={3.5}
                rounded="10px"
                bg="var(--bt-bg)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border-strong)"
                fontSize="13px"
                fontWeight="600"
                _hover={{ bg: "var(--bt-surface-2)" }}
              >
                View Agent
              </Button>
              <Button
                as={NextLink}
                href={`/name/${fullName}`}
                h="38px"
                px={3.5}
                rounded="10px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                fontSize="13px"
                fontWeight="600"
                _hover={{ bg: "var(--bt-accent-hover)" }}
              >
                Manage
              </Button>
            </HStack>
          )}
        </Flex>

        {/* Registration Checkout Controls (only when available) */}
        {available && quote && (
          <>
            {/* Duration Picker */}
            <Stack spacing={1.5}>
              <Text
                fontFamily="mono"
                fontSize="10.5px"
                textTransform="uppercase"
                letterSpacing="0.08em"
                color="var(--bt-ink-muted)"
              >
                Registration Duration
              </Text>
              <HStack spacing={2}>
                {DURATION_OPTIONS.map((yr) => {
                  const active = years === yr;
                  return (
                    <Button
                      key={yr}
                      flex={1}
                      size="sm"
                      h="36px"
                      rounded="9px"
                      bg={active ? "rgba(0, 82, 255, 0.18)" : "var(--bt-bg)"}
                      color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                      border="1px solid"
                      borderColor={
                        active ? "var(--bt-accent)" : "var(--bt-border)"
                      }
                      fontFamily="mono"
                      fontSize="12.5px"
                      fontWeight="600"
                      _hover={{ borderColor: "var(--bt-accent)", color: "#FFFFFF" }}
                      onClick={() => setYears(yr)}
                    >
                      {yr} yr{yr === 1 ? "" : "s"}
                    </Button>
                  );
                })}
              </HStack>
            </Stack>

            {/* Live Price Box */}
            <Flex
              p={3.5}
              rounded="12px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border)"
              align="center"
              justify="space-between"
              gap={3}
              flexWrap="wrap"
            >
              <HStack spacing={2.5}>
                <TokenLogo sym="ETH" size={26} chainId={8453} showChainBadge />
                <Stack spacing={0}>
                  <HStack spacing={2}>
                    {isLoadingQuote ? (
                      <Spinner size="xs" color="var(--bt-accent)" />
                    ) : (
                      <Text
                        fontFamily="mono"
                        fontSize={compact ? "16px" : "18px"}
                        fontWeight="700"
                        color="var(--bt-ink)"
                      >
                        {quote.priceEth} ETH
                      </Text>
                    )}
                    {quote.priceUsd !== null && !isLoadingQuote && (
                      <Text
                        fontFamily="mono"
                        fontSize="13px"
                        color="var(--bt-ink-muted)"
                      >
                        (≈ ${quote.priceUsd.toFixed(2)})
                      </Text>
                    )}
                  </HStack>
                  <Text fontSize="11.5px" color="var(--bt-ink-muted)">
                    Exact Base registrar price · 0% markup · excess ETH auto-refunded
                  </Text>
                </Stack>
              </HStack>

              {formattedEthBal !== null && (
                <HStack spacing={1.5}>
                  <Text
                    fontFamily="mono"
                    fontSize="11.5px"
                    color={hasInsufficientEth ? "#F87171" : "var(--bt-ink-muted)"}
                  >
                    Base ETH: {formattedEthBal}
                  </Text>
                  <Button
                    size="xs"
                    h="22px"
                    minW="22px"
                    px={1}
                    rounded="6px"
                    bg="var(--bt-surface)"
                    color="var(--bt-ink-muted)"
                    border="1px solid var(--bt-border)"
                    aria-label="Refresh Base ETH balance"
                    isLoading={isRefetchingBaseEth}
                    onClick={() => refetchBaseEth()}
                  >
                    <RiRefreshLine size={12} />
                  </Button>
                </HStack>
              )}
            </Flex>

            {/* Multichain Balance Detection & 1-Click Bridge to Base ETH */}
            {isConnected && address && (hasInsufficientEth || showBridgePanel) && (
              <Box
                p={3.5}
                rounded="12px"
                bg="rgba(0, 82, 255, 0.06)"
                border="1px solid"
                borderColor={
                  hasInsufficientEth
                    ? "rgba(0, 82, 255, 0.4)"
                    : "var(--bt-border-strong)"
                }
              >
                <Stack spacing={3}>
                  <Flex
                    justify="space-between"
                    align={["flex-start", "center"]}
                    direction={["column", "row"]}
                    gap={2}
                  >
                    <Stack spacing={0.5}>
                      <Text fontSize="13px" fontWeight="700" color="var(--bt-ink)">
                        {hasInsufficientEth
                          ? "Not enough ETH on Base — fund from another chain"
                          : "Bridge or swap to Base ETH"}
                      </Text>
                      <Text fontSize="12px" color="var(--bt-ink-muted)">
                        {detectedFundingOptions.length > 0
                          ? "Detected balances in your connected wallet — pick one to bridge ETH directly to Base (~1s):"
                          : "Bridge ETH from Optimism, Arbitrum, or Ethereum — or swap any Base token into Base ETH:"}
                      </Text>
                    </Stack>
                    <Button
                      size="xs"
                      h="28px"
                      px={3}
                      rounded="8px"
                      bg={showBridgePanel ? "var(--bt-surface)" : "var(--bt-accent)"}
                      color="#FFFFFF"
                      border="1px solid"
                      borderColor={
                        showBridgePanel ? "var(--bt-border-strong)" : "var(--bt-accent)"
                      }
                      fontSize="11.5px"
                      fontWeight="600"
                      leftIcon={<RiSwapLine size={13} />}
                      flexShrink={0}
                      onClick={() => setShowBridgePanel((v) => !v)}
                    >
                      {showBridgePanel ? "Hide Bridge" : "Bridge ETH to Base"}
                    </Button>
                  </Flex>

                  {/* Detected multichain balances in the user's wallet */}
                  {detectedFundingOptions.length > 0 && (
                    <Wrap spacing={1.5}>
                      {detectedFundingOptions.map((opt) => {
                        const active =
                          showBridgePanel && activeFundingChain === opt.chainKey;
                        return (
                          <WrapItem key={`fund-${opt.chainKey}`}>
                            <Button
                              size="xs"
                              h="30px"
                              px={2.5}
                              rounded="8px"
                              bg={
                                active
                                  ? "rgba(0, 82, 255, 0.22)"
                                  : "var(--bt-surface)"
                              }
                              color="var(--bt-ink)"
                              border="1px solid"
                              borderColor={
                                active
                                  ? "var(--bt-accent)"
                                  : "var(--bt-border-strong)"
                              }
                              fontFamily="mono"
                              fontSize="11.5px"
                              fontWeight="600"
                              gap={1.5}
                              _hover={{ borderColor: "var(--bt-accent)" }}
                              onClick={() =>
                                handleSelectFundingOption(opt.chainKey)
                              }
                            >
                              <ChainLogo chain={opt.chainKey} size={14} />
                              <Text>{opt.label}:</Text>
                              <Text color="#4ADE80">{opt.balanceLabel}</Text>
                            </Button>
                          </WrapItem>
                        );
                      })}
                    </Wrap>
                  )}

                  {/* Embedded LI.FI Bridge / Swap to user's own Base wallet */}
                  {showBridgePanel && (
                    <Box
                      pt={1}
                      borderTop="1px solid var(--bt-border)"
                    >
                      <SwapToPayPanel
                        key={`claim-bridge-${activeFundingChain}-${bridgeKey}`}
                        compact
                        recipient={address}
                        recipientLabel="Your Base Wallet"
                        recipientHeading="Receive on Base"
                        actionVerb="Bridge"
                        initialFromChain={activeFundingChain}
                        initialFromToken={initialBridgeFromToken}
                        initialToChain="base"
                        initialToToken={getNativeTokenOption(base.id)}
                        initialAmount={recommendedTopUpEth}
                        amountMode="to"
                        onSuccess={handleBridgeSuccess}
                      />
                    </Box>
                  )}
                </Stack>
              </Box>
            )}

            {/* On-chain Registration Options */}
            <Stack spacing={2}>
              <Flex
                px={3}
                py={2}
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                align="center"
                justify="space-between"
                gap={3}
              >
                <Stack spacing={0}>
                  <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                    Set as primary Base name
                  </Text>
                  <Text fontSize="11.5px" color="var(--bt-ink-muted)">
                    Resolve your wallet address back to {fullName} across Base apps.
                  </Text>
                </Stack>
                <Switch
                  isChecked={setAsPrimary}
                  onChange={(e) => setSetAsPrimary(e.target.checked)}
                  colorScheme="blue"
                  size="sm"
                />
              </Flex>

              <Flex
                px={3}
                py={2}
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                align="center"
                justify="space-between"
                gap={3}
              >
                <Stack spacing={0}>
                  <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                    Initialize BaseTree profile on mint
                  </Text>
                  <Text fontSize="11.5px" color="var(--bt-ink-muted)">
                    Bind your Base address &amp; display record atomically in the same tx.
                  </Text>
                </Stack>
                <Switch
                  isChecked={initBaseTreeProfile}
                  onChange={(e) => setInitBaseTreeProfile(e.target.checked)}
                  colorScheme="blue"
                  size="sm"
                />
              </Flex>
            </Stack>

            {/* Primary Register CTA */}
            {isConnected ? (
              <Stack spacing={2}>
                <Button
                  minH="46px"
                  h="auto"
                  w="100%"
                  px={4}
                  py={2.5}
                  whiteSpace="normal"
                  textAlign="center"
                  rounded="11px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  fontWeight="600"
                  fontSize={["13px", "14.5px"]}
                  lineHeight="1.3"
                  isLoading={isRegistering}
                  loadingText={txStage || "Registering…"}
                  isDisabled={isLoadingQuote || hasInsufficientEth}
                  onClick={handleRegister}
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                >
                  {hasInsufficientEth
                    ? `Need Base ETH to register (${quote.priceEth} ETH)`
                    : `Register ${fullName} (${quote.priceEth} ETH)`}
                </Button>
                {!hasInsufficientEth && !showBridgePanel && (
                  <Flex justify="flex-end">
                    <Button
                      size="xs"
                      variant="link"
                      color="var(--bt-ink-muted)"
                      fontFamily="mono"
                      fontSize="11px"
                      leftIcon={<RiSwapLine size={12} />}
                      _hover={{ color: "#60A5FA" }}
                      onClick={() => setShowBridgePanel(true)}
                    >
                      Bridge / top up Base ETH from another chain
                    </Button>
                  </Flex>
                )}
              </Stack>
            ) : (
              <Flex justify="center" pt={1}>
                <ConnectWalletButton
                  title={`Connect wallet to register ${fullName}`}
                />
              </Flex>
            )}

            <Flex
              justify="space-between"
              align="center"
              gap={2}
              flexWrap="wrap"
              fontFamily="mono"
              fontSize="10.5px"
              color="var(--bt-ink-muted)"
            >
              <HStack spacing={1}>
                <RiShieldCheckLine size={13} color="#4ADE80" />
                <Text>
                  Official Base UpgradeableRegistrarController · Non-custodial
                </Text>
              </HStack>
              <Box
                as="a"
                href={`https://basescan.org/address/${BASENAME_REGISTRAR_CONTROLLER}`}
                target="_blank"
                rel="noopener noreferrer"
                color="#60A5FA"
                _hover={{ textDecoration: "underline" }}
              >
                0xa7d2…b322
              </Box>
            </Flex>
          </>
        )}
      </Stack>
    </Box>
  );
}
