import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar,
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
  Spinner,
  Stack,
  Text,
  Wrap,
  WrapItem,
  useDisclosure,
} from "@chakra-ui/react";
import {
  RiArrowUpLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiExternalLinkLine,
  RiStopCircleLine,
  RiTerminalBoxLine,
} from "react-icons/ri";
import { useAtomValue, useSetAtom } from "jotai";
import {
  aiConfigAtom,
  avatarAtom,
  bioAtom,
  fontAtom,
  lightModeAtom,
  linksArrayAtom,
  nameAtom,
  openModalAtom,
  skillsAtom,
  socialsArrayAtom,
  subtitleAtom,
  titleAtom,
} from "core/atoms";
import { ipfsCheckedUrl } from "core/utils";
import type { BasenameAiConfig } from "core/lib/ai/config";
import type { ToolCardPayload, WebCitation } from "core/lib/ai/tools/types";
import {
  ChatSkillItem,
  buildSkillsForProfile,
} from "core/lib/ai/skills/catalog";
import ChatBlockCard from "./ChatBlockCards";
import ChatSkillsMenu from "./ChatSkillsMenu";
import ChatMarkdown from "./ChatMarkdown";

interface ToolTraceItem {
  id: string;
  name: string;
  label: string;
  summary?: string;
  durationMs?: number;
  status: "running" | "done" | "error";
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
  traces?: ToolTraceItem[];
  cards?: ToolCardPayload[];
  citations?: WebCitation[];
}

interface Props {
  json?: any;
  isStatic?: boolean;
  /** Render the full interactive chat inline (e.g. Homepage Hero) instead of card + modal */
  embedded?: boolean;
  /** Override Basename domain (useful in embedded Hero mode) */
  overrideName?: string;
  /** Override display name */
  overrideDisplay?: string;
  /** Override avatar URL */
  overrideAvatar?: string;
  /** Override AI config */
  overrideAiConfig?: BasenameAiConfig;
  /** Pass unsaved Studio draft config so owners can test changes before saving on-chain */
  useStudioDraft?: boolean;
  /** Optional custom starter prompts (e.g. Homepage Hero showcase chips) */
  starterPromptsOverride?: string[];
}

