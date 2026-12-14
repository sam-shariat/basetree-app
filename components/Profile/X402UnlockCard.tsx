import React, { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Stack,
  Text,
  useToast,
} from "@chakra-ui/react";
import {
  RiCheckLine,
  RiCloseLine,
  RiExternalLinkLine,
  RiLock2Line,
  RiShieldCheckLine,
  RiSwapLine,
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
import SwapToPayPanel from "components/Profile/SwapToPayPanel";
import { BASE_BUILDER_DATA_SUFFIX } from "core/lib/builderCode";
import {
  ERC20_TRANSFER_ABI,
  getDefaultUsdcToken,
  getNativeTokenOption,
} from "core/lib/payments";
import { truncAddress } from "core/utils";

export interface X402UnlockCardData {
  kind: "x402_unlock";
  basename: string;
  skillId: string;
  skillCommand: string;
  skillLabel: string;
  skillSummary?: string;
  amountUsdc: string;
  amountAtomic: string;
  payTo: string;
  asset: string;
  chainId: 8453;
  promptText: string;
  verificationError?: string;
}

interface Props {
  card: X402UnlockCardData;
  onUnlocked?: (txHash: string, card: X402UnlockCardData) => void;
}

export default function X402UnlockCard({ card, onUnlocked }: Props) {
  const toast = useToast();
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const basePublicClient = usePublicClient({ chainId: base.id });

  const [isPaying, setIsPaying] = useState(false);
  const [stage, setStage] = useState("");
  const [txHash, setTxHash] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [showSwap, setShowSwap] = useState(false);
  const [swapFundedNotice, setSwapFundedNotice] = useState(false);

  const usdcAddr = card.asset as Address;

  const { data: rawUsdcBalance, refetch: refetchUsdcBalance } = useReadContract({
    address: isAddress(card.asset) ? usdcAddr : undefined,
    abi: ERC20_TRANSFER_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: base.id,
    query: { enabled: Boolean(address && isConnected && isAddress(card.asset)) },
  });

  const formattedUsdcBal =
    typeof rawUsdcBalance === "bigint"
      ? Number(formatUnits(rawUsdcBalance, 6)).toFixed(2)
      : null;

  const requiredAtomic = BigInt(card.amountAtomic || "0");
  const hasInsufficientUsdc =
    Boolean(isConnected && typeof rawUsdcBalance === "bigint") &&
    (rawUsdcBalance as bigint) < requiredAtomic;

  const handlePayAndUnlock = async () => {
    if (!address || !isAddress(card.payTo) || !isAddress(card.asset)) return;

    try {
      setIsPaying(true);
      setTxHash("");

      if (walletChainId !== base.id) {
        setStage("Switching to Base…");
        await switchChainAsync({ chainId: base.id });
      }

      // AGENTS.md rule: always verify ERC-20 decimals() on-chain before encoding transfer
      let verifiedDecimals = 6;
      if (basePublicClient) {
        try {
          const dec = await basePublicClient.readContract({
            address: usdcAddr,
            abi: ERC20_TRANSFER_ABI,
            functionName: "decimals",
          });
          if (typeof dec === "number") verifiedDecimals = dec;
        } catch {
          verifiedDecimals = 6;
        }
      }

      const parsedAmount = parseUnits(card.amountUsdc, verifiedDecimals);
      setStage("Confirm USDC payment…");
      const hash = await writeContractAsync({
        address: usdcAddr,
        abi: ERC20_TRANSFER_ABI,
        functionName: "transfer",
        args: [card.payTo as Address, parsedAmount],
        chainId: base.id,
        dataSuffix: BASE_BUILDER_DATA_SUFFIX,
      });

      setTxHash(hash);
      setStage("Confirming on Base & unlocking…");

      if (basePublicClient) {
        const receipt = await basePublicClient.waitForTransactionReceipt({
          hash,
        });
        if (receipt.status !== "success") {
          throw new Error("Base USDC transfer reverted.");
        }
      }

      setUnlocked(true);
      toast({
        status: "success",
        title: `Unlocked ${card.skillCommand}`,
        description: `Paid $${card.amountUsdc} USDC on Base. Streaming response…`,
        duration: 4000,
      });
      onUnlocked?.(hash, card);
    } catch (err: any) {
      console.error("[basetree:x402] payment error:", err);
      toast({
        status: "error",
        title: "x402 payment failed",
        description:
          err?.shortMessage || err?.message || "Transaction rejected in wallet.",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsPaying(false);
      setStage("");
    }
  };

  return (
    <Box
      w="100%"
      p={4}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid"
      borderColor={
        unlocked ? "rgba(34, 197, 94, 0.45)" : "rgba(0, 82, 255, 0.45)"
      }
    >
      <Stack spacing={3}>
        {/* Header */}
        <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
          <HStack spacing={2}>
            <Box
              w="24px"
              h="24px"
              rounded="7px"
              bg={unlocked ? "rgba(34, 197, 94, 0.16)" : "rgba(0, 82, 255, 0.18)"}
              color={unlocked ? "#4ADE80" : "#78A6FF"}
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              {unlocked ? <RiCheckLine size={14} /> : <RiLock2Line size={13} />}
            </Box>
            <Text
              fontFamily="mono"
              fontSize="11px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              {unlocked ? "x402 Unlocked" : "HTTP 402 · Paid Skill"}
            </Text>
          </HStack>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg="rgba(0, 82, 255, 0.16)"
            color="#78A6FF"
            fontFamily="mono"
            fontSize="10.5px"
            textTransform="none"
          >
            x402 · Base USDC
          </Badge>
        </Flex>

        {/* Skill Info + Price */}
        <Flex
          p={3}
          rounded="11px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
          justify="space-between"
          align="center"
          gap={3}
          flexWrap="wrap"
        >
          <Stack spacing={0.5} minW={0} flex={1}>
            <HStack spacing={2}>
              <Text
                fontFamily="mono"
                fontSize="12.5px"
                fontWeight="700"
                color="#60A5FA"
              >
                {card.skillCommand}
              </Text>
              <Text
                fontSize="13.5px"
                fontWeight="600"
                color="var(--bt-ink)"
                noOfLines={1}
              >
                {card.skillLabel}
              </Text>
            </HStack>
            {card.skillSummary && (
              <Text fontSize="12px" color="var(--bt-ink-muted)" noOfLines={2}>
                {card.skillSummary}
              </Text>
            )}
          </Stack>

          <HStack
            spacing={2}
            px={2.5}
            py={1.5}
            rounded="9px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            flexShrink={0}
          >
            <TokenLogo
              sym="USDC"
              size={20}
              address={card.asset}
              chainId={8453}
              showChainBadge
            />
            <Text
              fontFamily="mono"
              fontSize="14px"
              fontWeight="700"
              color="var(--bt-ink)"
            >
              ${card.amountUsdc}
            </Text>
          </HStack>
        </Flex>

        {/* Payout Info & Balance */}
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
              100% direct to {card.basename} ({truncAddress(card.payTo)})
            </Text>
          </HStack>
          {formattedUsdcBal !== null && (
            <Text color={hasInsufficientUsdc ? "#F87171" : "var(--bt-ink-muted)"}>
              Base USDC: ${formattedUsdcBal}
            </Text>
          )}
        </Flex>

        {card.verificationError && !unlocked && (
          <Text fontSize="12px" color="#F87171">
            {card.verificationError}
          </Text>
        )}

        {hasInsufficientUsdc && !unlocked && (
          <Stack
            spacing={2}
            p={3}
            rounded="10px"
            bg="rgba(248, 113, 113, 0.08)"
            border="1px solid rgba(248, 113, 113, 0.25)"
          >
            <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
              <Text fontSize="12px" color="#FCA5A5">
                Need ${card.amountUsdc} USDC on Base Mainnet (wallet has $
                {formattedUsdcBal ?? "0.00"}).
              </Text>
              <Button
                size="sm"
                h="36px"
                px={3}
                rounded="8px"
                bg="var(--bt-bg)"
                color="#93B8FF"
                border="1px solid rgba(0, 82, 255, 0.45)"
                fontSize="12px"
                fontWeight="600"
                leftIcon={
                  showSwap ? <RiCloseLine size={15} /> : <RiSwapLine size={15} />
                }
                _hover={{ bg: "var(--bt-surface-2)" }}
                onClick={() => setShowSwap((v) => !v)}
              >
                {showSwap ? "Hide Swap" : `Swap to $${card.amountUsdc} Base USDC`}
              </Button>
            </Flex>
          </Stack>
        )}

        {swapFundedNotice && !hasInsufficientUsdc && !unlocked && (
          <Text fontSize="12px" fontWeight="600" color="#4ADE80">
            Base USDC topped up — click below to pay and unlock {card.skillCommand}.
          </Text>
        )}

        {showSwap && address && !unlocked && (
          <Box
            p={3}
            rounded="11px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
          >
            <SwapToPayPanel
              recipient={address}
              recipientHeading="Top up your Base wallet"
              recipientLabel="Your connected wallet (Base)"
              actionVerb="Swap to Base USDC"
              initialFromChain="base"
              initialFromToken={getNativeTokenOption(8453)}
              initialToChain="base"
              initialToToken={getDefaultUsdcToken(8453)}
              initialAmount={card.amountUsdc}
              amountMode="to"
              compact
              onSuccess={() => {
                refetchUsdcBalance();
                setShowSwap(false);
                setSwapFundedNotice(true);
                toast({
                  status: "success",
                  title: "Base USDC funded!",
                  description: `Click Pay $${card.amountUsdc} USDC on Base & Unlock to finish.`,
                  duration: 4500,
                });
              }}
            />
          </Box>
        )}

        {/* Action Footer */}
        {unlocked ? (
          <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
            <Text fontSize="12.5px" fontWeight="600" color="#4ADE80">
              Payment verified on Base — skill unlocked.
            </Text>
            {txHash && (
              <Button
                as="a"
                href={`https://basescan.org/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                size="sm"
                h="36px"
                px={3}
                rounded="8px"
                bg="var(--bt-bg)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border-strong)"
                fontFamily="mono"
                fontSize="12px"
                rightIcon={<RiExternalLinkLine size={13} />}
              >
                BaseScan
              </Button>
            )}
          </Flex>
        ) : isConnected ? (
          <Stack spacing={1.5}>
            <Button
              h="44px"
              w="100%"
              rounded="10px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontWeight="600"
              fontSize="14px"
              isLoading={isPaying}
              loadingText={stage || "Unlocking…"}
              isDisabled={hasInsufficientUsdc}
              onClick={handlePayAndUnlock}
              _hover={{ bg: "var(--bt-accent-hover)" }}
            >
              Pay ${card.amountUsdc} USDC on Base &amp; Unlock
            </Button>
            {!hasInsufficientUsdc && (
              <Flex justify="center">
                <Button
                  size="sm"
                  variant="ghost"
                  h="36px"
                  fontSize="11.5px"
                  color="var(--bt-ink-muted)"
                  leftIcon={<RiSwapLine size={13} />}
                  _hover={{ color: "var(--bt-ink)", bg: "transparent" }}
                  onClick={() => setShowSwap((v) => !v)}
                >
                  {showSwap ? "Hide token swap" : "Need Base USDC? Swap from another token"}
                </Button>
              </Flex>
            )}
          </Stack>
        ) : (
          <Flex justify="center" pt={0.5}>
            <ConnectWalletButton
              title={`Connect wallet to unlock ($${card.amountUsdc} USDC)`}
            />
          </Flex>
        )}
      </Stack>
    </Box>
  );
}
