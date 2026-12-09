import React, { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Input,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import {
  RiCheckLine,
  RiSendPlane2Line,
  RiShieldCheckLine,
} from "react-icons/ri";
import {
  useAccount,
  usePublicClient,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { base } from "wagmi/chains";
import { isAddress, parseUnits, type Address } from "viem";
import { ConnectWalletButton } from "components/walletConnect";
import { TokenLogo } from "components/TokenLogo";
import { BASE_BUILDER_DATA_SUFFIX } from "core/lib/builderCode";
import { ERC20_TRANSFER_ABI } from "core/lib/payments";
import { X402_BASE_USDC_ADDRESS } from "core/lib/x402";
import { truncAddress } from "core/utils";

export interface DealBriefCardData {
  kind: "deal_brief";
  basename: string;
  recipient: string;
  category: string;
  summary: string;
  budget: string;
  timeline: string;
  contact: string;
  senderName?: string;
  categories: string[];
  introFeeUsdc?: string;
  minBudgetUsd?: number;
}

interface Props {
  card: DealBriefCardData;
}

export default function DealBriefCard({ card }: Props) {
  const toast = useToast();
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const basePublicClient = usePublicClient({ chainId: base.id });

  const [category, setCategory] = useState(
    card.category || card.categories[0] || "Advisory"
  );
  const [summary, setSummary] = useState(card.summary || "");
  const [budget, setBudget] = useState(card.budget || "");
  const [timeline, setTimeline] = useState(card.timeline || "");
  const [contact, setContact] = useState(card.contact || "");
  const [senderName, setSenderName] = useState(card.senderName || "");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stage, setStage] = useState("");
  const [submittedInfo, setSubmittedInfo] = useState<{
    briefId: string;
    webhookDelivered: boolean;
    verifiedBaseTxCount: number | null;
    x402FeePaidUsdc: string | null;
  } | null>(null);

  const requiresFee = Boolean(card.introFeeUsdc);

  const handleSubmit = async () => {
    if (summary.trim().length < 10) {
      toast({
        status: "warning",
        title: "Add a short brief (at least 10 characters)",
      });
      return;
    }
    if (contact.trim().length < 3) {
      toast({
        status: "warning",
        title: "Add your Telegram, X, email, or Farcaster handle",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      let paymentTxHash: string | undefined;

      if (requiresFee && card.introFeeUsdc) {
        if (!isConnected || !address) {
          toast({
            status: "warning",
            title: "Connect your wallet to pay the anti-spam USDC deposit",
          });
          setIsSubmitting(false);
          return;
        }
        if (!isAddress(card.recipient)) {
          throw new Error("Recipient does not have a valid Base payout address.");
        }

        if (walletChainId !== base.id) {
          setStage("Switching to Base Mainnet…");
          await switchChainAsync({ chainId: base.id });
        }

        // Verify ERC-20 decimals() on-chain before transfer encoding (AGENTS.md)
        let verifiedDecimals = 6;
        if (basePublicClient) {
          try {
            const dec = await basePublicClient.readContract({
              address: X402_BASE_USDC_ADDRESS,
              abi: ERC20_TRANSFER_ABI,
              functionName: "decimals",
            });
            if (typeof dec === "number") verifiedDecimals = dec;
          } catch {
            verifiedDecimals = 6;
          }
        }

        const atomic = parseUnits(card.introFeeUsdc, verifiedDecimals);
        setStage(`Confirm $${card.introFeeUsdc} USDC deposit…`);
        const hash = await writeContractAsync({
          address: X402_BASE_USDC_ADDRESS,
          abi: ERC20_TRANSFER_ABI,
          functionName: "transfer",
          args: [card.recipient as Address, atomic],
          chainId: base.id,
          dataSuffix: BASE_BUILDER_DATA_SUFFIX,
        });

        setStage("Confirming on Base…");
        if (basePublicClient) {
          const receipt = await basePublicClient.waitForTransactionReceipt({
            hash,
          });
          if (receipt.status !== "success") {
            throw new Error("Base USDC deposit reverted.");
          }
        }
        paymentTxHash = hash;
      }

      setStage("Delivering verified brief…");
      const res = await fetch("/api/ai/deal-desk/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(paymentTxHash ? { "X-PAYMENT": paymentTxHash } : {}),
        },
        body: JSON.stringify({
          basename: card.basename,
          category,
          summary,
          budget,
          timeline,
          contact,
          senderName,
          senderAddress: isConnected && address ? address : undefined,
          paymentTxHash,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.verificationError ||
            data?.error ||
            "Could not deliver Deal Brief."
        );
      }

      setSubmittedInfo({
        briefId: data.briefId,
        webhookDelivered: Boolean(data.webhookDelivered),
        verifiedBaseTxCount: data.verifiedBaseTxCount ?? null,
        x402FeePaidUsdc: data.x402FeePaidUsdc ?? null,
      });
      toast({
        status: "success",
        title: `Deal Brief delivered to ${card.basename}`,
        duration: 4500,
      });
    } catch (err: any) {
      toast({
        status: "error",
        title: "Submission failed",
        description: err?.shortMessage || err?.message || "Please try again.",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
      setStage("");
    }
  };

  if (submittedInfo) {
    return (
      <Box
        w="100%"
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid rgba(34, 197, 94, 0.45)"
      >
        <Center flexDir="column" textAlign="center" gap={2.5} py={2}>
          <Box
            w="42px"
            h="42px"
            rounded="full"
            bg="rgba(34, 197, 94, 0.16)"
            color="#4ADE80"
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            <RiCheckLine size={22} />
          </Box>
          <Text fontSize="15px" fontWeight="700" color="var(--bt-ink)">
            Verified Brief Sent to {card.basename}
          </Text>
          <Text fontSize="12.5px" color="var(--bt-ink-muted)" maxW="340px">
            Saved in {card.basename}&apos;s private Deal Desk Inbox
            {submittedInfo.webhookDelivered
              ? " and forwarded to their live notification channel."
              : "."}
          </Text>
          <HStack spacing={2} flexWrap="wrap" justify="center">
            {typeof submittedInfo.verifiedBaseTxCount === "number" && (
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg="rgba(0, 82, 255, 0.16)"
                color="#78A6FF"
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                Wallet Verified · {submittedInfo.verifiedBaseTxCount}+ Base txs
              </Badge>
            )}
            {submittedInfo.x402FeePaidUsdc && (
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg="rgba(34, 197, 94, 0.14)"
                color="#4ADE80"
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                x402 Deposit · ${submittedInfo.x402FeePaidUsdc} USDC
              </Badge>
            )}
          </HStack>
        </Center>
      </Box>
    );
  }

  return (
    <Box
      w="100%"
      p={4}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border-strong)"
    >
      <Stack spacing={3}>
        <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Verified Deal Brief · {card.basename}
          </Text>
          {requiresFee && card.introFeeUsdc ? (
            <HStack
              spacing={1.5}
              px={2}
              py={0.5}
              rounded="full"
              bg="rgba(34, 197, 94, 0.14)"
              border="1px solid rgba(34, 197, 94, 0.35)"
            >
              <TokenLogo sym="USDC" size={13} chainId={8453} />
              <Text fontFamily="mono" fontSize="10.5px" fontWeight="600" color="#4ADE80">
                ${card.introFeeUsdc} USDC deposit
              </Text>
            </HStack>
          ) : (
            <Badge
              px={2}
              py={0.5}
              rounded="full"
              bg="rgba(0, 82, 255, 0.16)"
              color="#78A6FF"
              fontFamily="mono"
              fontSize="10px"
              textTransform="none"
            >
              Direct Inbox
            </Badge>
          )}
        </Flex>

        <SimpleGrid columns={[1, 2]} spacing={2.5}>
          <Stack spacing={1}>
            <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
              CATEGORY
            </Text>
            <Select
              size="sm"
              h="36px"
              rounded="8px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              sx={{ option: { background: "#10151E", color: "#F4F6FA" } }}
            >
              {Array.from(new Set([category, ...card.categories])).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </Stack>
          <Stack spacing={1}>
            <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
              YOUR CONTACT (X / TG / EMAIL)
            </Text>
            <Input
              size="sm"
              h="36px"
              rounded="8px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              placeholder="@handle or email"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          </Stack>
        </SimpleGrid>

        <SimpleGrid columns={[1, 2]} spacing={2.5}>
          <Stack spacing={1}>
            <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
              BUDGET{card.minBudgetUsd ? ` (MIN $${card.minBudgetUsd})` : ""}
            </Text>
            <Input
              size="sm"
              h="36px"
              rounded="8px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              placeholder="$3,000 USDC"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </Stack>
          <Stack spacing={1}>
            <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
              TIMELINE
            </Text>
            <Input
              size="sm"
              h="36px"
              rounded="8px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              placeholder="Next 2 weeks"
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
            />
          </Stack>
        </SimpleGrid>

        <Stack spacing={1}>
          <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
            BRIEF / SCOPE
          </Text>
          <Textarea
            rows={2}
            rounded="8px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontSize="13px"
            placeholder="Describe scope, deliverables, and context…"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </Stack>

        <Flex
          justify="space-between"
          align="center"
          gap={2}
          flexWrap="wrap"
          fontFamily="mono"
          fontSize="11px"
          color="var(--bt-ink-muted)"
        >
          <HStack spacing={1.5}>
            <RiShieldCheckLine size={13} color={isConnected ? "#4ADE80" : "#8E9BB0"} />
            <Text>
              {isConnected && address
                ? `Attaching verified Base wallet ${truncAddress(address)}`
                : "Optional: connect wallet to attach on-chain reputation"}
            </Text>
          </HStack>
          <Input
            size="xs"
            h="26px"
            w="140px"
            rounded="6px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border)"
            color="var(--bt-ink)"
            placeholder="Your name / org"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
          />
        </Flex>

        {requiresFee && !isConnected ? (
          <Flex justify="center">
            <ConnectWalletButton
              title={`Connect wallet ($${card.introFeeUsdc} USDC deposit)`}
            />
          </Flex>
        ) : (
          <Button
            h="40px"
            w="100%"
            rounded="10px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            fontSize="13.5px"
            fontWeight="600"
            leftIcon={<RiSendPlane2Line size={15} />}
            isLoading={isSubmitting}
            loadingText={stage || "Sending…"}
            onClick={handleSubmit}
            _hover={{ bg: "var(--bt-accent-hover)" }}
          >
            {requiresFee && card.introFeeUsdc
              ? `Pay $${card.introFeeUsdc} USDC & Send Brief`
              : "Confirm & Send Deal Brief"}
          </Button>
        )}
      </Stack>
    </Box>
  );
}