function renderMessageText(text: string) {
  const urlRegex = /(https?:\/\/[^\s)]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (part.match(/^https?:\/\//)) {
      return (
        <Box
          as="a"
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          color="#60A5FA"
          textDecoration="underline"
          textUnderlineOffset="3px"
          wordBreak="break-all"
        >
          {part}
        </Box>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function AiAssistant({
  json,
  isStatic,
  embedded = false,
  overrideName,
  overrideDisplay,
  overrideAvatar,
  overrideAiConfig,
  useStudioDraft = false,
  starterPromptsOverride,
}: Props) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const setOpenModal = useSetAtom(openModalAtom);

  const atomName = useAtomValue(nameAtom);
  const atomTitle = useAtomValue(titleAtom);
  const atomSubtitle = useAtomValue(subtitleAtom);
  const atomBio = useAtomValue(bioAtom);
  const atomAvatar = useAtomValue(avatarAtom);
  const atomSkills = useAtomValue(skillsAtom);
  const atomLinks = useAtomValue(linksArrayAtom);
  const atomSocials = useAtomValue(socialsArrayAtom);
  const atomLightMode = useAtomValue(lightModeAtom);
  const atomFont = useAtomValue(fontAtom);
  const atomAiConfig = useAtomValue(aiConfigAtom);

  const domainName = String(
    overrideName || (isStatic ? json?.name : atomName || json?.name) || ""
  ).trim();
  const displayName = String(
    overrideDisplay ||
      (isStatic ? json?.title : atomTitle || json?.title) ||
      domainName.replace(/\.base\.eth$/i, "")
  ).trim();
  const avatarRaw = String(
    overrideAvatar || (isStatic ? json?.avatar : atomAvatar || json?.avatar) || ""
  );
  const avatarUrl = avatarRaw ? ipfsCheckedUrl(avatarRaw) : "/logos/logo.png";
  const lightMode = embedded
    ? false
    : Boolean(isStatic ? json?.styles?.lightMode : atomLightMode);
  const font = String(
    (isStatic ? json?.styles?.font : atomFont) || "DM Sans"
  );

  const effectiveAiConfig: BasenameAiConfig | undefined =
    overrideAiConfig || (isStatic ? json?.aiConfig : atomAiConfig || json?.aiConfig);

  const agentHeading =
    effectiveAiConfig?.agentName?.trim() || `Ask ${displayName || domainName}`;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inlineInput, setInlineInput] = useState("");
  const [modalInput, setModalInput] = useState("");
  const [activeSkillId, setActiveSkillId] = useState<string | undefined>(
    undefined
  );
  const [showInlineSkills, setShowInlineSkills] = useState(false);
  const [showModalSkills, setShowModalSkills] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const modalInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!embedded) setOpenModal(isOpen);
  }, [isOpen, embedded, setOpenModal]);

  useEffect(() => {
    // Only scroll the inner chat transcript container when there are messages.
    // Never call scrollIntoView(), which scrolls the entire landing page window.
    if (messages.length === 0) return;
    const container = transcriptRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, isStreaming]);

  useEffect(() => {
    setMessages([]);
    setStatusError(null);
    setActiveSkillId(undefined);
  }, [domainName]);

  const availableSkills = useMemo(
    () => buildSkillsForProfile(effectiveAiConfig),
    [effectiveAiConfig]
  );

  const starterPrompts = useMemo(() => {
    if (starterPromptsOverride && starterPromptsOverride.length > 0) {
      return starterPromptsOverride;
    }
    if (
      effectiveAiConfig?.starterPrompts &&
      effectiveAiConfig.starterPrompts.length > 0
    ) {
      return effectiveAiConfig.starterPrompts;
    }
    const shortName = displayName || domainName || "this profile";
    return [
      `What has ${shortName} been doing?`,
      `Show portfolio & NFTs`,
      `Send 10 USDC on Base`,
    ];
  }, [starterPromptsOverride, effectiveAiConfig, displayName, domainName]);

  const clientContext = useMemo(() => {
    if (embedded) return "";
    const bioText = isStatic ? json?.bio : atomBio || json?.bio;
    const subText = isStatic ? json?.subtitle : atomSubtitle || json?.subtitle;
    const skillText = isStatic ? json?.skills : atomSkills || json?.skills;
    const linksList = isStatic ? json?.links || [] : atomLinks;
    const socialsList = isStatic
      ? Object.entries(json?.socials || {}).map(([k, v]) => `${k}: ${v}`)
      : atomSocials.map((s) => `${s.key}: ${s.value}`);

    const lines = [
      displayName ? `Display Name: ${displayName}` : "",
      subText ? `Subtitle/Location: ${subText}` : "",
      bioText ? `Bio: ${bioText}` : "",
      skillText ? `Skills: ${skillText}` : "",
      socialsList.length > 0 ? `Socials: ${socialsList.join(", ")}` : "",
      Array.isArray(linksList) && linksList.length > 0
        ? `Blocks: ${linksList
            .slice(0, 15)
            .map((l: any) => `${l.title || l.type}${l.url ? ` (${l.url})` : ""}`)
            .join("; ")}`
        : "",
    ].filter(Boolean);

    return lines.join("\n");
  }, [
    embedded,
    isStatic,
    json,
    displayName,
    atomBio,
    atomSubtitle,
    atomSkills,
    atomLinks,
    atomSocials,
  ]);

  if (!domainName) return null;

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const sendMessage = async (
    textOverride?: string,
    skillIdOverride?: string,
    paymentTxHashOverride?: string
  ) => {
    const rawContent = (textOverride ?? (embedded ? inlineInput : modalInput)).trim();
    if (!rawContent || isStreaming) return;

    // Auto-match leading `/command` to a registered skill
    let resolvedSkillId = skillIdOverride ?? activeSkillId;
    let finalPrompt = rawContent;
    if (rawContent.startsWith("/")) {
      const firstToken = rawContent.split(/\s+/)[0].toLowerCase();
      const matched = availableSkills.find(
        (s) => s.command.toLowerCase() === firstToken
      );
      if (matched) {
        resolvedSkillId = matched.id;
        const remainder = rawContent.slice(firstToken.length).trim();
        finalPrompt = remainder
          ? `${matched.promptTemplate}${remainder}`
          : matched.promptTemplate;
      }
    }

    setStatusError(null);
    setActiveSkillId(undefined);
    setShowInlineSkills(false);
    setShowModalSkills(false);
    // Always clear slash inputs or composer text when sending so the / popup never stays open
    if (!textOverride) {
      if (embedded) setInlineInput("");
      else setModalInput("");
    } else {
      setInlineInput((prev) => (prev.startsWith("/") ? "" : prev));
      setModalInput((prev) => (prev.startsWith("/") ? "" : prev));
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: finalPrompt,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      traces: [],
      cards: [],
      citations: [],
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, assistantMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (paymentTxHashOverride) {
        headers["X-PAYMENT"] = paymentTxHashOverride;
      }

      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          name: domainName,
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          activeSkillId: resolvedSkillId,
          paymentTxHash: paymentTxHashOverride || undefined,
          clientContext: clientContext || undefined,
          draftAiConfig: useStudioDraft ? effectiveAiConfig : undefined,
        }),
      });

      if (response.status === 402) {
        const payBody = await response.json().catch(() => ({}));
        const unlockCard = payBody?.card;
        const promptMsg =
          payBody?.verificationError ||
          payBody?.error ||
          "Payment required in Base USDC to unlock this skill.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: promptMsg,
                  cards: unlockCard ? [unlockCard] : [],
                  error: false,
                }
              : m
          )
        );
        setIsStreaming(false);
        return;
      }

      if (response.status === 429) {
        const errBody = await response.json().catch(() => ({}));
        const isMonthlyQuota = errBody?.code === "quota_exceeded";
        const message = isMonthlyQuota
          ? `${domainName} has reached its Free tier monthly limit (${errBody?.limit || 30}/${errBody?.limit || 30} AI messages). All profile links, socials, and Multichain Pay remain open — owners can upgrade to BaseTree Pro in Studio (${errBody?.upgradeUrl || `/name/${domainName}`}) for unlimited hosted AI.`
          : errBody?.error || "Rate limit reached. Please try again shortly.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: message, error: !isMonthlyQuota }
              : m
          )
        );
        setStatusError(isMonthlyQuota ? null : message);
        setIsStreaming(false);
        return;
      }

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        const message =
          errBody?.error || `Request failed (${response.status})`;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: message, error: true } : m
          )
        );
        setStatusError(message);
        setIsStreaming(false);
        return;
      }

      if (!response.body) {
        throw new Error("Empty response stream from server");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const event = JSON.parse(jsonStr);
            if (event.type === "token" && typeof event.text === "string") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + event.text }
                    : m
                )
              );
            } else if (event.type === "tool_start") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        traces: [
                          ...(m.traces || []),
                          {
                            id: event.id,
                            name: event.name,
                            label: event.label || `Running ${event.name}`,
                            status: "running",
                          },
                        ],
                      }
                    : m
                )
              );
            } else if (event.type === "tool_result") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        traces: (m.traces || []).map((t) =>
                          t.id === event.id
                            ? {
                                ...t,
                                summary: event.summary,
                                durationMs: event.durationMs,
                                status: event.ok ? "done" : "error",
                              }
                            : t
                        ),
                      }
                    : m
                )
              );
            } else if (event.type === "card" && event.card) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, cards: [...(m.cards || []), event.card] }
                    : m
                )
              );
            } else if (
              event.type === "citations" &&
              Array.isArray(event.citations)
            ) {
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id !== assistantId) return m;
                  const existing = m.citations || [];
                  const seen = new Set(existing.map((c) => c.url));
                  const merged = [...existing];
                  for (const c of event.citations) {
                    if (c?.url && !seen.has(c.url)) {
                      seen.add(c.url);
                      merged.push(c);
                    }
                  }
                  return { ...m, citations: merged };
                })
              );
            } else if (event.type === "error") {
              const errMsg = event.error || "Assistant error";
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: m.content || errMsg,
                        error: !m.content,
                      }
                    : m
                )
              );
              setStatusError(errMsg);
            }
          } catch {
            // ignore malformed chunk
          }
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const errMsg =
          err?.message || "Could not reach the assistant. Please try again.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content || errMsg, error: true }
              : m
          )
        );
        setStatusError(errMsg);
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleOpenWithPrompt = (promptText?: string, skillId?: string) => {
    if (!embedded) onOpen();
    if (promptText && promptText.trim()) {
      setTimeout(() => {
        sendMessage(promptText.trim(), skillId);
      }, embedded ? 0 : 40);
    }
  };

  const handleInlineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = inlineInput.trim();
    if (!q) {
      if (!embedded) onOpen();
      return;
    }
    setInlineInput("");
    handleOpenWithPrompt(q);
  };

  const handleSkillRun = (skill: ChatSkillItem) => {
    setInlineInput("");
    setModalInput("");
    setShowInlineSkills(false);
    setShowModalSkills(false);
    handleOpenWithPrompt(skill.promptTemplate, skill.id);
  };

  const handleSkillPrefill = (skill: ChatSkillItem, target: "inline" | "modal") => {
    setActiveSkillId(skill.id);
    if (target === "inline") {
      setInlineInput(skill.promptTemplate);
    } else {
      setModalInput(skill.promptTemplate);
      setTimeout(() => modalInputRef.current?.focus(), 20);
    }
  };

  const inlineSlashQuery = inlineInput.startsWith("/")
    ? inlineInput.slice(1)
    : null;
  const modalSlashQuery = modalInput.startsWith("/")
    ? modalInput.slice(1)
    : null;

  const surfaceBg = lightMode
    ? "rgba(255, 255, 255, 0.92)"
    : "rgba(16, 21, 30, 0.92)";
  const inputBg = lightMode ? "#F8FAFC" : "#080B10";
  const borderCol = lightMode
    ? "rgba(15, 23, 42, 0.12)"
    : "rgba(255, 255, 255, 0.10)";
  const borderStrong = lightMode
    ? "rgba(15, 23, 42, 0.18)"
    : "rgba(255, 255, 255, 0.16)";
  const inkPrimary = lightMode ? "#0F172A" : "#F4F6FA";
  const inkMuted = lightMode ? "#475569" : "#8E9BB0";
  const chipBg = lightMode
    ? "rgba(15, 23, 42, 0.04)"
    : "rgba(255, 255, 255, 0.04)";
  const chipHoverBg = lightMode
    ? "rgba(0, 82, 255, 0.08)"
    : "rgba(0, 82, 255, 0.14)";

  const renderTranscript = (maxHeight: string) => (
    <Stack
      ref={transcriptRef}
      spacing={3.5}
      p={embedded ? 4 : 5}
      flex="1"
      overflowY="auto"
      minH={embedded ? "250px" : "300px"}
      maxH={maxHeight}
    >
      {messages.length === 0 ? (
        <Stack spacing={4} py={embedded ? 4 : 7} align="center" textAlign="center">
          <Avatar
            src={avatarUrl}
            name={displayName}
            size="md"
            bg="var(--bt-surface-2)"
            border="1px solid var(--bt-border-strong)"
          />
          <Stack spacing={1} maxW="360px">
            <Text
              fontFamily="heading"
              fontSize="15.5px"
              fontWeight="600"
              color="var(--bt-ink)"
            >
              {agentHeading}
            </Text>
            <Text fontSize="13px" color="var(--bt-ink-muted)" lineHeight="1.55">
              {effectiveAiConfig?.greeting?.trim() ||
                "Inspect Base transactions, multichain balances, NFTs, live web research, or send USDC — type / for skills."}
            </Text>
          </Stack>
          <Wrap spacing={2} justify="center" pt={1}>
            {starterPrompts.map((prompt) => (
              <WrapItem key={`empty-${prompt}`}>
                <Button
                  size="sm"
                  h="32px"
                  px={3}
                  rounded="full"
                  bg="var(--bt-bg)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border-strong)"
                  fontSize="12px"
                  fontWeight="500"
                  _hover={{
                    bg: "var(--bt-surface-2)",
                    borderColor: "var(--bt-accent)",
                  }}
                  onClick={() => sendMessage(prompt)}
                >
                  {prompt}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
        </Stack>
      ) : (
        messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <Stack
              key={msg.id}
              spacing={2}
              align={isUser ? "flex-end" : "flex-start"}
              w="100%"
            >
              {/* Quiet tool execution trace receipts */}
              {!isUser && msg.traces && msg.traces.length > 0 && (
                <Wrap spacing={1.5} maxW="92%">
                  {msg.traces.map((tr) => (
                    <WrapItem key={tr.id}>
                      <HStack
                        spacing={1.5}
                        px={2.5}
                        py={1}
                        rounded="8px"
                        bg="var(--bt-bg)"
                        border="1px solid var(--bt-border)"
                        fontFamily="mono"
                        fontSize="11px"
                        color="var(--bt-ink-muted)"
                      >
                        {tr.status === "running" ? (
                          <Spinner size="xs" color="var(--bt-accent)" />
                        ) : (
                          <RiCheckLine
                            size={13}
                            color={tr.status === "done" ? "#4ADE80" : "#F87171"}
                          />
                        )}
                        <Text>
                          {tr.status === "running"
                            ? tr.label
                            : tr.summary || tr.label}
                        </Text>
                        {tr.durationMs !== undefined && (
                          <Text opacity={0.65}>
                            {(tr.durationMs / 1000).toFixed(1)}s
                          </Text>
                        )}
                      </HStack>
                    </WrapItem>
                  ))}
                </Wrap>
              )}

              {/* Message bubble */}
              {(isUser || msg.content || (!msg.cards?.length && !msg.traces?.length)) && (
                <Box
                  maxW="88%"
                  px={4}
                  py={2.5}
                  rounded="14px"
                  borderBottomRightRadius={isUser ? "4px" : "14px"}
                  borderBottomLeftRadius={isUser ? "14px" : "4px"}
                  bg={
                    isUser
                      ? "var(--bt-accent)"
                      : msg.error
                      ? "rgba(239, 68, 68, 0.12)"
                      : "var(--bt-bg)"
                  }
                  border="1px solid"
                  borderColor={
                    isUser
                      ? "var(--bt-accent)"
                      : msg.error
                      ? "rgba(239, 68, 68, 0.35)"
                      : "var(--bt-border-strong)"
                  }
                  color={isUser ? "#FFFFFF" : "var(--bt-ink)"}
                  fontSize="13.5px"
                  lineHeight="1.6"
                  whiteSpace="pre-wrap"
                >
                  {msg.content ? (
                    <ChatMarkdown content={msg.content} inverted={isUser} />
                  ) : (
                    <HStack spacing={2} py={0.5}>
                      <Spinner size="xs" color="var(--bt-accent)" />
                      <Text fontSize="12.5px" color="var(--bt-ink-muted)">
                        Thinking…
                      </Text>
                    </HStack>
                  )}
                </Box>
              )}

              {/* Inline interactive block cards (USDC Pay, Txs, Balances, NFTs, Links, Basename) */}
              {!isUser && msg.cards && msg.cards.length > 0 && (
                <Stack spacing={2.5} w="100%" maxW="96%">
                  {msg.cards.map((card, cIdx) => (
                    <ChatBlockCard
                      key={`${msg.id}-card-${cIdx}`}
                      card={card}
                      onX402Unlock={(txHash, unlockCard) => {
                        sendMessage(
                          unlockCard.promptText,
                          unlockCard.skillId,
                          txHash
                        );
                      }}
                    />
                  ))}
                </Stack>
              )}

              {/* Web search citation pills */}
              {!isUser && msg.citations && msg.citations.length > 0 && (
                <Wrap spacing={1.5} maxW="94%" pt={0.5}>
                  {msg.citations.map((cit, idx) => (
                    <WrapItem key={`${cit.url}-${idx}`}>
                      <Button
                        as="a"
                        href={cit.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="xs"
                        h="24px"
                        px={2}
                        rounded="6px"
                        bg="var(--bt-bg)"
                        color="var(--bt-ink-muted)"
                        border="1px solid var(--bt-border)"
                        fontFamily="mono"
                        fontSize="10.5px"
                        fontWeight="500"
                        rightIcon={<RiExternalLinkLine size={11} />}
                        _hover={{
                          color: "var(--bt-ink)",
                          borderColor: "var(--bt-accent)",
                        }}
                      >
                        {cit.title.slice(0, 28)}
                      </Button>
                    </WrapItem>
                  ))}
                </Wrap>
              )}
            </Stack>
          );
        })
      )}
    </Stack>
  );

  // Embedded full-panel mode (used in Homepage Hero)
  if (embedded) {
    return (
      <Flex
        direction="column"
        w="100%"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        rounded="18px"
        overflow="hidden"
      >
        <Flex
          px={4}
          py={3}
          align="center"
          justify="space-between"
          borderBottom="1px solid var(--bt-border)"
        >
          <HStack spacing={2.5} minW={0}>
            <Box position="relative" flexShrink={0}>
              <Avatar
                src={avatarUrl}
                name={displayName}
                w="30px"
                h="30px"
                bg="var(--bt-surface-2)"
                border="1px solid var(--bt-border-strong)"
              />
              <Box
                position="absolute"
                bottom="-1px"
                right="-1px"
                w="9px"
                h="9px"
                rounded="full"
                bg="#22C55E"
                border="2px solid #10151E"
              />
            </Box>
            <Stack spacing={0} minW={0}>
              <Text
                fontFamily="heading"
                fontSize="14px"
                fontWeight="600"
                color="var(--bt-ink)"
                noOfLines={1}
              >
                {displayName}
              </Text>
              <Text
                fontFamily="mono"
                fontSize="11px"
                color="var(--bt-ink-muted)"
                noOfLines={1}
              >
                {domainName} · live tools &amp; web search
              </Text>
            </Stack>
          </HStack>

          {messages.length > 0 && (
            <IconButton
              aria-label="Clear conversation"
              size="xs"
              variant="ghost"
              color="var(--bt-ink-muted)"
              _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
              icon={<RiDeleteBin6Line size={15} />}
              onClick={() => {
                stopStreaming();
                setMessages([]);
                setStatusError(null);
              }}
            />
          )}
        </Flex>

        {renderTranscript("360px")}

        <Box
          p={3}
          borderTop="1px solid var(--bt-border)"
          bg="var(--bt-bg)"
          position="relative"
        >
          {!isStreaming && (showInlineSkills || inlineSlashQuery !== null) && (
            <ChatSkillsMenu
              skills={availableSkills}
              slashQuery={inlineSlashQuery}
              onRunSkill={handleSkillRun}
              onPrefillSkill={(s) => handleSkillPrefill(s, "inline")}
              onClose={() => {
                setShowInlineSkills(false);
                setInlineInput((prev) => (prev.startsWith("/") ? "" : prev));
              }}
            />
          )}
          <Box as="form" onSubmit={handleInlineSubmit}>
            <Flex
              align="center"
              gap={1.5}
              p="4px 4px 4px 6px"
              rounded="12px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              _focusWithin={{ borderColor: "var(--bt-accent)" }}
            >
              <IconButton
                aria-label="Open skills menu"
                size="sm"
                h="34px"
                w="34px"
                minW="34px"
                rounded="8px"
                variant="ghost"
                color={showInlineSkills ? "#60A5FA" : "var(--bt-ink-muted)"}
                _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                icon={<RiTerminalBoxLine size={17} />}
                onClick={() => setShowInlineSkills((v) => !v)}
              />
              <Input
                variant="unstyled"
                placeholder={`Ask ${displayName} or type / for skills…`}
                value={inlineInput}
                h="36px"
                color="var(--bt-ink)"
                fontSize="13.5px"
                _placeholder={{ color: "var(--bt-ink-muted)" }}
                isDisabled={isStreaming}
                onChange={(e) => setInlineInput(e.currentTarget.value)}
              />
              {isStreaming ? (
                <IconButton
                  aria-label="Stop response"
                  h="34px"
                  w="34px"
                  minW="34px"
                  rounded="8px"
                  bg="rgba(239, 68, 68, 0.16)"
                  color="#F87171"
                  icon={<RiStopCircleLine size={18} />}
                  onClick={stopStreaming}
                />
              ) : (
                <IconButton
                  type="submit"
                  aria-label="Send message"
                  h="34px"
                  w="34px"
                  minW="34px"
                  rounded="8px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  isDisabled={!inlineInput.trim()}
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                  icon={<RiArrowUpLine size={18} />}
                />
              )}
            </Flex>
          </Box>
          {statusError && (
            <Text fontSize="11px" color="#F87171" mt={1.5} px={1}>
              {statusError}
            </Text>
          )}
        </Box>
      </Flex>
    );
  }

  return (
    <>
      {/* Primary Profile Conversational Card */}
      <Box
        w="100%"
        p={4}
        rounded="16px"
        bg={surfaceBg}
        border="1px solid"
        borderColor={borderCol}
        backdropFilter="blur(12px)"
        position="relative"
        boxShadow={
          lightMode
            ? "0 6px 24px rgba(15, 23, 42, 0.06)"
            : "0 10px 30px rgba(0, 0, 0, 0.32)"
        }
        transition="border-color 0.18s ease"
        _hover={{ borderColor: borderStrong }}
      >
        {!isStreaming && (showInlineSkills || inlineSlashQuery !== null) && (
          <ChatSkillsMenu
            skills={availableSkills}
            slashQuery={inlineSlashQuery}
            onRunSkill={handleSkillRun}
            onPrefillSkill={(s) => handleSkillPrefill(s, "inline")}
            onClose={() => {
              setShowInlineSkills(false);
              setInlineInput((prev) => (prev.startsWith("/") ? "" : prev));
            }}
          />
        )}

        <Stack spacing={3}>
          <Flex align="center" justify="space-between" gap={3}>
            <HStack spacing={2.5} minW={0}>
              <Box position="relative" flexShrink={0}>
                <Avatar
                  src={avatarUrl}
                  name={displayName}
                  w="30px"
                  h="30px"
                  bg="var(--bt-surface-2)"
                  border="1px solid"
                  borderColor={borderStrong}
                />
                <Box
                  position="absolute"
                  bottom="-1px"
                  right="-1px"
                  w="9px"
                  h="9px"
                  rounded="full"
                  bg="#22C55E"
                  border="2px solid"
                  borderColor={lightMode ? "#FFFFFF" : "#10151E"}
                />
              </Box>
              <Stack spacing={0} minW={0} textAlign="left">
                <Text
                  fontFamily="heading"
                  fontSize="14px"
                  fontWeight="600"
                  letterSpacing="-0.01em"
                  color={inkPrimary}
                  lineHeight="1.25"
                  noOfLines={1}
                >
                  {agentHeading}
                </Text>
                <Text
                  fontFamily="mono"
                  fontSize="11.5px"
                  color={inkMuted}
                  lineHeight="1.3"
                  noOfLines={1}
                >
                  {domainName} · on-chain &amp; web
                </Text>
              </Stack>
            </HStack>

            {messages.length > 0 && (
              <Button
                size="xs"
                h="28px"
                px={2.5}
                rounded="8px"
                bg="transparent"
                color={inkMuted}
                border="1px solid"
                borderColor={borderCol}
                fontFamily="mono"
                fontSize="11px"
                fontWeight="500"
                _hover={{ color: inkPrimary, borderColor: borderStrong }}
                onClick={onOpen}
              >
                Resume ({messages.length})
              </Button>
            )}
          </Flex>

          {/* Direct inline prompt composer with `/` skills trigger */}
          <Box as="form" onSubmit={handleInlineSubmit}>
            <Flex
              align="center"
              gap={1.5}
              p="4px 4px 4px 6px"
              rounded="12px"
              bg={inputBg}
              border="1px solid"
              borderColor={borderStrong}
              transition="border-color 0.15s ease"
              _focusWithin={{ borderColor: "var(--bt-accent)" }}
            >
              <IconButton
                aria-label="Browse skills"
                h="36px"
                w="36px"
                minW="36px"
                rounded="8px"
                variant="ghost"
                color={showInlineSkills ? "#60A5FA" : inkMuted}
                _hover={{ color: inkPrimary, bg: chipBg }}
                icon={<RiTerminalBoxLine size={17} />}
                onClick={() => setShowInlineSkills((v) => !v)}
              />
              <Input
                variant="unstyled"
                value={inlineInput}
                onChange={(e) => setInlineInput(e.currentTarget.value)}
                placeholder={`Ask anything or type / for skills…`}
                fontSize="14px"
                h="36px"
                color={inkPrimary}
                _placeholder={{ color: inkMuted }}
              />
              <IconButton
                type="submit"
                aria-label="Send question"
                h="36px"
                w="36px"
                minW="36px"
                rounded="9px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                _hover={{ bg: "var(--bt-accent-hover)" }}
                icon={<RiArrowUpLine size={18} />}
              />
            </Flex>
          </Box>

          {/* Quick skill & prompt pills */}
          <Wrap spacing={1.5}>
            {starterPrompts.map((prompt) => (
              <WrapItem key={prompt}>
                <Button
                  size="xs"
                  h="29px"
                  px={3}
                  rounded="full"
                  bg={chipBg}
                  color={inkMuted}
                  border="1px solid"
                  borderColor={borderCol}
                  fontSize="12px"
                  fontWeight="500"
                  transition="all 0.15s ease"
                  _hover={{
                    bg: chipHoverBg,
                    color: inkPrimary,
                    borderColor: "rgba(0, 82, 255, 0.45)",
                  }}
                  onClick={() => handleOpenWithPrompt(prompt)}
                >
                  {prompt}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
        </Stack>
      </Box>

      {/* Focused Streaming Conversation Modal */}
      <Modal
        isOpen={isOpen}
        onClose={() => {
          stopStreaming();
          setShowModalSkills(false);
          onClose();
        }}
        initialFocusRef={modalInputRef}
        isCentered
        size="xl"
        scrollBehavior="inside"
      >
        <ModalOverlay bg="rgba(4, 7, 12, 0.78)" backdropFilter="blur(8px)" />
        <ModalContent
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border-strong)"
          rounded="18px"
          color="var(--bt-ink)"
          fontFamily={font}
          maxH="86vh"
          mx={3}
          overflow="hidden"
          boxShadow="0 24px 64px rgba(0, 0, 0, 0.55)"
        >
          <ModalHeader py={3.5} px={5} borderBottom="1px solid var(--bt-border)">
            <Flex align="center" justify="space-between" pr={8}>
              <HStack spacing={3} minW={0}>
                <Box position="relative" flexShrink={0}>
                  <Avatar
                    src={avatarUrl}
                    name={displayName}
                    size="sm"
                    bg="var(--bt-surface-2)"
                    border="1px solid var(--bt-border-strong)"
                  />
                  <Box
                    position="absolute"
                    bottom="-1px"
                    right="-1px"
                    w="9px"
                    h="9px"
                    rounded="full"
                    bg="#22C55E"
                    border="2px solid #10151E"
                  />
                </Box>
                <Stack spacing={0} minW={0}>
                  <Text
                    fontFamily="heading"
                    fontSize="15px"
                    fontWeight="600"
                    letterSpacing="-0.01em"
                    color="var(--bt-ink)"
                    noOfLines={1}
                  >
                    {agentHeading}
                  </Text>
                  <Text
                    fontSize="11.5px"
                    fontFamily="mono"
                    color="var(--bt-ink-muted)"
                    noOfLines={1}
                  >
                    {domainName} · on-chain, web &amp; skills
                  </Text>
                </Stack>
              </HStack>

              <HStack spacing={1.5}>
                <Button
                  as="a"
                  href={`/api/agent/${encodeURIComponent(domainName)}/agent.json`}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="xs"
                  h="26px"
                  px={2}
                  rounded="7px"
                  bg="var(--bt-bg)"
                  color="var(--bt-ink-muted)"
                  border="1px solid var(--bt-border)"
                  fontFamily="mono"
                  fontSize="10.5px"
                  display={["none", "inline-flex"]}
                  _hover={{ color: "var(--bt-ink)", borderColor: "var(--bt-accent)" }}
                >
                  agent.json
                </Button>
                <Button
                  as="a"
                  href={`/${encodeURIComponent(domainName)}/llms.txt`}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="xs"
                  h="26px"
                  px={2}
                  rounded="7px"
                  bg="var(--bt-bg)"
                  color="var(--bt-ink-muted)"
                  border="1px solid var(--bt-border)"
                  fontFamily="mono"
                  fontSize="10.5px"
                  display={["none", "inline-flex"]}
                  _hover={{ color: "var(--bt-ink)", borderColor: "var(--bt-accent)" }}
                >
                  llms.txt
                </Button>
                {messages.length > 0 && (
                  <IconButton
                    aria-label="Clear conversation"
                    size="sm"
                    variant="ghost"
                    rounded="8px"
                    color="var(--bt-ink-muted)"
                    _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                    icon={<RiDeleteBin6Line size={16} />}
                    onClick={() => {
                      stopStreaming();
                      setMessages([]);
                      setStatusError(null);
                    }}
                  />
                )}
              </HStack>
            </Flex>
          </ModalHeader>
          <ModalCloseButton
            color="var(--bt-ink-muted)"
            _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
            top={3.5}
            right={3.5}
          />

          <ModalBody p={0} display="flex" flexDirection="column" minH="440px">
            {renderTranscript("58vh")}

            {/* Bottom composer with `/` skills menu */}
            <Box
              p={3.5}
              borderTop="1px solid var(--bt-border)"
              bg="var(--bt-bg)"
              position="relative"
            >
              {!isStreaming && (showModalSkills || modalSlashQuery !== null) && (
                <ChatSkillsMenu
                  skills={availableSkills}
                  slashQuery={modalSlashQuery}
                  onRunSkill={handleSkillRun}
                  onPrefillSkill={(s) => handleSkillPrefill(s, "modal")}
                  onClose={() => {
                    setShowModalSkills(false);
                    setModalInput((prev) => (prev.startsWith("/") ? "" : prev));
                  }}
                />
              )}

              <Flex
                align="center"
                gap={1.5}
                p="4px 4px 4px 6px"
                rounded="12px"
                bg="var(--bt-surface)"
                border="1px solid var(--bt-border-strong)"
                _focusWithin={{ borderColor: "var(--bt-accent)" }}
              >
                <IconButton
                  aria-label="Open skills menu"
                  h="38px"
                  w="38px"
                  minW="38px"
                  rounded="9px"
                  variant="ghost"
                  color={showModalSkills ? "#60A5FA" : "var(--bt-ink-muted)"}
                  _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                  icon={<RiTerminalBoxLine size={18} />}
                  onClick={() => setShowModalSkills((v) => !v)}
                />
                <Input
                  ref={modalInputRef}
                  variant="unstyled"
                  placeholder={`Message ${displayName || domainName} or type / for skills…`}
                  value={modalInput}
                  h="38px"
                  color="var(--bt-ink)"
                  fontSize="14px"
                  _placeholder={{ color: "var(--bt-ink-muted)" }}
                  isDisabled={isStreaming}
                  onChange={(e) => setModalInput(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                />
                {isStreaming ? (
                  <IconButton
                    aria-label="Stop response"
                    h="38px"
                    w="38px"
                    minW="38px"
                    rounded="9px"
                    bg="rgba(239, 68, 68, 0.16)"
                    color="#F87171"
                    border="1px solid rgba(239, 68, 68, 0.35)"
                    _hover={{ bg: "rgba(239, 68, 68, 0.26)" }}
                    icon={<RiStopCircleLine size={19} />}
                    onClick={stopStreaming}
                  />
                ) : (
                  <IconButton
                    aria-label="Send message"
                    h="38px"
                    w="38px"
                    minW="38px"
                    rounded="9px"
                    bg="var(--bt-accent)"
                    color="#FFFFFF"
                    isDisabled={!modalInput.trim()}
                    _hover={{ bg: "var(--bt-accent-hover)" }}
                    icon={<RiArrowUpLine size={19} />}
                    onClick={() => sendMessage()}
                  />
                )}
              </Flex>
              {statusError && (
                <Text fontSize="11.5px" color="#F87171" mt={1.5} px={1}>
                  {statusError}
                </Text>
              )}
            </Box>
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
}
