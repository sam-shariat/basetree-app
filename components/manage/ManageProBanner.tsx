import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Progress,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiExternalLinkLine,
  RiShieldCheckLine,
} from "react-icons/ri";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { base } from "wagmi/chains";
import { formatUnits, isAddress, parseUnits, type Address } from "viem";
import { ConnectWalletButton } from "components/walletConnect";
import { TokenLogo } from "components/TokenLogo";
import { BASE_BUILDER_DATA_SUFFIX } from "core/lib/builderCode";
import { ERC20_TRANSFER_ABI } from "core/lib/payments";
import {
  PRO_BASE_USDC_ADDRESS,
  PRO_PLAN_OPTIONS,
  type BillingPlanCycle,
} from "core/lib/billing/plans";
import type { BasenameBillingStatus } from "core/lib/billing/usage";
import { truncAddress } from "core/utils";

interface Props {
  domainName: string;
}

const PRO_HIGHLIGHTS = [
  "Unlimited hosted AI chat (2,000+ msgs/mo fair-use vs 30/mo Free)",
  "Unlimited Studio AI Profile Builder Copilot generations",
  "Up to 10 custom /skills + 5 custom HTTPS webhook tools",
  "0% BaseTree fee on x402 paid agent skills (100% direct USDC)",
  "0% markup on Basename registration (exact Base protocol cost)",
];

