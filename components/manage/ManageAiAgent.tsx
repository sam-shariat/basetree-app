import React, { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Select,
  Spinner,
  Stack,
  Switch,
  Text,
  Textarea,
  Wrap,
  WrapItem,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import {
  RiAddLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiExternalLinkLine,
  RiFileCopyLine,
  RiPlayLine,
} from "react-icons/ri";
import { useAtom, useAtomValue } from "jotai";
import { useAccount } from "wagmi";
import {
  aiConfigAtom,
  ethAtom,
  nameAtom,
  showAiChatAtom,
  walletsArrayAtom,
} from "core/atoms";
import { SITE_URL } from "core/utils/constants";
import { truncAddress } from "core/utils";
import { walletsObjectToReceivingMap } from "core/lib/wallets";
import { normalizeX402PriceUsdc } from "core/lib/x402";
import {
  EnabledToolsMap,
  OwnerSkillDef,
  OwnerWebhookToolDef,
  normalizeCommand,
  normalizeToolName,
} from "core/lib/ai/config";
import { OWNER_SKILL_TEMPLATES } from "core/lib/ai/skills/catalog";
import { TokenLogo } from "components/TokenLogo";
import SettingsButton from "./SettingButton";
import ManageProBanner from "./ManageProBanner";
import ManageDealDesk from "./ManageDealDesk";

const X402_PRICE_PRESETS = ["0.10", "0.50", "1.00", "5.00"] as const;

const TOOL_TOGGLES: Array<{
  key: keyof EnabledToolsMap;
  title: string;
  desc: string;
}> = [
  {
    key: "web_search",
    title: "Live Web Search",
    desc: "Search the live web for news, projects, and background with cited sources.",
  },
  {
    key: "query_wallet_transactions",
    title: "Multichain Activity & Social Digest",
    desc: "Scan 5 EVM chains (Base, Eth, Arb, OP, Polygon), GitHub commits, and X/Farcaster posts.",
  },
  {
    key: "query_wallet_balances",
    title: "DeBank Portfolio & Token Prices",
    desc: "Scan full multichain wallet tokens, DeFi protocols (via DeBank), and live token prices.",
  },
  {
    key: "query_wallet_nfts",
    title: "NFTs & Basenames",
    desc: "Browse NFTs and .base.eth domains held by this wallet.",
  },
  {
    key: "prepare_payment",
    title: "Any-Token Multichain Checkout",
    desc: "Render an inline checkout card for USDC, USDT, ETH, any ERC-20, Solana SPL, or Bitcoin.",
  },
  {
    key: "show_profile_blocks",
    title: "Inline Links & Socials Card",
    desc: "Show clickable profile blocks and social links inline.",
  },
  {
    key: "lookup_basename",
    title: "Lookup Other Basenames",
    desc: "Resolve and compare other .base.eth profiles on Base.",
  },
  {
    key: "read_profile_link",
    title: "Read Profile Links",
    desc: "Fetch and summarize public HTTPS pages linked from this profile.",
  },
];

export default function ManageAiAgent() {
  const toast = useToast();
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const [showAiChat, setShowAiChat] = useAtom(showAiChatAtom);
  const domainName = useAtomValue(nameAtom);
  const ethWallet = useAtomValue(ethAtom);
  const walletsArr = useAtomValue(walletsArrayAtom);
  const { address: connectedAddress } = useAccount();
  const payoutAddress = React.useMemo(() => {
    const map = walletsObjectToReceivingMap(walletsArr);
    return map.evm || ethWallet || connectedAddress || "";
  }, [walletsArr, ethWallet, connectedAddress]);
  const { isOpen: isPreviewOpen, onOpen: onPreviewOpen, onClose: onPreviewClose } = useDisclosure();
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewBody, setPreviewBody] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const payloadBytes = React.useMemo(() => {
    try {
      return new Blob([JSON.stringify(aiConfig)]).size;
    } catch {
      return JSON.stringify(aiConfig).length;
    }
  }, [aiConfig]);

  const originBase = SITE_URL.replace(/\/+$/, "");
  const encodedDomain = encodeURIComponent(domainName || "yourname.base.eth");
  const agentEndpoints = [
    {
      key: "agent.json",
      label: "A2A Agent Card",
      badge: "JSON",
      url: `${originBase}/api/agent/${encodedDomain}/agent.json`,
      localPath: `/api/agent/${encodedDomain}/agent.json`,
      method: "GET" as const,
    },
    {
      key: "mcp",
      label: "Read-Only MCP Server",
      badge: "MCP",
      url: `${originBase}/api/agent/${encodedDomain}/mcp`,
      localPath: `/api/agent/${encodedDomain}/mcp`,
      method: "POST" as const,
    },
    {
      key: "llms.txt",
      label: "LLM Profile Brief",
      badge: "MD",
      url: `${originBase}/${encodedDomain}/llms.txt`,
      localPath: `/api/agent/${encodedDomain}/llms.txt`,
      method: "GET" as const,
    },
  ];

  const copyEndpoint = (key: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedKey(key);
    toast({ status: "success", title: `Copied ${key} URL`, duration: 1800 });
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
  };

  const inspectEndpoint = async (ep: (typeof agentEndpoints)[number]) => {
    setPreviewTitle(`${ep.label} (${ep.key})`);
    setPreviewBody("");
    setPreviewLoading(true);
    onPreviewOpen();
    try {
      const res =
        ep.method === "POST"
          ? await fetch(ep.localPath, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                jsonrpc: "2.0",
                id: 1,
                method: "tools/list",
              }),
            })
          : await fetch(ep.localPath);
      const raw = await res.text();
      try {
        setPreviewBody(JSON.stringify(JSON.parse(raw), null, 2));
      } catch {
        setPreviewBody(raw);
      }
    } catch (err: any) {
      setPreviewBody(`Failed to load endpoint: ${err?.message || "Unknown error"}`);
    } finally {
      setPreviewLoading(false);
    }
  };

  // Starter prompt input
  const [newStarter, setNewStarter] = useState("");

  // New custom skill draft
  const [skillCmd, setSkillCmd] = useState("");
  const [skillLabel, setSkillLabel] = useState("");
  const [skillSummary, setSkillSummary] = useState("");
  const [skillInstructions, setSkillInstructions] = useState("");
  const [skillPrompt, setSkillPrompt] = useState("");
  const [skillNeedsInput, setSkillNeedsInput] = useState(false);
  const [skillX402Enabled, setSkillX402Enabled] = useState(false);
  const [skillPriceUsdc, setSkillPriceUsdc] = useState("0.50");

  // New custom webhook tool draft
  const [toolName, setToolName] = useState("");
  const [toolDesc, setToolDesc] = useState("");
  const [toolUrl, setToolUrl] = useState("");
  const [toolMethod, setToolMethod] = useState<"GET" | "POST">("GET");
  const [toolParamName, setToolParamName] = useState("");
  const [testingToolId, setTestingToolId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string>("");

  const handleToggleEnabled = (val: boolean) => {
    setShowAiChat(val);
    setAiConfig((prev) => ({ ...prev, enabled: val }));
  };

  const handleToggleTool = (key: keyof EnabledToolsMap, val: boolean) => {
    setAiConfig((prev) => ({
      ...prev,
      enabledTools: {
        ...prev.enabledTools,
        [key]: val,
      },
    }));
  };

  const addStarterPrompt = () => {
    const cleaned = newStarter.trim();
    if (!cleaned) return;
    const existing = aiConfig.starterPrompts || [];
    if (existing.length >= 4) {
      toast({ status: "warning", title: "Maximum 4 starter prompts" });
      return;
    }
    setAiConfig((prev) => ({
      ...prev,
      starterPrompts: [...(prev.starterPrompts || []), cleaned.slice(0, 100)],
    }));
    setNewStarter("");
  };

  const removeStarterPrompt = (idx: number) => {
    setAiConfig((prev) => ({
      ...prev,
      starterPrompts: (prev.starterPrompts || []).filter((_, i) => i !== idx),
    }));
  };

  const installTemplateSkill = (tpl: Omit<OwnerSkillDef, "id">) => {
    const already = aiConfig.customSkills.some(
      (s) => s.command.toLowerCase() === tpl.command.toLowerCase()
    );
    if (already) {
      toast({ status: "info", title: `${tpl.command} is already added` });
      return;
    }
    if (aiConfig.customSkills.length >= 10) {
      toast({ status: "warning", title: "Maximum 10 custom skills per Basename" });
      return;
    }
    setAiConfig((prev) => ({
      ...prev,
      customSkills: [
        ...prev.customSkills,
        { ...tpl, id: `skill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
      ],
    }));
    toast({ status: "success", title: `Added ${tpl.command} skill` });
  };

  const addCustomSkill = () => {
    if (!skillLabel.trim() || !skillInstructions.trim()) {
      toast({
        status: "warning",
        title: "Enter a skill label and instructions",
      });
      return;
    }
    if (aiConfig.customSkills.length >= 10) {
      toast({ status: "warning", title: "Maximum 10 custom skills" });
      return;
    }
    const normalizedPrice = skillX402Enabled
      ? normalizeX402PriceUsdc(skillPriceUsdc)
      : undefined;
    if (skillX402Enabled && !normalizedPrice) {
      toast({
        status: "warning",
        title: "Enter a valid USDC price ($0.01 – $1000)",
      });
      return;
    }

    const item: OwnerSkillDef = {
      id: `skill-${Date.now()}`,
      command: normalizeCommand(skillCmd || skillLabel),
      label: skillLabel.trim().slice(0, 48),
      summary: (skillSummary.trim() || skillLabel.trim()).slice(0, 140),
      instructions: skillInstructions.trim().slice(0, 1200),
      promptTemplate: (skillPrompt.trim() || `Run ${skillLabel.trim()}`).slice(
        0,
        200
      ),
      needsInput: skillNeedsInput,
      ...(skillX402Enabled && normalizedPrice
        ? { x402Enabled: true, priceUsdc: normalizedPrice }
        : {}),
    };
    setAiConfig((prev) => ({
      ...prev,
      customSkills: [...prev.customSkills, item],
    }));
    setSkillCmd("");
    setSkillLabel("");
    setSkillSummary("");
    setSkillInstructions("");
    setSkillPrompt("");
    setSkillNeedsInput(false);
    setSkillX402Enabled(false);
    setSkillPriceUsdc("0.50");
    toast({ status: "success", title: `Added ${item.command}` });
  };

  const updateSkillPricing = (
    id: string,
    enabled: boolean,
    rawPrice?: string
  ) => {
    setAiConfig((prev) => ({
      ...prev,
      customSkills: prev.customSkills.map((s) => {
        if (s.id !== id) return s;
        if (!enabled) {
          const { x402Enabled: _e, priceUsdc: _p, ...rest } = s;
          return rest;
        }
        const nextPrice =
          normalizeX402PriceUsdc(rawPrice ?? s.priceUsdc ?? "0.50") || "0.50";
        return {
          ...s,
          x402Enabled: true,
          priceUsdc: nextPrice,
        };
      }),
    }));
  };

  const removeCustomSkill = (id: string) => {
    setAiConfig((prev) => ({
      ...prev,
      customSkills: prev.customSkills.filter((s) => s.id !== id),
    }));
  };

  const addCustomTool = () => {
    if (!toolName.trim() || !toolUrl.trim().startsWith("https://")) {
      toast({
        status: "warning",
        title: "Provide a tool name and a valid https:// endpoint",
      });
      return;
    }
    if (aiConfig.customTools.length >= 5) {
      toast({ status: "warning", title: "Maximum 5 custom API tools" });
      return;
    }
    const normalizedName = normalizeToolName(toolName);
    const newTool: OwnerWebhookToolDef = {
      id: `tool-${Date.now()}`,
      name: normalizedName,
      description: (
        toolDesc.trim() || `Fetch live data from ${normalizedName}`
      ).slice(0, 240),
      endpointUrl: toolUrl.trim().slice(0, 300),
      method: toolMethod,
      params: toolParamName.trim()
        ? [
            {
              name: toolParamName
                .trim()
                .replace(/[^a-zA-Z0-9_]/g, "")
                .slice(0, 32),
              description: `Input parameter for ${normalizedName}`,
              required: false,
            },
          ]
        : [],
    };
    setAiConfig((prev) => ({
      ...prev,
      customTools: [...prev.customTools, newTool],
    }));
    setToolName("");
    setToolDesc("");
    setToolUrl("");
    setToolParamName("");
    toast({ status: "success", title: `Added ${newTool.name}` });
  };

  const removeCustomTool = (id: string) => {
    setAiConfig((prev) => ({
      ...prev,
      customTools: prev.customTools.filter((t) => t.id !== id),
    }));
  };

  const handleTestTool = async (tool: OwnerWebhookToolDef) => {
    try {
      setTestingToolId(tool.id);
      setTestResult("");
      const res = await fetch("/api/ai/test-tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool, args: {} }),
      });
      const data = await res.json();
      setTestResult(
        data.ok
          ? `${data.traceSummary}\n${String(data.output || "").slice(0, 500)}`
          : `Error: ${data.error || data.output || "Request failed"}`
      );
    } catch (err: any) {
      setTestResult(`Error: ${err?.message || "Failed to test endpoint"}`);
    } finally {
      setTestingToolId(null);
    }
  };

  return (
    <Stack spacing={5}>
      {/* 0. BaseTree Pro Plan & Live Monthly AI Usage Meter */}
      <ManageProBanner domainName={domainName} />

      {/* 0b. Inbound Verified Deal Desk & Private Inbox */}
      <ManageDealDesk domainName={domainName} />

      {/* 1. Identity & Persona */}
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border)"
      >
        <Flex align="center" justify="space-between" mb={3} gap={2} flexWrap="wrap">
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Agent Identity &amp; Persona
          </Text>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg={payloadBytes > 3500 ? "rgba(250, 204, 21, 0.14)" : "rgba(0, 82, 255, 0.14)"}
            color={payloadBytes > 3500 ? "#FDE047" : "#78A6FF"}
            fontFamily="mono"
            fontSize="10.5px"
            textTransform="none"
          >
            {payloadBytes > 3500
              ? `${payloadBytes} B · IPFS overflow`
              : `${payloadBytes} / 3,500 B on-chain`}
          </Badge>
        </Flex>

        <Stack spacing={3.5}>
          <SettingsButton
            title="Enable AI Agent on profile"
            top
            bottom
            value={showAiChat && aiConfig.enabled}
            setValue={handleToggleEnabled}
          />

          <Stack spacing={1.5}>
            <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
              Agent name
            </Text>
            <Input
              h="40px"
              rounded="10px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontSize="14px"
              placeholder="e.g. Sam's On-Chain Concierge"
              value={aiConfig.agentName || ""}
              _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              onChange={(e) =>
                setAiConfig((prev) => ({
                  ...prev,
                  agentName: e.currentTarget.value,
                }))
              }
            />
          </Stack>

          <Stack spacing={1.5}>
            <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
              Greeting subtitle
            </Text>
            <Input
              h="40px"
              rounded="10px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontSize="14px"
              placeholder="Ask about my work, Base activity, or send USDC…"
              value={aiConfig.greeting || ""}
              _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              onChange={(e) =>
                setAiConfig((prev) => ({
                  ...prev,
                  greeting: e.currentTarget.value,
                }))
              }
            />
          </Stack>

          <Stack spacing={1.5}>
            <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
              Instructions &amp; Knowledge
            </Text>
            <Textarea
              rows={4}
              rounded="10px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontSize="13.5px"
              placeholder="Add FAQs, availability, consulting rates, project context, or tone rules your agent should follow…"
              value={aiConfig.instructions || ""}
              _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              onChange={(e) =>
                setAiConfig((prev) => ({
                  ...prev,
                  instructions: e.currentTarget.value,
                }))
              }
            />
          </Stack>

          {/* Custom starter prompts */}
          <Stack spacing={2}>
            <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
              Starter prompt pills (optional, up to 4)
            </Text>
            <HStack spacing={2}>
              <Input
                h="38px"
                rounded="9px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border-strong)"
                color="var(--bt-ink)"
                fontSize="13.5px"
                placeholder="e.g. What am I building right now?"
                value={newStarter}
                onChange={(e) => setNewStarter(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addStarterPrompt();
                  }
                }}
              />
              <Button
                h="38px"
                px={3.5}
                rounded="9px"
                bg="var(--bt-surface-2)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border-strong)"
                fontSize="13px"
                onClick={addStarterPrompt}
              >
                Add
              </Button>
            </HStack>
            {(aiConfig.starterPrompts || []).length > 0 && (
              <Wrap spacing={1.5}>
                {(aiConfig.starterPrompts || []).map((p, idx) => (
                  <WrapItem key={`${p}-${idx}`}>
                    <HStack
                      spacing={1.5}
                      px={2.5}
                      py={1}
                      rounded="full"
                      bg="var(--bt-bg)"
                      border="1px solid var(--bt-border-strong)"
                      fontSize="12px"
                    >
                      <Text color="var(--bt-ink)">{p}</Text>
                      <Box
                        as="button"
                        type="button"
                        color="var(--bt-ink-muted)"
                        _hover={{ color: "#F87171" }}
                        onClick={() => removeStarterPrompt(idx)}
                      >
                        ×
                      </Box>
                    </HStack>
                  </WrapItem>
                ))}
              </Wrap>
            )}
          </Stack>
        </Stack>
      </Box>

      {/* 2. Built-in Tool Toggles */}
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border)"
      >
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
          mb={3}
        >
          Built-in Capabilities &amp; Tools
        </Text>

        <Stack spacing={0}>
          {TOOL_TOGGLES.map((t, idx) => (
            <Flex
              key={t.key}
              py={2.5}
              align="center"
              justify="space-between"
              gap={3}
              borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
            >
              <Stack spacing={0} minW={0}>
                <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                  {t.title}
                </Text>
                <Text fontSize="12px" color="var(--bt-ink-muted)">
                  {t.desc}
                </Text>
              </Stack>
              <Switch
                colorScheme="blue"
                isChecked={aiConfig.enabledTools[t.key] !== false}
                onChange={(e) => handleToggleTool(t.key, e.target.checked)}
              />
            </Flex>
          ))}
        </Stack>
      </Box>

      {/* 3. Custom Skills (/commands) */}
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border)"
      >
        <Flex justify="space-between" align="center" mb={3}>
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Custom Skills (/commands)
          </Text>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg="var(--bt-surface-2)"
            color="var(--bt-ink-muted)"
            fontFamily="mono"
            fontSize="11px"
          >
            {aiConfig.customSkills.length}/10
          </Badge>
        </Flex>

        {/* 1-click template gallery */}
        <Stack spacing={2} mb={4}>
          <Text fontSize="12px" color="var(--bt-ink-muted)">
            Quick-install templates:
          </Text>
          <Wrap spacing={1.5}>
            {OWNER_SKILL_TEMPLATES.map((tpl) => (
              <WrapItem key={tpl.command}>
                <Button
                  size="xs"
                  h="30px"
                  px={2.5}
                  rounded="8px"
                  bg="var(--bt-bg)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border-strong)"
                  fontFamily="mono"
                  fontSize="11.5px"
                  leftIcon={<RiAddLine size={13} />}
                  _hover={{ borderColor: "var(--bt-accent)" }}
                  onClick={() => installTemplateSkill(tpl)}
                >
                  {tpl.command}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
        </Stack>

        {/* Active custom skills */}
        {aiConfig.customSkills.length > 0 && (
          <Stack spacing={2.5} mb={4}>
            {aiConfig.customSkills.map((skill) => {
              const isPaid = Boolean(skill.x402Enabled && skill.priceUsdc);
              return (
                <Stack
                  key={skill.id}
                  p={3}
                  spacing={2.5}
                  rounded="10px"
                  bg="var(--bt-bg)"
                  border="1px solid"
                  borderColor={
                    isPaid ? "rgba(34, 197, 94, 0.35)" : "var(--bt-border)"
                  }
                >
                  <Flex justify="space-between" align="flex-start" gap={3}>
                    <Stack spacing={0.5} minW={0}>
                      <HStack spacing={2} flexWrap="wrap">
                        <Text
                          fontFamily="mono"
                          fontSize="12px"
                          fontWeight="600"
                          color="#60A5FA"
                        >
                          {skill.command}
                        </Text>
                        <Text
                          fontSize="13px"
                          fontWeight="600"
                          color="var(--bt-ink)"
                        >
                          {skill.label}
                        </Text>
                        {isPaid && (
                          <Badge
                            px={1.5}
                            py={0}
                            rounded="md"
                            bg="rgba(34, 197, 94, 0.14)"
                            color="#4ADE80"
                            fontFamily="mono"
                            fontSize="10px"
                            textTransform="none"
                          >
                            402 · ${skill.priceUsdc} USDC
                          </Badge>
                        )}
                      </HStack>
                      <Text
                        fontSize="12px"
                        color="var(--bt-ink-muted)"
                        noOfLines={2}
                      >
                        {skill.summary}
                      </Text>
                    </Stack>
                    <IconButton
                      aria-label={`Remove ${skill.command}`}
                      size="xs"
                      variant="ghost"
                      color="var(--bt-ink-muted)"
                      _hover={{
                        color: "#F87171",
                        bg: "rgba(239, 68, 68, 0.12)",
                      }}
                      icon={<RiDeleteBin6Line size={15} />}
                      onClick={() => removeCustomSkill(skill.id)}
                    />
                  </Flex>

                  {/* Per-skill x402 Monetization Bar */}
                  <Flex
                    pt={2}
                    borderTop="1px solid var(--bt-border)"
                    align="center"
                    justify="space-between"
                    gap={2}
                    flexWrap="wrap"
                  >
                    <HStack spacing={2}>
                      <Switch
                        size="sm"
                        colorScheme="green"
                        isChecked={isPaid}
                        onChange={(e) =>
                          updateSkillPricing(
                            skill.id,
                            e.target.checked,
                            skill.priceUsdc || "0.50"
                          )
                        }
                      />
                      <Text fontSize="11.5px" color="var(--bt-ink-muted)">
                        Paid via x402 (Base USDC)
                      </Text>
                    </HStack>

                    {isPaid && (
                      <HStack spacing={1.5} flexWrap="wrap">
                        {X402_PRICE_PRESETS.map((preset) => (
                          <Button
                            key={`${skill.id}-${preset}`}
                            size="xs"
                            h="24px"
                            px={2}
                            rounded="6px"
                            bg={
                              skill.priceUsdc === preset
                                ? "rgba(34, 197, 94, 0.2)"
                                : "var(--bt-surface)"
                            }
                            color={
                              skill.priceUsdc === preset
                                ? "#4ADE80"
                                : "var(--bt-ink-muted)"
                            }
                            border="1px solid"
                            borderColor={
                              skill.priceUsdc === preset
                                ? "rgba(34, 197, 94, 0.5)"
                                : "var(--bt-border)"
                            }
                            fontFamily="mono"
                            fontSize="10.5px"
                            onClick={() =>
                              updateSkillPricing(skill.id, true, preset)
                            }
                          >
                            ${preset}
                          </Button>
                        ))}
                        <Input
                          h="24px"
                          w="66px"
                          px={1.5}
                          rounded="6px"
                          bg="var(--bt-surface)"
                          border="1px solid var(--bt-border-strong)"
                          color="var(--bt-ink)"
                          fontFamily="mono"
                          fontSize="11px"
                          defaultValue={skill.priceUsdc}
                          onBlur={(e) =>
                            updateSkillPricing(
                              skill.id,
                              true,
                              e.currentTarget.value
                            )
                          }
                        />
                      </HStack>
                    )}
                  </Flex>
                </Stack>
              );
            })}
          </Stack>
        )}

        {/* Author new custom skill */}
        <Stack
          spacing={2.5}
          p={3.5}
          rounded="12px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
            <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
              Create a custom skill
            </Text>
            {payoutAddress && (
              <HStack spacing={1.5} fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                <TokenLogo sym="USDC" size={14} chainId={8453} />
                <Text>
                  x402 payouts → {truncAddress(payoutAddress)} (100% direct)
                </Text>
              </HStack>
            )}
          </Flex>
          <HStack spacing={2}>
            <Input
              h="36px"
              w="130px"
              rounded="8px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="12.5px"
              placeholder="/rates"
              value={skillCmd}
              onChange={(e) => setSkillCmd(e.currentTarget.value)}
            />
            <Input
              h="36px"
              flex="1"
              rounded="8px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontSize="13px"
              placeholder="Skill title (e.g. Consulting Rates)"
              value={skillLabel}
              onChange={(e) => setSkillLabel(e.currentTarget.value)}
            />
          </HStack>
          <Input
            h="36px"
            rounded="8px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontSize="13px"
            placeholder="Short summary shown in the / skills menu"
            value={skillSummary}
            onChange={(e) => setSkillSummary(e.currentTarget.value)}
          />
          <Textarea
            rows={2}
            rounded="8px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontSize="13px"
            placeholder="Instructions for the AI when a visitor runs this skill…"
            value={skillInstructions}
            onChange={(e) => setSkillInstructions(e.currentTarget.value)}
          />

          {/* Monetization selector for new skill */}
          <Stack
            spacing={2}
            p={2.5}
            rounded="9px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border)"
          >
            <Flex justify="space-between" align="center" gap={2}>
              <HStack spacing={2}>
                <Switch
                  size="sm"
                  colorScheme="green"
                  isChecked={skillX402Enabled}
                  onChange={(e) => setSkillX402Enabled(e.target.checked)}
                />
                <Text fontSize="12px" fontWeight="600" color="var(--bt-ink)">
                  Charge via x402 (Base USDC)
                </Text>
              </HStack>
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg={
                  skillX402Enabled
                    ? "rgba(34, 197, 94, 0.14)"
                    : "var(--bt-surface-2)"
                }
                color={skillX402Enabled ? "#4ADE80" : "var(--bt-ink-muted)"}
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                {skillX402Enabled ? `402 · $${skillPriceUsdc || "0.50"} USDC` : "Free"}
              </Badge>
            </Flex>

            {skillX402Enabled && (
              <Flex gap={1.5} align="center" flexWrap="wrap">
                {X402_PRICE_PRESETS.map((preset) => (
                  <Button
                    key={`new-preset-${preset}`}
                    size="xs"
                    h="26px"
                    px={2.5}
                    rounded="7px"
                    bg={
                      skillPriceUsdc === preset
                        ? "rgba(34, 197, 94, 0.2)"
                        : "var(--bt-bg)"
                    }
                    color={
                      skillPriceUsdc === preset
                        ? "#4ADE80"
                        : "var(--bt-ink-muted)"
                    }
                    border="1px solid"
                    borderColor={
                      skillPriceUsdc === preset
                        ? "rgba(34, 197, 94, 0.5)"
                        : "var(--bt-border)"
                    }
                    fontFamily="mono"
                    fontSize="11px"
                    onClick={() => setSkillPriceUsdc(preset)}
                  >
                    ${preset}
                  </Button>
                ))}
                <Input
                  h="26px"
                  w="84px"
                  px={2}
                  rounded="7px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border-strong)"
                  color="var(--bt-ink)"
                  fontFamily="mono"
                  fontSize="11.5px"
                  placeholder="0.50"
                  value={skillPriceUsdc}
                  onChange={(e) => setSkillPriceUsdc(e.currentTarget.value)}
                />
              </Flex>
            )}
          </Stack>

          <Flex align="center" justify="space-between" gap={2}>
            <HStack spacing={2}>
              <Switch
                size="sm"
                colorScheme="blue"
                isChecked={skillNeedsInput}
                onChange={(e) => setSkillNeedsInput(e.target.checked)}
              />
              <Text fontSize="12px" color="var(--bt-ink-muted)">
                Prompt visitor for follow-up input
              </Text>
            </HStack>
            <Button
              size="sm"
              h="34px"
              px={3.5}
              rounded="8px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontSize="12.5px"
              fontWeight="600"
              leftIcon={<RiAddLine size={15} />}
              _hover={{ bg: "var(--bt-accent-hover)" }}
              onClick={addCustomSkill}
            >
              Add Skill
            </Button>
          </Flex>
        </Stack>
      </Box>

      {/* 4. Custom Read-Only API / Webhook Tools */}
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border)"
      >
        <Flex justify="space-between" align="center" mb={2}>
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Custom Read-Only API Tools
          </Text>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg="var(--bt-surface-2)"
            color="var(--bt-ink-muted)"
            fontFamily="mono"
            fontSize="11px"
          >
            {aiConfig.customTools.length}/5
          </Badge>
        </Flex>
        <Text fontSize="12px" color="var(--bt-ink-muted)" mb={3.5}>
          Connect any public HTTPS JSON endpoint (e.g. project stats, DAO
          proposals, availability) as a tool your agent can call.
        </Text>

        {aiConfig.customTools.length > 0 && (
          <Stack spacing={2} mb={4}>
            {aiConfig.customTools.map((tool) => (
              <Flex
                key={tool.id}
                p={3}
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                justify="space-between"
                align="center"
                gap={2}
              >
                <Stack spacing={0.5} minW={0}>
                  <HStack spacing={2}>
                    <Badge
                      px={1.5}
                      py={0}
                      rounded="md"
                      bg="var(--bt-surface-2)"
                      color="#60A5FA"
                      fontFamily="mono"
                      fontSize="10px"
                    >
                      {tool.method}
                    </Badge>
                    <Text
                      fontFamily="mono"
                      fontSize="12.5px"
                      fontWeight="600"
                      color="var(--bt-ink)"
                    >
                      {tool.name}
                    </Text>
                  </HStack>
                  <Text
                    fontFamily="mono"
                    fontSize="11px"
                    color="var(--bt-ink-muted)"
                    noOfLines={1}
                  >
                    {tool.endpointUrl}
                  </Text>
                </Stack>
                <HStack spacing={1} flexShrink={0}>
                  <Button
                    size="xs"
                    h="28px"
                    px={2.5}
                    rounded="7px"
                    bg="var(--bt-surface-2)"
                    color="var(--bt-ink)"
                    leftIcon={<RiPlayLine size={12} />}
                    isLoading={testingToolId === tool.id}
                    onClick={() => handleTestTool(tool)}
                  >
                    Test
                  </Button>
                  <IconButton
                    aria-label={`Remove ${tool.name}`}
                    size="xs"
                    variant="ghost"
                    color="var(--bt-ink-muted)"
                    _hover={{ color: "#F87171" }}
                    icon={<RiDeleteBin6Line size={15} />}
                    onClick={() => removeCustomTool(tool.id)}
                  />
                </HStack>
              </Flex>
            ))}
          </Stack>
        )}

        {testResult && (
          <Box
            p={3}
            mb={4}
            rounded="10px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            fontFamily="mono"
            fontSize="11.5px"
            color="var(--bt-ink-muted)"
            whiteSpace="pre-wrap"
            maxH="140px"
            overflowY="auto"
          >
            {testResult}
          </Box>
        )}

        <Stack
          spacing={2.5}
          p={3.5}
          rounded="12px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <HStack spacing={2}>
            <Select
              h="36px"
              w="96px"
              rounded="8px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="12px"
              value={toolMethod}
              onChange={(e) =>
                setToolMethod(e.currentTarget.value as "GET" | "POST")
              }
            >
              <option value="GET" style={{ background: "#10151E" }}>
                GET
              </option>
              <option value="POST" style={{ background: "#10151E" }}>
                POST
              </option>
            </Select>
            <Input
              h="36px"
              flex="1"
              rounded="8px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="12.5px"
              placeholder="tool_name (e.g. project_stats)"
              value={toolName}
              onChange={(e) => setToolName(e.currentTarget.value)}
            />
          </HStack>
          <Input
            h="36px"
            rounded="8px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontFamily="mono"
            fontSize="12.5px"
            placeholder="https://api.example.com/v1/stats"
            value={toolUrl}
            onChange={(e) => setToolUrl(e.currentTarget.value)}
          />
          <HStack spacing={2}>
            <Input
              h="36px"
              flex="1"
              rounded="8px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontSize="12.5px"
              placeholder="What does this endpoint return?"
              value={toolDesc}
              onChange={(e) => setToolDesc(e.currentTarget.value)}
            />
            <Input
              h="36px"
              w="130px"
              rounded="8px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="12px"
              placeholder="param (opt)"
              value={toolParamName}
              onChange={(e) => setToolParamName(e.currentTarget.value)}
            />
          </HStack>
          <Flex justify="flex-end">
            <Button
              size="sm"
              h="34px"
              px={3.5}
              rounded="8px"
              bg="var(--bt-surface-2)"
              color="var(--bt-ink)"
              border="1px solid var(--bt-border-strong)"
              fontSize="12.5px"
              fontWeight="600"
              leftIcon={<RiAddLine size={15} />}
              _hover={{ borderColor: "var(--bt-accent)" }}
              onClick={addCustomTool}
            >
              Add API Tool
            </Button>
          </Flex>
        </Stack>
      </Box>

      {/* 1.5 Machine-Readable Agent Discovery Endpoints (A2A, MCP, llms.txt) */}
      <Box
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border)"
      >
        <Flex align="center" justify="space-between" mb={2.5} gap={2} flexWrap="wrap">
          <Stack spacing={0.5}>
            <Text
              fontFamily="mono"
              fontSize="11px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              Agent Discovery Endpoints
            </Text>
            <Text fontSize="12.5px" color="var(--bt-ink-muted)">
              Every Basename publishes live read-only A2A, MCP, and llms.txt endpoints for external AI agents.
            </Text>
          </Stack>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg="rgba(34, 197, 94, 0.14)"
            color="#4ADE80"
            fontFamily="mono"
            fontSize="10.5px"
          >
            LIVE
          </Badge>
        </Flex>

        <Stack spacing={2}>
          {agentEndpoints.map((ep) => (
            <Flex
              key={ep.key}
              p={3}
              rounded="10px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border)"
              align="center"
              justify="space-between"
              gap={3}
            >
              <Stack spacing={0.5} minW={0} flex="1">
                <HStack spacing={2}>
                  <Badge
                    px={1.5}
                    py={0}
                    rounded="sm"
                    bg="rgba(0, 82, 255, 0.16)"
                    color="#78A6FF"
                    fontFamily="mono"
                    fontSize="10px"
                  >
                    {ep.badge}
                  </Badge>
                  <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                    {ep.label}
                  </Text>
                </HStack>
                <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)" noOfLines={1}>
                  {ep.url}
                </Text>
              </Stack>

              <HStack spacing={1.5} flexShrink={0}>
                <Button
                  size="xs"
                  h="28px"
                  px={2.5}
                  rounded="7px"
                  bg="var(--bt-surface)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border)"
                  fontSize="11.5px"
                  leftIcon={
                    copiedKey === ep.key ? (
                      <RiCheckLine size={13} color="#4ADE80" />
                    ) : (
                      <RiFileCopyLine size={13} />
                    )
                  }
                  onClick={() => copyEndpoint(ep.key, ep.url)}
                >
                  {copiedKey === ep.key ? "Copied" : "Copy"}
                </Button>
                <Button
                  size="xs"
                  h="28px"
                  px={2.5}
                  rounded="7px"
                  bg="var(--bt-surface)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border)"
                  fontSize="11.5px"
                  leftIcon={<RiExternalLinkLine size={13} />}
                  onClick={() => inspectEndpoint(ep)}
                >
                  Preview
                </Button>
              </HStack>
            </Flex>
          ))}
        </Stack>
      </Box>

      <Modal isOpen={isPreviewOpen} onClose={onPreviewClose} size="xl" isCentered scrollBehavior="inside">
        <ModalOverlay bg="rgba(0,0,0,0.72)" backdropFilter="blur(6px)" />
        <ModalContent
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border-strong)"
          rounded="16px"
          color="var(--bt-ink)"
        >
          <ModalHeader fontFamily="heading" fontSize="16px" borderBottom="1px solid var(--bt-border)">
            {previewTitle}
          </ModalHeader>
          <ModalCloseButton color="var(--bt-ink-muted)" />
          <ModalBody py={4}>
            {previewLoading ? (
              <Flex py={8} justify="center" align="center" gap={2.5}>
                <Spinner size="sm" color="var(--bt-accent)" />
                <Text fontSize="13px" color="var(--bt-ink-muted)">
                  Fetching live endpoint response…
                </Text>
              </Flex>
            ) : (
              <Box
                as="pre"
                p={3.5}
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                fontFamily="mono"
                fontSize="11.5px"
                color="var(--bt-ink)"
                whiteSpace="pre-wrap"
                wordBreak="break-word"
                maxH="56vh"
                overflowY="auto"
              >
                {previewBody}
              </Box>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Stack>
  );
}
