import React, { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import {
  RiAddLine,
  RiDeleteBin6Line,
  RiPlayLine,
} from "react-icons/ri";
import { useAtom } from "jotai";
import { aiConfigAtom, showAiChatAtom } from "core/atoms";
import {
  EnabledToolsMap,
  OwnerSkillDef,
  OwnerWebhookToolDef,
  normalizeCommand,
  normalizeToolName,
} from "core/lib/ai/config";
import { OWNER_SKILL_TEMPLATES } from "core/lib/ai/skills/catalog";
import SettingsButton from "./SettingButton";

const TOOL_TOGGLES: Array<{
  key: keyof EnabledToolsMap;
  title: string;
  desc: string;
}> = [
  {
    key: "web_search",
    title: "Live Web Search",
    desc: "Search the web with Gemini Google Search grounding & source citations.",
  },
  {
    key: "query_wallet_transactions",
    title: "On-Chain Transactions",
    desc: "Inspect recent Base & Ethereum transactions and ERC-20 transfers.",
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
    title: "Inline USDC / ETH Checkout",
    desc: "Render a multichain USDC payment card directly inside chat.",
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

  // Starter prompt input
  const [newStarter, setNewStarter] = useState("");

  // New custom skill draft
  const [skillCmd, setSkillCmd] = useState("");
  const [skillLabel, setSkillLabel] = useState("");
  const [skillSummary, setSkillSummary] = useState("");
  const [skillInstructions, setSkillInstructions] = useState("");
  const [skillPrompt, setSkillPrompt] = useState("");
  const [skillNeedsInput, setSkillNeedsInput] = useState(false);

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
    toast({ status: "success", title: `Added ${item.command}` });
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
      {/* 1. Identity & Persona */}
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
          Agent Identity &amp; Persona
        </Text>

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
          <Stack spacing={2} mb={4}>
            {aiConfig.customSkills.map((skill) => (
              <Flex
                key={skill.id}
                p={3}
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                justify="space-between"
                align="flex-start"
                gap={3}
              >
                <Stack spacing={0.5} minW={0}>
                  <HStack spacing={2}>
                    <Text
                      fontFamily="mono"
                      fontSize="12px"
                      fontWeight="600"
                      color="#60A5FA"
                    >
                      {skill.command}
                    </Text>
                    <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                      {skill.label}
                    </Text>
                  </HStack>
                  <Text fontSize="12px" color="var(--bt-ink-muted)" noOfLines={2}>
                    {skill.summary}
                  </Text>
                </Stack>
                <IconButton
                  aria-label={`Remove ${skill.command}`}
                  size="xs"
                  variant="ghost"
                  color="var(--bt-ink-muted)"
                  _hover={{ color: "#F87171", bg: "rgba(239, 68, 68, 0.12)" }}
                  icon={<RiDeleteBin6Line size={15} />}
                  onClick={() => removeCustomSkill(skill.id)}
                />
              </Flex>
            ))}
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
          <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
            Create a custom skill
          </Text>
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
    </Stack>
  );
}