export default function ManageProBanner({ domainName }: Props) {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const basePublicClient = usePublicClient({ chainId: base.id });

  const [status, setStatus] = useState<BasenameBillingStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedCycle, setSelectedCycle] = useState<BillingPlanCycle>("monthly");
  const [isPaying, setIsPaying] = useState(false);
  const [payStage, setPayStage] = useState("");
  const [lastTxHash, setLastTxHash] = useState("");

  const loadStatus = useCallback(async () => {
    if (!domainName) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/billing/status?name=${encodeURIComponent(domainName)}`
      );
      if (res.ok) {
        const data = await res.json();
        setStatus(data as BasenameBillingStatus);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [domainName]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const { data: rawUsdcBalance } = useReadContract({
    address: PRO_BASE_USDC_ADDRESS,
    abi: ERC20_TRANSFER_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: base.id,
    query: { enabled: Boolean(address && isConnected && isOpen) },
  });

  const planOption = PRO_PLAN_OPTIONS[selectedCycle];
  const formattedUsdcBal =
    typeof rawUsdcBalance === "bigint"
      ? Number(formatUnits(rawUsdcBalance, 6)).toFixed(2)
      : null;
  const requiredAtomic = parseUnits(planOption.priceUsdc, 6);
  const hasInsufficientUsdc =
    Boolean(isConnected && typeof rawUsdcBalance === "bigint") &&
    (rawUsdcBalance as bigint) < requiredAtomic;

  const handleSubscribe = async () => {
    const treasury = status?.treasuryAddress;
    if (!address || !treasury || !isAddress(treasury)) return;

    try {
      setIsPaying(true);
      setLastTxHash("");

      if (walletChainId !== base.id) {
        setPayStage("Switching to Base Mainnet…");
        await switchChainAsync({ chainId: base.id });
      }

      // AGENTS.md rule: always read on-chain decimals() before encoding ERC-20 transfer
      let verifiedDecimals = 6;
      if (basePublicClient) {
        try {
          const dec = await basePublicClient.readContract({
            address: PRO_BASE_USDC_ADDRESS,
            abi: ERC20_TRANSFER_ABI,
            functionName: "decimals",
          });
          if (typeof dec === "number") verifiedDecimals = dec;
        } catch {
          verifiedDecimals = 6;
        }
      }

      const amountUnits = parseUnits(planOption.priceUsdc, verifiedDecimals);
      setPayStage(`Confirm $${planOption.priceUsdc} USDC in wallet…`);
      const hash = await writeContractAsync({
        address: PRO_BASE_USDC_ADDRESS,
        abi: ERC20_TRANSFER_ABI,
        functionName: "transfer",
        args: [treasury as Address, amountUnits],
        chainId: base.id,
        dataSuffix: BASE_BUILDER_DATA_SUFFIX,
      });

      setLastTxHash(hash);
      setPayStage("Confirming Base USDC receipt…");
      if (basePublicClient) {
        const receipt = await basePublicClient.waitForTransactionReceipt({
          hash,
        });
        if (receipt.status !== "success") {
          throw new Error("Base USDC transaction reverted.");
        }
      }

      setPayStage("Activating BaseTree Pro…");
      const actRes = await fetch("/api/billing/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: domainName,
          plan: selectedCycle,
          txHash: hash,
        }),
      });
      const actData = await actRes.json();
      if (!actRes.ok || !actData?.ok) {
        throw new Error(actData?.error || "Failed to activate BaseTree Pro.");
      }

      setStatus(actData.status as BasenameBillingStatus);
      toast({
        status: "success",
        title: `BaseTree Pro activated for ${domainName}!`,
        description: `${planOption.label} unlocked via Base USDC.`,
        duration: 6000,
        isClosable: true,
      });
      onClose();
    } catch (err: any) {
      console.error("[basetree:pro-subscribe] error:", err);
      toast({
        status: "error",
        title: "Subscription failed",
        description:
          err?.shortMessage || err?.message || "Transaction rejected in wallet.",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsPaying(false);
      setPayStage("");
    }
  };

  if (!domainName) return null;

  const isPro = Boolean(status?.isPro);
  const chatUsed = status?.chatUsed ?? 0;
  const chatLimit = status?.chatLimit ?? 30;
  const copilotUsed = status?.copilotUsed ?? 0;
  const copilotLimit = status?.copilotLimit ?? 3;
  const chatPct = Math.min(100, Math.round((chatUsed / Math.max(1, chatLimit)) * 100));

  const expiryLabel = status?.subscription?.expiresAt
    ? new Date(status.subscription.expiresAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <>
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid"
        borderColor={
          isPro ? "rgba(34, 197, 94, 0.42)" : "rgba(0, 82, 255, 0.35)"
        }
      >
        <Stack spacing={3}>
          <Flex
            justify="space-between"
            align={["flex-start", "center"]}
            direction={["column", "row"]}
            gap={2.5}
          >
            <Stack spacing={0.5}>
              <HStack spacing={2}>
                <Text
                  fontFamily="mono"
                  fontSize="11px"
                  textTransform="uppercase"
                  letterSpacing="0.08em"
                  color="var(--bt-ink-muted)"
                >
                  AI Agent Plan &amp; Metering
                </Text>
                <Badge
                  px={2}
                  py={0.5}
                  rounded="full"
                  bg={
                    isPro
                      ? "rgba(34, 197, 94, 0.16)"
                      : "rgba(0, 82, 255, 0.16)"
                  }
                  color={isPro ? "#4ADE80" : "#78A6FF"}
                  fontFamily="mono"
                  fontSize="10px"
                  textTransform="none"
                >
                  {isPro ? "BaseTree Pro" : "Free Tier"}
                </Badge>
              </HStack>
              <Text fontSize="12.5px" color="var(--bt-ink-muted)">
                {isPro && expiryLabel
                  ? `Active through ${expiryLabel} · 2,000+ monthly AI messages & unlimited Studio Copilot.`
                  : "Core Basename profile editing & minting are always free (0% fee). Upgrade to Pro for unlimited hosted AI."}
              </Text>
            </Stack>

            <Button
              size="sm"
              h="36px"
              px={4}
              rounded="9px"
              bg={isPro ? "var(--bt-bg)" : "var(--bt-accent)"}
              color="#FFFFFF"
              border="1px solid"
              borderColor={isPro ? "var(--bt-border-strong)" : "var(--bt-accent)"}
              fontSize="12.5px"
              fontWeight="600"
              rightIcon={<RiArrowRightLine size={14} />}
              flexShrink={0}
              _hover={{
                bg: isPro ? "var(--bt-surface-2)" : "var(--bt-accent-hover)",
              }}
              onClick={onOpen}
            >
              {isPro ? "Extend Pro" : "Upgrade to Pro ($9/mo)"}
            </Button>
          </Flex>

          {loading && !status ? (
            <HStack spacing={2}>
              <Spinner size="xs" color="var(--bt-accent)" />
              <Text fontSize="12px" color="var(--bt-ink-muted)">
                Loading monthly AI usage…
              </Text>
            </HStack>
          ) : (
            <Stack spacing={2}>
              <Flex justify="space-between" align="center" fontFamily="mono" fontSize="11.5px">
                <Text color="var(--bt-ink)">
                  Visitor AI Chat: <strong>{chatUsed}</strong> / {chatLimit} this month
                </Text>
                <Text color="var(--bt-ink-muted)">
                  Copilot: {copilotUsed} / {isPro ? "∞" : copilotLimit}
                </Text>
              </Flex>
              <Progress
                value={chatPct}
                size="xs"
                rounded="full"
                bg="var(--bt-bg)"
                colorScheme={
                  chatPct >= 95 ? "red" : isPro ? "green" : "blue"
                }
              />
            </Stack>
          )}
        </Stack>
      </Box>

      {/* BaseTree Pro Base USDC Checkout Modal */}
      <Modal isOpen={isOpen} onClose={onClose} isCentered size="lg">
        <ModalOverlay bg="rgba(0, 0, 0, 0.74)" backdropFilter="blur(6px)" />
        <ModalContent
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border-strong)"
          rounded="16px"
          color="var(--bt-ink)"
        >
          <ModalHeader
            fontFamily="heading"
            fontSize="18px"
            borderBottom="1px solid var(--bt-border)"
          >
            Upgrade {domainName} to BaseTree Pro
          </ModalHeader>
          <ModalCloseButton color="var(--bt-ink-muted)" />
          <ModalBody py={5}>
            <Stack spacing={4}>
              {/* Plan Cycle Selector */}
              <SimpleGrid columns={2} spacing={2.5}>
                {(["monthly", "annual"] as const).map((cycle) => {
                  const opt = PRO_PLAN_OPTIONS[cycle];
                  const active = selectedCycle === cycle;
                  return (
                    <Box
                      key={cycle}
                      as="button"
                      type="button"
                      textAlign="left"
                      p={3.5}
                      rounded="12px"
                      bg={active ? "rgba(0, 82, 255, 0.14)" : "var(--bt-bg)"}
                      border="1px solid"
                      borderColor={
                        active ? "var(--bt-accent)" : "var(--bt-border-strong)"
                      }
                      onClick={() => setSelectedCycle(cycle)}
                    >
                      <Flex justify="space-between" align="center" mb={1}>
                        <Text fontSize="13px" fontWeight="700" color="var(--bt-ink)">
                          {opt.label}
                        </Text>
                        {opt.savingsBadge && (
                          <Badge
                            px={1.5}
                            py={0}
                            rounded="md"
                            bg="rgba(34, 197, 94, 0.16)"
                            color="#4ADE80"
                            fontFamily="mono"
                            fontSize="9.5px"
                            textTransform="none"
                          >
                            {opt.savingsBadge}
                          </Badge>
                        )}
                      </Flex>
                      <HStack spacing={1.5} align="baseline">
                        <Text
                          fontFamily="mono"
                          fontSize="20px"
                          fontWeight="700"
                          color="var(--bt-ink)"
                        >
                          ${opt.priceUsdc}
                        </Text>
                        <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                          USDC / {opt.durationDays}d
                        </Text>
                      </HStack>
                    </Box>
                  );
                })}
              </SimpleGrid>

              {/* Entitlements List */}
              <Stack
                spacing={2}
                p={3.5}
                rounded="12px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
              >
                {PRO_HIGHLIGHTS.map((item) => (
                  <HStack key={item} spacing={2} align="flex-start">
                    <Box color="#4ADE80" mt="2px" flexShrink={0}>
                      <RiCheckLine size={15} />
                    </Box>
                    <Text fontSize="12.5px" color="var(--bt-ink)">
                      {item}
                    </Text>
                  </HStack>
                ))}
              </Stack>

              {/* Base USDC Checkout Summary */}
              <Flex
                p={3}
                rounded="11px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                justify="space-between"
                align="center"
                gap={2}
                flexWrap="wrap"
              >
                <HStack spacing={2}>
                  <TokenLogo
                    sym="USDC"
                    size={22}
                    address={PRO_BASE_USDC_ADDRESS}
                    chainId={8453}
                    showChainBadge
                  />
                  <Stack spacing={0}>
                    <Text fontFamily="mono" fontSize="13px" fontWeight="700" color="var(--bt-ink)">
                      ${planOption.priceUsdc} USDC on Base
                    </Text>
                    {status?.treasuryAddress && (
                      <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                        Treasury: {truncAddress(status.treasuryAddress)}
                      </Text>
                    )}
                  </Stack>
                </HStack>
                {formattedUsdcBal !== null && (
                  <Text
                    fontFamily="mono"
                    fontSize="11.5px"
                    color={hasInsufficientUsdc ? "#F87171" : "var(--bt-ink-muted)"}
                  >
                    Base USDC: ${formattedUsdcBal}
                  </Text>
                )}
              </Flex>

              {hasInsufficientUsdc && (
                <Text fontSize="12px" color="#F87171">
                  Insufficient Base USDC balance (need ${planOption.priceUsdc} USDC).
                </Text>
              )}

              {isConnected ? (
                <Button
                  h="44px"
                  w="100%"
                  rounded="11px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  fontWeight="600"
                  fontSize="14px"
                  isLoading={isPaying}
                  loadingText={payStage || "Activating Pro…"}
                  isDisabled={hasInsufficientUsdc || !status?.treasuryAddress}
                  onClick={handleSubscribe}
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                >
                  Pay ${planOption.priceUsdc} USDC on Base &amp; Activate Pro
                </Button>
              ) : (
                <Flex justify="center">
                  <ConnectWalletButton title="Connect wallet to upgrade" />
                </Flex>
              )}

              <Flex
                justify="space-between"
                align="center"
                fontFamily="mono"
                fontSize="10.5px"
                color="var(--bt-ink-muted)"
              >
                <HStack spacing={1}>
                  <RiShieldCheckLine size={13} color="#4ADE80" />
                  <Text>Verified on-chain Base USDC · No recurring auto-charge</Text>
                </HStack>
                {lastTxHash && (
                  <Button
                    as="a"
                    href={`https://basescan.org/tx/${lastTxHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="xs"
                    variant="link"
                    color="#60A5FA"
                    rightIcon={<RiExternalLinkLine size={11} />}
                  >
                    BaseScan
                  </Button>
                )}
              </Flex>
            </Stack>
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
}
