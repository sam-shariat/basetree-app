import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Collapse,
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
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiExternalLinkLine,
  RiFileCopyLine,
  RiInboxArchiveLine,
  RiLockUnlockLine,
  RiNotification3Line,
  RiRefreshLine,
  RiSendPlane2Line,
  RiShieldCheckLine,
} from "react-icons/ri";
import { useAccount, useSignMessage } from "wagmi";
import { useAtom } from "jotai";
import { aiConfigAtom, inboxCountAtom } from "core/atoms";
import {
  DEFAULT_DEAL_DESK_CATEGORIES,
  DEFAULT_DEAL_DESK_CONFIG,
  buildDealDeskAuthMessage,
  type DealDeskAuthAction,
  type SanitizedDealBrief,
} from "core/lib/ai/dealDesk";
import {
  getBrowserNotificationPermission,
  getInboxAlertsEnabled,
  isBrowserNotificationSupported,
  setInboxAlertsEnabled,
  setLastSeenInboxCount,
  showInboxBrowserNotification,
  type InboxNotificationPermission,
} from "core/lib/ai/inboxNotifications";
import { truncAddress } from "core/utils";
import { TokenLogo } from "components/TokenLogo";

interface Props {
  domainName: string;
  forceOpenKey?: number;
}

const FEE_PRESETS = [
  { label: "Free", value: "" },
  { label: "$1 USDC", value: "1.00" },
  { label: "$5 USDC", value: "5.00" },
  { label: "$10 USDC", value: "10.00" },
] as const;

