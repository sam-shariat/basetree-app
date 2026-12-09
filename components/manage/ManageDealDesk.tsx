import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Input,
  Stack,
  Switch,
  Text,
  Textarea,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import {
  RiCheckLine,
  RiDeleteBin6Line,
  RiLockUnlockLine,
  RiSendPlane2Line,
  RiShieldCheckLine,
} from "react-icons/ri";
import { useAccount, useSignMessage } from "wagmi";
import { useAtom } from "jotai";
import { aiConfigAtom } from "core/atoms";
import {
  DEFAULT_DEAL_DESK_CATEGORIES,
  DEFAULT_DEAL_DESK_CONFIG,
  buildDealDeskAuthMessage,
  type DealDeskAuthAction,
  type SanitizedDealBrief,
} from "core/lib/ai/dealDesk";
import { truncAddress } from "core/utils";

interface Props {
  domainName: string;
}

const FEE_PRESETS = [
  { label: "Free", value: "" },
  { label: "$1 USDC", value: "1.00" },
  { label: "$5 USDC", value: "5.00" },
  { label: "$10 USDC", value: "10.00" },
] as const;

export default function ManageDealDesk({ domainName }: Props) {
  const toast = useToast();
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const dealDesk = aiConfig.dealDesk || DEFAULT_DEAL_DESK_CONFIG;

  const [webhookInput, setWebhookInput] = useState("");
  const [hasDestination, setHasDestination] = useState(false);
  const [maskedDestination, setMaskedDestination] = useState<string | null>(null);
  const [inboxCount, setInboxCount] = useState(0);
  const [inboxBriefs, setInboxBriefs] = useState<SanitizedDealBrief[] | null>(null);
  const [busyAction, setBusyAction] = useState<DealDeskAuthAction | null>(null);

  const loadMeta = useCallback(async () => {
    if (!domainName) return;
    try {
      const res = await fetch(
        `/api/ai/deal-desk/destination?name=${encodeURIComponent(domainName)}`
      );
      if (res.ok) {
        const data = await res.json();
        setHasDestination(Boolean(data.hasDestination));
        setMaskedDestination(data.maskedDestination || null);
        setInboxCount(Number(data.inboxCount || 0));
      }
    } catch {
      // non-fatal
    }
  }, [domainName]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const updateDealDesk = (patch: Partial<typeof dealDesk>) => {
    setAiConfig((prev) => ({
      ...prev,
      dealDesk: {
        ...(prev.dealDesk || DEFAULT_DEAL_DESK_CONFIG),
        ...patch,
      },
    }));
  };

  const toggleCategory = (cat: string) => {
    const cur = dealDesk.categories || [];
    const exists = cur.includes(cat);
    const next = exists
      ? cur.filter((c) => c !== cat)
      : [...cur, cat].slice(0, 6);
    updateDealDesk({
      categories: next.length > 0 ? next : [cat],
    });
  };

  const runSignedOwnerAction = async (
    action: DealDeskAuthAction,
    extraBody?: Record<string, any>
  ) => {
    if (!isConnected || !address) {
      toast({
        status: "warning",
        title: "Connect your Basename owner wallet first",
      });
      return null;
    }
    try {
      setBusyAction(action);
      const timestamp = Date.now();
      const message = buildDealDeskAuthMessage({
        basename: domainName,
        action,
        timestamp,
      });
      const signature = await signMessageAsync({ message });
      const res = await fetch("/api/ai/deal-desk/destination", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: domainName,
          action,
          address,
          timestamp,
          signature,
          ...(extraBody || {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Deal Desk action failed.");
      }
      return data;
    } catch (err: any) {
      toast({
        status: "error",
        title: "Deal Desk error",
        description: err?.shortMessage || err?.message || "Action cancelled.",
        duration: 5000,
        isClosable: true,
      });
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveDestination = async () => {
    if (!webhookInput.trim().startsWith("https://")) {
      toast({
        status: "warning",
        title: "Enter a public https:// Discord, Slack, or custom webhook URL",
      });
      return;
    }
    const data = await runSignedOwnerAction("save_destination", {
      webhookUrl: webhookInput.trim(),
    });
    if (data) {
      setHasDestination(true);
      setMaskedDestination(data.maskedDestination || null);
      setWebhookInput("");
      toast({
        status: "success",
        title: "Private webhook saved off-chain",
        description: "Never written to public ENS records.",
      });
    }
  };

  const handleTestDestination = async () => {
    const data = await runSignedOwnerAction("test_destination", {
      webhookUrl: webhookInput.trim() || undefined,
    });
    if (data?.delivered) {
      toast({
        status: "success",
        title: "Test notification delivered!",
        description: "Check your Discord / Slack / webhook channel.",
      });
    }
  };

  const handleClearDestination = async () => {
    const data = await runSignedOwnerAction("clear_destination");
    if (data) {
      setHasDestination(false);
      setMaskedDestination(null);
      toast({ status: "info", title: "Webhook disconnected" });
    }
  };

  const handleUnlockInbox = async () => {
    const data = await runSignedOwnerAction("list_inbox");
    if (data && Array.isArray(data.briefs)) {
      setInboxBriefs(data.briefs);
      setInboxCount(data.briefs.length);
    }
  };

  return (
    <Box
      p={4}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
    >
      <Stack spacing={3.5}>
        <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
          <HStack spacing={2}>
            <Text
              fontFamily="mono"
              fontSize="11px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              Inbound Deal Desk (Hire / Collaborate)
            </Text>
            <Badge
              px={2}
              py={0.5}
              rounded="full"
              bg={
                dealDesk.enabled
                  ? "rgba(34, 197, 94, 0.14)"
                  : "var(--bt-surface-2)"
              }
              color={dealDesk.enabled ? "#4ADE80" : "var(--bt-ink-muted)"}
              fontFamily="mono"
              fontSize="10px"
              textTransform="none"
            >
              {dealDesk.enabled ? "Active" : "Off"}
            </Badge>
          </HStack>
          <Switch
            size="sm"
            colorScheme="blue"
            isChecked={Boolean(dealDesk.enabled)}
            onChange={(e) => updateDealDesk({ enabled: e.target.checked })}
          />
        </Flex>

        <Text fontSize="12px" color="var(--bt-ink-muted)">
          Let visitors or AI agents submit structured collaboration &amp; hiring
          briefs verified with their Base wallet footprint and optional x402
          anti-spam deposit.
        </Text>

        {/* Inquiry Categories */}
        <Stack spacing={1.5}>
          <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
            Accepted Inquiry Categories
          </Text>
          <Wrap spacing={1.5}>
            {DEFAULT_DEAL_DESK_CATEGORIES.map((cat) => {
              const active = (dealDesk.categories || []).includes(cat);
              return (
                <WrapItem key={cat}>
                  <Button
                    size="xs"
                    h="30px"
                    px={2.5}
                    rounded="8px"
                    bg={active ? "rgba(0, 82, 255, 0.18)" : "var(--bt-bg)"}
                    color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                    border="1px solid"
                    borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
                    fontSize="11.5px"
                    fontWeight="600"
                    onClick={() => toggleCategory(cat)}
                  >
                    {cat}
                  </Button>
                </WrapItem>
              );
            })}
          </Wrap>
        </Stack>

        {/* Optional x402 Anti-Spam Fee & Min Budget */}
        <Flex gap={3} direction={["column", "row"]}>
          <Stack spacing={1.5} flex={1}>
            <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
              Anti-Spam x402 Deposit (Base USDC)
            </Text>
            <Wrap spacing={1.5}>
              {FEE_PRESETS.map((opt) => {
                const active = (dealDesk.introFeeUsdc || "") === opt.value;
                return (
                  <WrapItem key={opt.label}>
                    <Button
                      size="xs"
                      h="30px"
                      px={2.5}
                      rounded="8px"
                      bg={active ? "rgba(34, 197, 94, 0.16)" : "var(--bt-bg)"}
                      color={active ? "#4ADE80" : "var(--bt-ink-muted)"}
                      border="1px solid"
                      borderColor={
                        active ? "rgba(34, 197, 94, 0.45)" : "var(--bt-border)"
                      }
                      fontFamily="mono"
                      fontSize="11px"
                      onClick={() =>
                        updateDealDesk({
                          introFeeUsdc: opt.value || undefined,
                        })
                      }
                    >
                      {opt.label}
                    </Button>
                  </WrapItem>
                );
              })}
            </Wrap>
          </Stack>

          <Stack spacing={1.5} w={["100%", "160px"]}>
            <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
              Min Budget (USD)
            </Text>
            <Input
              h="32px"
              rounded="8px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="12px"
              placeholder="e.g. 2000"
              value={dealDesk.minBudgetUsd ?? ""}
              onChange={(e) => {
                const n = Number(e.currentTarget.value);
                updateDealDesk({
                  minBudgetUsd: Number.isFinite(n) && n > 0 ? Math.round(n) : undefined,
                });
              }}
            />
          </Stack>
        </Flex>

        {/* Qualifying prompt */}
        <Stack spacing={1.5}>
          <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
            Qualifying Prompt (optional)
          </Text>
          <Textarea
            rows={2}
            rounded="8px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontSize="12.5px"
            placeholder="e.g. Include GitHub repo link, target launch date, and USDC budget."
            value={dealDesk.qualifyingPrompt || ""}
            onChange={(e) =>
              updateDealDesk({ qualifyingPrompt: e.currentTarget.value })
            }
          />
        </Stack>

        {/* Private Server-Side Delivery Webhook (Never written to ENS!) */}
        <Stack
          spacing={2.5}
          p={3}
          rounded="11px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
            <HStack spacing={1.5}>
              <RiShieldCheckLine size={14} color="#4ADE80" />
              <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
                Private Delivery Webhook (Off-Chain Only)
              </Text>
            </HStack>
            {hasDestination && maskedDestination && (
              <Badge
                px={2}
                py={0.5}
                rounded="md"
                bg="rgba(34, 197, 94, 0.14)"
                color="#4ADE80"
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                {maskedDestination}
              </Badge>
            )}
          </Flex>
          <Text fontSize="11.5px" color="var(--bt-ink-muted)">
            Paste a Discord, Slack, or HTTPS webhook URL. Signed with your
            Basename owner wallet and stored privately server-side — never
            published on-chain.
          </Text>
          <Input
            h="36px"
            rounded="8px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontFamily="mono"
            fontSize="12px"
            placeholder="https://discord.com/api/webhooks/..."
            value={webhookInput}
            onChange={(e) => setWebhookInput(e.currentTarget.value)}
          />
          <HStack spacing={2} flexWrap="wrap">
            <Button
              size="xs"
              h="32px"
              px={3}
              rounded="8px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontSize="12px"
              fontWeight="600"
              leftIcon={<RiCheckLine size={14} />}
              isLoading={busyAction === "save_destination"}
              onClick={handleSaveDestination}
              _hover={{ bg: "var(--bt-accent-hover)" }}
            >
              Sign &amp; Save Webhook
            </Button>
            <Button
              size="xs"
              h="32px"
              px={3}
              rounded="8px"
              bg="var(--bt-surface)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              fontSize="12px"
              fontWeight="600"
              leftIcon={<RiSendPlane2Line size={13} />}
              isLoading={busyAction === "test_destination"}
              isDisabled={!hasDestination && !webhookInput.trim()}
              onClick={handleTestDestination}
            >
              Send Test
            </Button>
            {hasDestination && (
              <Button
                size="xs"
                h="32px"
                px={2.5}
                rounded="8px"
                variant="ghost"
                color="#F87171"
                fontSize="11.5px"
                leftIcon={<RiDeleteBin6Line size={13} />}
                isLoading={busyAction === "clear_destination"}
                onClick={handleClearDestination}
              >
                Remove
              </Button>
            )}
          </HStack>
        </Stack>

        {/* Private Owner-Signed Deal Desk Inbox */}
        <Stack
          spacing={2.5}
          p={3}
          rounded="11px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
            <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
              Private Deal Desk Inbox ({inboxCount})
            </Text>
            <Button
              size="xs"
              h="28px"
              px={3}
              rounded="7px"
              bg="var(--bt-surface)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              fontSize="11.5px"
              fontWeight="600"
              leftIcon={<RiLockUnlockLine size={13} />}
              isLoading={busyAction === "list_inbox"}
              onClick={handleUnlockInbox}
            >
              {inboxBriefs ? "Refresh Inbox" : "Sign to View Inbox"}
            </Button>
          </Flex>

          {inboxBriefs && inboxBriefs.length === 0 && (
            <Text fontSize="12px" color="var(--bt-ink-muted)">
              No inbound Deal Briefs yet. Visitors can submit briefs via your
              public AI agent chat.
            </Text>
          )}

          {inboxBriefs && inboxBriefs.length > 0 && (
            <Stack spacing={2} maxH="280px" overflowY="auto">
              {inboxBriefs.map((b) => (
                <Stack
                  key={b.id}
                  p={2.5}
                  spacing={1}
                  rounded="9px"
                  bg="var(--bt-surface)"
                  border="1px solid var(--bt-border)"
                >
                  <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                    <HStack spacing={1.5}>
                      <Badge
                        px={1.5}
                        py={0}
                        rounded="md"
                        bg="rgba(0, 82, 255, 0.16)"
                        color="#78A6FF"
                        fontFamily="mono"
                        fontSize="10px"
                        textTransform="none"
                      >
                        {b.category}
                      </Badge>
                      <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
                        {b.senderName || b.senderBasename || "Visitor"}
                      </Text>
                      {b.senderAddress && (
                        <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                          {truncAddress(b.senderAddress)}
                        </Text>
                      )}
                    </HStack>
                    <HStack spacing={1.5}>
                      {typeof b.senderVerifiedBaseTxCount === "number" && (
                        <Badge
                          px={1.5}
                          py={0}
                          rounded="md"
                          bg="rgba(34, 197, 94, 0.14)"
                          color="#4ADE80"
                          fontFamily="mono"
                          fontSize="9.5px"
                          textTransform="none"
                        >
                          {b.senderVerifiedBaseTxCount}+ Base txs
                        </Badge>
                      )}
                      {b.x402FeePaidUsdc && (
                        <Badge
                          px={1.5}
                          py={0}
                          rounded="md"
                          bg="rgba(34, 197, 94, 0.2)"
                          color="#4ADE80"
                          fontFamily="mono"
                          fontSize="9.5px"
                          textTransform="none"
                        >
                          Paid ${b.x402FeePaidUsdc}
                        </Badge>
                      )}
                    </HStack>
                  </Flex>
                  <Text fontSize="12px" color="var(--bt-ink)" lineHeight={1.45}>
                    {b.summary}
                  </Text>
                  <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                    Budget: {b.budget} · Timeline: {b.timeline} · Contact: {b.contact}
                  </Text>
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>
      </Stack>
    </Box>
  );
}