function formatBriefDate(raw?: string | number) {
  if (raw === undefined || raw === null || raw === "") return "";
  const ms = typeof raw === "number" ? raw : Date.parse(raw);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function ManageDealDesk({ domainName, forceOpenKey = 0 }: Props) {
  const toast = useToast();
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const dealDesk = aiConfig.dealDesk || DEFAULT_DEAL_DESK_CONFIG;
  const isDeskActive = dealDesk.enabled !== false;

  // Collapsible card defaults CLOSED (feature itself defaults ON)
  const [expanded, setExpanded] = useState(false);

  const [webhookInput, setWebhookInput] = useState("");
  const [hasDestination, setHasDestination] = useState(false);
  const [maskedDestination, setMaskedDestination] = useState<string | null>(null);
  const [inboxCount, setInboxCount] = useAtom(inboxCountAtom);
  const [inboxBriefs, setInboxBriefs] = useState<SanitizedDealBrief[] | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [copiedContactId, setCopiedContactId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<DealDeskAuthAction | null>(null);

  // Browser notification state
  const [notifSupported, setNotifSupported] = useState(false);
  const [notifPermission, setNotifPermission] =
    useState<InboxNotificationPermission>("default");
  const [alertsEnabled, setAlertsEnabled] = useState(false);

  useEffect(() => {
    if (forceOpenKey > 0) setExpanded(true);
  }, [forceOpenKey]);

  useEffect(() => {
    setNotifSupported(isBrowserNotificationSupported());
    const perm = getBrowserNotificationPermission();
    setNotifPermission(perm);
    setAlertsEnabled(getInboxAlertsEnabled(domainName) && perm === "granted");
  }, [domainName]);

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
    const next = exists ? cur.filter((c) => c !== cat) : [...cur, cat].slice(0, 6);
    updateDealDesk({
      categories: next.length > 0 ? next : [cat],
    });
  };

  const handleToggleBrowserAlerts = async (wantEnable: boolean) => {
    if (!notifSupported) {
      toast({
        status: "info",
        title: "Browser notifications unavailable",
        description: "Your current browser does not support desktop notifications.",
      });
      return;
    }

    if (!wantEnable) {
      setInboxAlertsEnabled(domainName, false);
      setAlertsEnabled(false);
      toast({ status: "info", title: "Browser notifications paused for this Basename" });
      return;
    }

    try {
      const perm =
        notifPermission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      setNotifPermission(perm);

      if (perm !== "granted") {
        setInboxAlertsEnabled(domainName, false);
        setAlertsEnabled(false);
        toast({
          status: "warning",
          title: perm === "denied" ? "Notifications blocked by browser" : "Permission dismissed",
          description:
            perm === "denied"
              ? "Allow notifications for this site in your browser settings to enable alerts."
              : "Allow browser permission to receive new request alerts.",
        });
        return;
      }

      setInboxAlertsEnabled(domainName, true);
      setLastSeenInboxCount(domainName, inboxCount);
      setAlertsEnabled(true);
      showInboxBrowserNotification({
        domainName,
        title: `Requests Inbox alerts active · ${domainName}`,
        body: "We'll alert you here whenever a visitor sends a new request.",
        onClick: () => setExpanded(true),
      });
      toast({ status: "success", title: "Browser notifications enabled" });
    } catch {
      toast({ status: "error", title: "Could not enable browser notifications" });
    }
  };

  const handleTestBrowserAlert = () => {
    const sent = showInboxBrowserNotification({
      domainName,
      title: `New request test · ${domainName}`,
      body: `Sample alert — your Requests Inbox currently holds ${inboxCount} ${
        inboxCount === 1 ? "request" : "requests"
      }.`,
      onClick: () => setExpanded(true),
    });
    if (sent) {
      toast({ status: "success", title: "Test browser notification sent" });
    } else {
      toast({
        status: "warning",
        title: "Permission required",
        description: "Turn on Browser Notifications first.",
      });
    }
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
        throw new Error(data?.error || "Requests Inbox action failed.");
      }
      return data;
    } catch (err: any) {
      toast({
        status: "error",
        title: "Requests Inbox error",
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
      setLastSeenInboxCount(domainName, data.briefs.length);
    }
  };

  const copyBriefContact = (briefId: string, contact: string) => {
    navigator.clipboard?.writeText(contact).catch(() => {});
    setCopiedContactId(briefId);
    toast({ status: "success", title: "Contact copied", duration: 1600 });
    setTimeout(() => setCopiedContactId((cur) => (cur === briefId ? null : cur)), 1600);
  };

  const inboxCategories = useMemo(() => {
    if (!inboxBriefs || inboxBriefs.length === 0) return [];
    return ["All", ...Array.from(new Set(inboxBriefs.map((b) => b.category)))];
  }, [inboxBriefs]);

  const visibleBriefs = useMemo(() => {
    if (!inboxBriefs) return [];
    if (categoryFilter === "All") return inboxBriefs;
    return inboxBriefs.filter((b) => b.category === categoryFilter);
  }, [inboxBriefs, categoryFilter]);

  return (
    <Box
      id="deal-desk-inbox"
      p={4}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid"
      borderColor={inboxCount > 0 ? "rgba(0, 82, 255, 0.45)" : "var(--bt-border)"}
    >
      {/* Collapsible Header Bar */}
      <Flex justify="space-between" align="center" gap={2}>
        <Flex
          as="button"
          type="button"
          flex={1}
          minW={0}
          minH="44px"
          align="center"
          justify="space-between"
          gap={2}
          textAlign="left"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          <Stack spacing={0.5} minW={0}>
            <HStack spacing={2} flexWrap="wrap">
              <RiInboxArchiveLine size={16} color="#60A5FA" />
              <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
                Requests Inbox
              </Text>
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg={inboxCount > 0 ? "rgba(0, 82, 255, 0.2)" : "var(--bt-surface-2)"}
                color={inboxCount > 0 ? "#93B8FF" : "var(--bt-ink-muted)"}
                fontFamily="mono"
                fontSize="10.5px"
                textTransform="none"
              >
                {inboxCount} {inboxCount === 1 ? "request" : "requests"}
              </Badge>
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg={isDeskActive ? "rgba(34, 197, 94, 0.14)" : "var(--bt-surface-2)"}
                color={isDeskActive ? "#4ADE80" : "var(--bt-ink-muted)"}
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                {isDeskActive ? "Active" : "Paused"}
              </Badge>
              {alertsEnabled && (
                <Badge
                  px={2}
                  py={0.5}
                  rounded="full"
                  bg="rgba(0, 82, 255, 0.14)"
                  color="#78A6FF"
                  fontFamily="mono"
                  fontSize="10px"
                  textTransform="none"
                >
                  Alerts ON
                </Badge>
              )}
            </HStack>
            <Text fontSize="12px" color="var(--bt-ink-muted)" noOfLines={1}>
              Hiring, advisory &amp; collaboration inquiries with optional browser alerts
            </Text>
          </Stack>

          <Box color="var(--bt-ink-muted)" flexShrink={0} px={1}>
            {expanded ? <RiArrowUpSLine size={20} /> : <RiArrowDownSLine size={20} />}
          </Box>
        </Flex>

        <Box pl={2} borderLeft="1px solid var(--bt-border)" flexShrink={0}>
          <Switch
            size="sm"
            colorScheme="blue"
            aria-label="Enable Direct Requests Inbox"
            isChecked={isDeskActive}
            onChange={(e) => updateDealDesk({ enabled: e.target.checked })}
          />
        </Box>
      </Flex>

      <Collapse in={expanded} animateOpacity>
        <Stack spacing={4} pt={4} mt={3} borderTop="1px solid var(--bt-border)">
          {/* 1. Prominent Owner-Signed Private Inbox */}
          <Stack
            spacing={3}
            p={3.5}
            rounded="12px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
          >
            <Flex justify="space-between" align="center" gap={3} flexWrap="wrap">
              <Stack spacing={0.5} flex={1} minW="200px">
                <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                  {inboxBriefs
                    ? `Showing ${visibleBriefs.length} ${
                        visibleBriefs.length === 1 ? "request" : "requests"
                      }`
                    : inboxCount > 0
                    ? `${inboxCount} verified hiring & collab ${
                        inboxCount === 1 ? "request" : "requests"
                      } waiting`
                    : "Private hiring, audit & collab requests"}
                </Text>
                <Text fontSize="12px" color="var(--bt-ink-muted)">
                  Stored privately off-chain — sign a free wallet check to view messages.
                </Text>
              </Stack>

              <Button
                size="sm"
                h="40px"
                px={4}
                rounded="9px"
                bg={inboxBriefs ? "var(--bt-surface)" : "var(--bt-accent)"}
                color={inboxBriefs ? "var(--bt-ink)" : "#FFFFFF"}
                border="1px solid"
                borderColor={inboxBriefs ? "var(--bt-border-strong)" : "var(--bt-accent)"}
                fontSize="12.5px"
                fontWeight="600"
                leftIcon={
                  inboxBriefs ? <RiRefreshLine size={15} /> : <RiLockUnlockLine size={15} />
                }
                _hover={{
                  bg: inboxBriefs ? "var(--bt-surface-2)" : "var(--bt-accent-hover)",
                }}
                isLoading={busyAction === "list_inbox"}
                onClick={handleUnlockInbox}
              >
                {inboxBriefs
                  ? "Refresh Inbox"
                  : inboxCount > 0
                  ? `Unlock Inbox (${inboxCount})`
                  : "Sign to Check Inbox"}
              </Button>
            </Flex>

            {inboxBriefs && inboxCategories.length > 2 && (
              <Wrap spacing={1.5}>
                {inboxCategories.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <WrapItem key={cat}>
                      <Button
                        size="sm"
                        h="36px"
                        px={3}
                        rounded="8px"
                        bg={active ? "rgba(0, 82, 255, 0.18)" : "var(--bt-surface)"}
                        color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                        border="1px solid"
                        borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
                        fontSize="12px"
                        fontWeight="600"
                        onClick={() => setCategoryFilter(cat)}
                      >
                        {cat}
                      </Button>
                    </WrapItem>
                  );
                })}
              </Wrap>
            )}

            {inboxBriefs && inboxBriefs.length === 0 && (
              <Box
                p={3.5}
                rounded="10px"
                bg="var(--bt-surface)"
                border="1px dashed var(--bt-border-strong)"
              >
                <Text fontSize="12.5px" color="var(--bt-ink-muted)">
                  No requests yet. Visitors can send a request anytime using <code>/hire</code> in your AI chat.
                </Text>
              </Box>
            )}

            {visibleBriefs.length > 0 && (
              <Stack spacing={2.5} maxH="340px" overflowY="auto">
                {visibleBriefs.map((b) => (
                  <Stack
                    key={b.id}
                    p={3.5}
                    spacing={2}
                    rounded="10px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border)"
                  >
                    <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                      <HStack spacing={2} flexWrap="wrap">
                        <Badge
                          px={2}
                          py={0.5}
                          rounded="md"
                          bg="rgba(0, 82, 255, 0.16)"
                          color="#93B8FF"
                          fontFamily="mono"
                          fontSize="10.5px"
                          textTransform="none"
                        >
                          {b.category}
                        </Badge>
                        <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                          {b.senderName || b.senderBasename || "Visitor"}
                        </Text>
                        {b.senderBasename && (
                          <Button
                            as="a"
                            href={`/${encodeURIComponent(b.senderBasename)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            size="xs"
                            h="26px"
                            px={2}
                            rounded="6px"
                            variant="ghost"
                            color="#60A5FA"
                            fontFamily="mono"
                            fontSize="10.5px"
                            rightIcon={<RiExternalLinkLine size={11} />}
                          >
                            {b.senderBasename}
                          </Button>
                        )}
                        {b.senderAddress && (
                          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                            {truncAddress(b.senderAddress)}
                          </Text>
                        )}
                      </HStack>

                      <HStack spacing={1.5} flexWrap="wrap">
                        {typeof b.senderVerifiedBaseTxCount === "number" && (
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
                            {b.senderVerifiedBaseTxCount}+ Base txs
                          </Badge>
                        )}
                        {b.x402FeePaidUsdc && (
                          <Badge
                            px={2}
                            py={0.5}
                            rounded="md"
                            bg="rgba(34, 197, 94, 0.2)"
                            color="#4ADE80"
                            fontFamily="mono"
                            fontSize="10px"
                            textTransform="none"
                          >
                            Paid ${b.x402FeePaidUsdc} USDC
                          </Badge>
                        )}
                        {formatBriefDate(b.createdAt) && (
                          <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                            {formatBriefDate(b.createdAt)}
                          </Text>
                        )}
                      </HStack>
                    </Flex>

                    <Text fontSize="13px" color="var(--bt-ink)" lineHeight={1.5}>
                      {b.summary}
                    </Text>

                    <Flex
                      pt={1.5}
                      borderTop="1px solid var(--bt-border)"
                      justify="space-between"
                      align="center"
                      gap={2}
                      flexWrap="wrap"
                    >
                      <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                        Budget: {b.budget} · Timeline: {b.timeline} · Contact: {b.contact}
                      </Text>
                      <Button
                        size="sm"
                        h="36px"
                        px={3}
                        rounded="8px"
                        bg="var(--bt-bg)"
                        color="var(--bt-ink)"
                        border="1px solid var(--bt-border-strong)"
                        fontSize="12px"
                        fontWeight="600"
                        leftIcon={
                          copiedContactId === b.id ? (
                            <RiCheckLine size={14} color="#4ADE80" />
                          ) : (
                            <RiFileCopyLine size={14} />
                          )
                        }
                        onClick={() => copyBriefContact(b.id, b.contact)}
                      >
                        {copiedContactId === b.id ? "Copied" : "Copy contact"}
                      </Button>
                    </Flex>
                  </Stack>
                ))}
              </Stack>
            )}
          </Stack>

          {/* 2. Browser Notifications for Requests Inbox */}
          <Stack
            spacing={2.5}
            p={3.5}
            rounded="11px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border)"
          >
            <Flex justify="space-between" align="center" gap={3} flexWrap="wrap">
              <HStack spacing={2} minW={0} flex={1}>
                <RiNotification3Line size={16} color="#60A5FA" />
                <Stack spacing={0}>
                  <HStack spacing={2}>
                    <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                      Browser Notifications
                    </Text>
                    <Badge
                      px={2}
                      py={0.5}
                      rounded="full"
                      bg={
                        !notifSupported
                          ? "var(--bt-surface-2)"
                          : alertsEnabled
                          ? "rgba(34, 197, 94, 0.14)"
                          : notifPermission === "denied"
                          ? "rgba(248, 113, 113, 0.14)"
                          : "var(--bt-surface-2)"
                      }
                      color={
                        !notifSupported
                          ? "var(--bt-ink-muted)"
                          : alertsEnabled
                          ? "#4ADE80"
                          : notifPermission === "denied"
                          ? "#FCA5A5"
                          : "var(--bt-ink-muted)"
                      }
                      fontFamily="mono"
                      fontSize="10px"
                      textTransform="none"
                    >
                      {!notifSupported
                        ? "Unsupported"
                        : alertsEnabled
                        ? "Enabled"
                        : notifPermission === "denied"
                        ? "Blocked"
                        : "Off"}
                    </Badge>
                  </HStack>
                  <Text fontSize="12px" color="var(--bt-ink-muted)">
                    Get desktop browser alerts whenever a new request arrives in Studio.
                  </Text>
                </Stack>
              </HStack>

              <HStack spacing={2}>
                {alertsEnabled && (
                  <Button
                    size="sm"
                    h="36px"
                    px={3}
                    rounded="8px"
                    bg="var(--bt-surface)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border-strong)"
                    fontSize="12px"
                    fontWeight="600"
                    onClick={handleTestBrowserAlert}
                  >
                    Test Alert
                  </Button>
                )}
                <Switch
                  size="sm"
                  colorScheme="blue"
                  aria-label="Enable browser notifications for Requests Inbox"
                  isDisabled={!notifSupported}
                  isChecked={alertsEnabled}
                  onChange={(e) => handleToggleBrowserAlerts(e.target.checked)}
                />
              </HStack>
            </Flex>
            {notifPermission === "denied" && (
              <Text fontSize="11.5px" color="#FCA5A5">
                Notifications are blocked by your browser. Allow notifications in site settings and toggle back on.
              </Text>
            )}
          </Stack>

          {/* 3. Request Preferences & Private Webhook */}
          <Stack spacing={3.5} pt={1} borderTop="1px solid var(--bt-border)">
            <Stack spacing={1.5}>
              <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
                Accepted Request Categories
              </Text>
              <Wrap spacing={1.5}>
                {DEFAULT_DEAL_DESK_CATEGORIES.map((cat) => {
                  const active = (dealDesk.categories || []).includes(cat);
                  return (
                    <WrapItem key={cat}>
                      <Button
                        size="sm"
                        h="36px"
                        px={3}
                        rounded="8px"
                        bg={active ? "rgba(0, 82, 255, 0.18)" : "var(--bt-bg)"}
                        color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                        border="1px solid"
                        borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
                        fontSize="12px"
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

            <Flex gap={3} direction={["column", "row"]}>
              <Stack spacing={1.5} flex={1}>
                <HStack spacing={1.5}>
                  <TokenLogo sym="USDC" size={14} chainId={8453} />
                  <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
                    Anti-Spam Deposit (Base USDC)
                  </Text>
                </HStack>
                <Wrap spacing={1.5}>
                  {FEE_PRESETS.map((opt) => {
                    const active = (dealDesk.introFeeUsdc || "") === opt.value;
                    return (
                      <WrapItem key={opt.label}>
                        <Button
                          size="sm"
                          h="36px"
                          px={3}
                          rounded="8px"
                          bg={active ? "rgba(34, 197, 94, 0.16)" : "var(--bt-bg)"}
                          color={active ? "#4ADE80" : "var(--bt-ink-muted)"}
                          border="1px solid"
                          borderColor={
                            active ? "rgba(34, 197, 94, 0.45)" : "var(--bt-border)"
                          }
                          fontFamily="mono"
                          fontSize="11.5px"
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

              <Stack spacing={1.5} w={["100%", "170px"]}>
                <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
                  Min Budget (USD)
                </Text>
                <Input
                  h="36px"
                  rounded="8px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border-strong)"
                  color="var(--bt-ink)"
                  fontFamily="mono"
                  fontSize="12.5px"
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

            <Stack spacing={1.5}>
              <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
                Qualifying Note (optional)
              </Text>
              <Textarea
                rows={2}
                rounded="8px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border-strong)"
                color="var(--bt-ink)"
                fontSize="13px"
                placeholder="e.g. Include GitHub repo link, target launch date, and USDC budget."
                value={dealDesk.qualifyingPrompt || ""}
                onChange={(e) => updateDealDesk({ qualifyingPrompt: e.currentTarget.value })}
              />
            </Stack>

            <Stack
              spacing={2.5}
              p={3.5}
              rounded="11px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border)"
            >
              <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                <HStack spacing={1.5}>
                  <RiShieldCheckLine size={15} color="#4ADE80" />
                  <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
                    Private Delivery Webhook (Discord / Slack / HTTPS)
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
                    fontSize="10.5px"
                    textTransform="none"
                  >
                    {maskedDestination}
                  </Badge>
                )}
              </Flex>
              <Text fontSize="12px" color="var(--bt-ink-muted)">
                Optional instant alerts to Discord, Slack, or your HTTPS webhook. Stored privately off-chain — never published on ENS.
              </Text>
              <Input
                h="40px"
                rounded="8px"
                bg="var(--bt-surface)"
                border="1px solid var(--bt-border-strong)"
                color="var(--bt-ink)"
                fontFamily="mono"
                fontSize="12.5px"
                placeholder="https://discord.com/api/webhooks/..."
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.currentTarget.value)}
              />
              <HStack spacing={2} flexWrap="wrap">
                <Button
                  size="sm"
                  h="40px"
                  px={3.5}
                  rounded="9px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  fontSize="12.5px"
                  fontWeight="600"
                  leftIcon={<RiCheckLine size={15} />}
                  isLoading={busyAction === "save_destination"}
                  onClick={handleSaveDestination}
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                >
                  Sign &amp; Save Webhook
                </Button>
                <Button
                  size="sm"
                  h="40px"
                  px={3.5}
                  rounded="9px"
                  bg="var(--bt-surface)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border-strong)"
                  fontSize="12.5px"
                  fontWeight="600"
                  leftIcon={<RiSendPlane2Line size={14} />}
                  isLoading={busyAction === "test_destination"}
                  isDisabled={!hasDestination && !webhookInput.trim()}
                  onClick={handleTestDestination}
                >
                  Send Test
                </Button>
                {hasDestination && (
                  <Button
                    size="sm"
                    h="40px"
                    px={3}
                    rounded="9px"
                    variant="ghost"
                    color="#F87171"
                    fontSize="12px"
                    leftIcon={<RiDeleteBin6Line size={14} />}
                    isLoading={busyAction === "clear_destination"}
                    onClick={handleClearDestination}
                  >
                    Remove
                  </Button>
                )}
              </HStack>
            </Stack>
          </Stack>
        </Stack>
      </Collapse>
    </Box>
  );
}
