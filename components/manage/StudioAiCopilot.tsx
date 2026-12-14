import { trackStudioEvent } from "core/lib/studio/metrics";
import { useAccount, useSignMessage } from "wagmi";
import { studioAuthMessage, studioRequestDigest } from "core/lib/studio/auth";
import React, { useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  HStack,
  IconButton,
  Input,
  Spinner,
  Stack,
  Text,
  Wrap,
  WrapItem,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import {
  RiArrowUpLine,
  RiCheckLine,
  RiDeleteBinLine,
  RiExternalLinkLine,
  RiTerminalBoxLine,
} from "react-icons/ri";
import { useAtom } from "jotai";
import ChatMarkdown from "components/Profile/ChatMarkdown";
import type { WebCitation } from "core/lib/ai/tools/types";
import { applyStudioProposal, draftRevision, proposalDiff } from "core/lib/studio/proposals";
import type { StudioProposal } from "core/lib/studio/proposals";
import type { DraftProfile } from "core/lib/studio/draft";
import { useAtomValue } from "jotai";
import { selectedBlockIdAtom, openStudioAssistantAtom } from "core/atoms";

interface TraceItem {
  id: string;
  name: string;
  label: string;
  status: "running" | "done" | "error";
  summary?: string;
}

interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  traces?: TraceItem[];
  proposals?: StudioProposal[];
  citations?: WebCitation[];
  isError?: boolean;
}

interface Props {
  domainName: string;
  draftProfile: DraftProfile;
  onApplyDraft: (profile: DraftProfile) => void;
  mode?: "edit" | "test";
}

const STARTER_ACTIONS = [
  "Research my X, GitHub, and web presence and draft my full BaseTree profile",
  "Rewrite my bio & skills so they read sharper and more concrete",
  "Configure my public AI Agent persona, greeting, and starter prompts",
  "Suggest a clearer order for my page content",
  "Check my multichain portfolio & recent on-chain activity",
];

export default function StudioAiCopilot({ domainName, draftProfile, onApplyDraft, mode = "edit" }: Props) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const toast = useToast();
  const [selectedBlockId, setSelectedBlockId] = useAtom(selectedBlockIdAtom);
  const [assistantRequested, setAssistantRequested] = useAtom(openStudioAssistantAtom);
  useEffect(() => { if (assistantRequested && mode === "edit") { onOpen(); setAssistantRequested(false); } }, [assistantRequested, mode, onOpen, setAssistantRequested]);

  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState("");
  const [importUrl, setImportUrl] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    setMessages([]);
    setAppliedIds(new Set());
    return () => { activeRequest.current?.abort(); };
  }, [domainName, address]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const applyProposal = (proposal: StudioProposal) => {
    if (appliedIds.has(proposal.id)) return;
    try {
      const next = applyStudioProposal(draftProfile, proposal);
      onApplyDraft(next);
      trackStudioEvent("proposal_applied", { count: proposal.payload.operations?.length || 1 });
      if (proposal.kind === "block_operations") {
        const operation = proposal.payload.operations?.find((item: any) => item.type !== "remove");
        const target = operation?.block?.id || operation?.newId || operation?.id;
        if (next.links.some(block => block.id === target)) setSelectedBlockId(target);
      }
      onClose();
      setAppliedIds(previous => new Set(previous).add(proposal.id));
      toast({ status: "success", title: "Suggestion applied to your draft", description: "Review your page. Undo is available before publishing.", duration: 3000 });
    } catch (error) {
      toast({ status: "warning", title: "Suggestion needs refreshing", description: error instanceof Error ? error.message : "Your page changed.", duration: 5000 });
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || isStreaming) return;

    const userMsg: CopilotMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      content,
    };
    const assistantId = `a-${crypto.randomUUID()}`;
    const assistantMsg: CopilotMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      traces: [],
      proposals: [],
      citations: [],
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, assistantMsg]);
    setInput("");
    setIsStreaming(true);

    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      if (!address) throw new Error("Connect the wallet that manages this Basename.");
      const payload = {
        name: domainName,
        draftProfile,
        messages: nextHistory.map(m => ({ role: m.role, content: m.content })),
        context: { mode, selectedBlockId },
      };
      const unsigned = { address, timestamp: Date.now(), nonce: crypto.randomUUID() };
      setIsAuthorizing(true);
      const signature = await signMessageAsync({ message: studioAuthMessage(domainName, unsigned, studioRequestDigest(payload)) });
      setIsAuthorizing(false);
      if (controller.signal.aborted) return;
      controller.signal.throwIfAborted();
      const res = await fetch("/api/ai/studio-assist", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, selectedBlockId, proof: { ...unsigned, signature } }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody?.error || `Studio AI request failed (HTTP ${res.status})`
        );
      }

      controller.signal.throwIfAborted();
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const handleEvent = (eventName: string, dataStr: string) => {
        let payload: any;
        try {
          payload = JSON.parse(dataStr);
        } catch {
          return;
        }

        if (eventName === "tool_start") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    traces: [
                      ...(m.traces || []),
                      {
                        id: payload.id,
                        name: payload.name,
                        label: payload.label || payload.name,
                        status: "running",
                      },
                    ],
                  }
                : m
            )
          );
        } else if (eventName === "tool_result") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    traces: (m.traces || []).map((t) =>
                      t.id === payload.id
                        ? {
                            ...t,
                            status: payload.ok ? "done" : "error",
                            summary: payload.summary,
                          }
                        : t
                    ),
                  }
                : m
            )
          );
        } else if (eventName === "proposal") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, proposals: [...(m.proposals || []), payload] }
                : m
            )
          );
        } else if (eventName === "citations") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, citations: Array.isArray(payload) ? payload : [] }
                : m
            )
          );
        } else if (eventName === "token") {
          const delta = String(payload?.delta || "");
          if (!delta) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + delta } : m
            )
          );
        } else if (eventName === "error") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: payload?.message || "Studio AI failed.",
                    isError: true,
                  }
                : m
            )
          );
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        controller.signal.throwIfAborted();
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";
        for (const chunk of chunks) {
          let evName = "message";
          let dataLine = "";
          for (const line of chunk.split("\n")) {
            if (line.startsWith("event:")) evName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
          }
          if (dataLine) handleEvent(evName, dataLine);
        }
      }
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: err?.name === "AbortError" ? "Response stopped. Your draft has been kept." : err?.message || "Could not reach the Studio assistant.",
                isError: true,
              }
            : m
        )
      );
    } finally {
      setIsAuthorizing(false);
      setIsStreaming(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        h="44px"
        px={3.5}
        rounded="9px"
        bg="rgba(0, 82, 255, 0.14)"
        color="#FFFFFF"
        border="1px solid rgba(0, 82, 255, 0.45)"
        fontSize="13px"
        fontWeight="600"
        leftIcon={<RiTerminalBoxLine size={15} color="#78A6FF" />}
        _hover={{ bg: "rgba(0, 82, 255, 0.24)", borderColor: "var(--bt-accent)" }}
        onClick={onOpen}
      >
        {mode === "test" ? "Test assistant" : "Ask assistant"}
      </Button>

      <Drawer isOpen={isOpen} placement="right" onClose={onClose} size="md">
        <DrawerOverlay bg="rgba(0, 0, 0, 0.6)" backdropFilter="blur(4px)" />
        <DrawerContent
          bg="var(--bt-bg)"
          borderLeft="1px solid var(--bt-border-strong)"
          color="var(--bt-ink)"
        >
          <DrawerHeader
            px={5}
            py={4}
            borderBottom="1px solid var(--bt-border)"
            bg="var(--bt-surface)"
          >
            <Flex align="center" justify="space-between" pr={7}>
              <Stack spacing={0}>
                <HStack spacing={2}>
                  <RiTerminalBoxLine size={16} color="#78A6FF" />
                  <Text fontFamily="heading" fontSize="16px" fontWeight="700">
                    {mode === "test" ? "Test your draft assistant" : "Your page assistant"}
                  </Text>
                </HStack>
                <Text fontSize="12px" color="var(--bt-ink-muted)" fontWeight="400">
                  {mode === "test" ? `Private draft test for ${domainName}` : `Research and content suggestions for ${domainName}`}
                </Text>
              </Stack>
              {messages.length > 0 && (
                <IconButton
                  aria-label="Clear copilot chat"
                  size="xs"
                  variant="ghost"
                  color="var(--bt-ink-muted)"
                  icon={<RiDeleteBinLine size={14} />}
                  onClick={() => setMessages([])}
                />
              )}
            </Flex>
            <DrawerCloseButton top={4} right={4} color="var(--bt-ink-muted)" />
          </DrawerHeader>

          <DrawerBody p={0} display="flex" flexDirection="column" minH={0}>
            <Box ref={scrollRef} flex="1" overflowY="auto" px={5} py={4}>
              {messages.length === 0 ? (
                <Stack spacing={4}>
                  <Box
                    p={4}
                    rounded="12px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border)"
                  >
                    <Text fontSize="13.5px" color="var(--bt-ink)" lineHeight={1.55}>
                      {mode === "test" ? "Try a visitor’s question using your current draft and enabled read capabilities. This private test does not edit or publish your page." : <>Tell me your X handle, LinkedIn, GitHub, or website — I can
                      search the web, read your pages, inspect your on-chain
                      activity, and draft your profile, links, and AI Agent setup.
                      Nothing is written on-chain until you click{" "}
                      <Box as="span" fontWeight="600" color="#78A6FF">
                        Publish
                      </Box>
                      .</>}
                    </Text>
                  </Box>

                  {mode === "edit" && (
                    <Box
                      p={3.5}
                      rounded="12px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border)"
                    >
                      <Stack spacing={2}>
                        <Text
                          fontFamily="mono"
                          fontSize="11px"
                          textTransform="uppercase"
                          letterSpacing="0.08em"
                          color="var(--bt-ink-muted)"
                        >
                          Draft from your website
                        </Text>
                        <Flex gap={2} direction={["column", "row"]}>
                          <Input
                            aria-label="Website URL to draft from"
                            placeholder="https://yoursite.com"
                            value={importUrl}
                            onChange={(e) => setImportUrl(e.target.value)}
                            h="44px"
                            rounded="10px"
                            bg="var(--bt-bg)"
                            border="1px solid var(--bt-border)"
                            fontSize="13px"
                          />
                          <Button
                            h="44px"
                            px={4}
                            rounded="10px"
                            bg="var(--bt-accent)"
                            color="#FFFFFF"
                            flexShrink={0}
                            isDisabled={!/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(importUrl.trim()) || isStreaming}
                            onClick={() => {
                              const cleaned = importUrl.trim();
                              setImportUrl("");
                              void sendMessage(
                                `Read ${cleaned} using read_profile_link and propose updates for my profile copy, socials, links, and AI agent setup grounded only in facts from that page.`
                              );
                            }}
                          >
                            Draft from URL
                          </Button>
                        </Flex>
                      </Stack>
                    </Box>
                  )}

                  <Stack spacing={2}>
                    <Text
                      fontFamily="mono"
                      fontSize="11px"
                      textTransform="uppercase"
                      letterSpacing="0.08em"
                      color="var(--bt-ink-muted)"
                    >
                      Quick Actions
                    </Text>
                    {(mode === "test" ? (draftProfile.aiConfig?.starterPrompts?.filter(Boolean).length ? draftProfile.aiConfig.starterPrompts.filter(Boolean) : ["What can you tell me about this person’s work?", "Which page content can you help me find?", "How can I get in touch?"]) : STARTER_ACTIONS).map((prompt: string) => (
                      <Button
                        key={prompt}
                        onClick={() => sendMessage(prompt)}
                        h="auto"
                        py={3}
                        px={3.5}
                        rounded="10px"
                        justifyContent="flex-start"
                        textAlign="left"
                        whiteSpace="normal"
                        bg="var(--bt-surface)"
                        color="var(--bt-ink)"
                        border="1px solid var(--bt-border)"
                        fontSize="13px"
                        fontWeight="500"
                        _hover={{
                          bg: "var(--bt-surface-2)",
                          borderColor: "var(--bt-accent)",
                        }}
                      >
                        {prompt}
                      </Button>
                    ))}
                  </Stack>
                </Stack>
              ) : (
                <Stack spacing={4}>
                  {messages.map((m) => (
                    <Stack
                      key={m.id}
                      spacing={2}
                      align={m.role === "user" ? "flex-end" : "flex-start"}
                    >
                      {m.role === "user" ? (
                        <Box
                          maxW="88%"
                          px={3.5}
                          py={2.5}
                          rounded="12px"
                          bg="var(--bt-accent)"
                          color="#FFFFFF"
                          fontSize="13.5px"
                        >
                          {m.content}
                        </Box>
                      ) : (
                        <Stack spacing={2.5} w="100%">
                          {/* Tool trace pills */}
                          {m.traces && m.traces.length > 0 && (
                            <Wrap spacing={1.5}>
                              {m.traces.map((t) => (
                                <WrapItem key={t.id}>
                                  <HStack
                                    spacing={1.5}
                                    px={2.5}
                                    py={1}
                                    rounded="full"
                                    bg="var(--bt-surface)"
                                    border="1px solid var(--bt-border)"
                                    fontSize="11px"
                                    fontFamily="mono"
                                    color="var(--bt-ink-muted)"
                                  >
                                    {t.status === "running" ? (
                                      <Spinner size="xs" color="var(--bt-accent)" />
                                    ) : (
                                      <Box
                                        w="6px"
                                        h="6px"
                                        rounded="full"
                                        bg={t.status === "done" ? "#4ADE80" : "#F87171"}
                                      />
                                    )}
                                    <Text>{t.summary || t.label}</Text>
                                  </HStack>
                                </WrapItem>
                              ))}
                            </Wrap>
                          )}

                          {/* Draft Proposal Cards */}
                          {m.proposals &&
                            m.proposals.map((prop) => {
                              const isApplied = appliedIds.has(prop.id);
                              return (
                                <Box
                                  key={prop.id}
                                  p={3.5}
                                  rounded="12px"
                                  bg="var(--bt-surface)"
                                  border="1px solid"
                                  borderColor={
                                    isApplied
                                      ? "rgba(74, 222, 128, 0.5)"
                                      : "rgba(0, 82, 255, 0.45)"
                                  }
                                >
                                  <Flex
                                    align="center"
                                    justify="space-between"
                                    gap={2}
                                    mb={2.5}
                                  >
                                    <Badge
                                      px={2}
                                      py={0.5}
                                      rounded="full"
                                      bg="rgba(0, 82, 255, 0.16)"
                                      color="#78A6FF"
                                      fontFamily="mono"
                                      fontSize="10px"
                                    >
                                      {prop.kind === "profile_fields"
                                        ? "Profile Draft"
                                        : prop.kind === "socials_and_links"
                                        ? "Socials & Links Draft"
                                        : prop.kind === "block_operations" ? "Page content suggestion" : "Assistant suggestion"}
                                    </Badge>
                                    <Button
                                      size="xs"
                                      h="44px"
                                      px={3}
                                      rounded="8px"
                                      bg={isApplied ? "rgba(34,197,94,0.16)" : "var(--bt-accent)"}
                                      color={isApplied ? "#4ADE80" : "#FFFFFF"}
                                      leftIcon={
                                        isApplied ? <RiCheckLine size={13} /> : undefined
                                      }
                                      _hover={{
                                        bg: isApplied
                                          ? "rgba(34,197,94,0.2)"
                                          : "var(--bt-accent-hover)",
                                      }}
                                      isDisabled={isApplied || prop.baseRevision !== draftRevision(draftProfile)}
                                      onClick={() => applyProposal(prop)}
                                    >
                                      {isApplied ? "Applied" : "Apply to Draft"}
                                    </Button>
                                  </Flex>

                                  <Text fontSize="12px" color="var(--bt-ink-muted)" mb={2}>
                                    {prop.summary}
                                  </Text>

                                  {!isApplied && prop.baseRevision !== draftRevision(draftProfile) && <Text role="status" fontSize="12px" color="var(--bt-ink-muted)">Your page changed. Ask for a refreshed suggestion.</Text>}
                                  {!isApplied && prop.baseRevision === draftRevision(draftProfile) && <Stack spacing={1} fontSize="13px">{(() => { try { return proposalDiff(draftProfile, prop).map((change, index) => <Text key={index}>{change}</Text>); } catch { return <Text>Invalid suggestion. Ask the assistant to try again.</Text>; } })()}</Stack>}
                                  {!isApplied && <Flex mt={3} gap={2} wrap="wrap"><Button h="44px" size="sm" variant="ghost" onClick={() => setMessages(previous => previous.map(message => ({ ...message, proposals: message.proposals?.filter(item => item.id !== prop.id) })))}>Dismiss</Button>{prop.baseRevision !== draftRevision(draftProfile) && <Button h="44px" size="sm" variant="outline" isDisabled={isStreaming} onClick={() => sendMessage(`Refresh this suggestion against my current page: ${prop.summary}`)}>Refresh suggestion</Button>}</Flex>}
                                </Box>
                              );
                            })}

                          {/* Streamed Markdown answer */}
                          {(m.content || isStreaming) && (
                            <Box
                              p={3.5}
                              rounded="12px"
                              bg="var(--bt-surface)"
                              border="1px solid"
                              borderColor={m.isError ? "red.400" : "var(--bt-border)"}
                              fontSize="13.5px"
                            >
                              {m.content ? (
                                <ChatMarkdown content={m.content} />
                              ) : (
                                <HStack spacing={2} color="var(--bt-ink-muted)">
                                  <Spinner size="xs" color="var(--bt-accent)" />
                                  <Text fontSize="12.5px">Thinking…</Text>
                                </HStack>
                              )}
                            </Box>
                          )}

                          {/* Citations */}
                          {m.citations && m.citations.length > 0 && (
                            <Wrap spacing={1.5}>
                              {m.citations.map((c, idx) => (
                                <WrapItem key={`${c.url}-${idx}`}>
                                  <Button
                                    as="a"
                                    href={c.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    size="xs"
                                    h="44px"
                                    px={2}
                                    rounded="full"
                                    bg="var(--bt-surface)"
                                    border="1px solid var(--bt-border)"
                                    color="var(--bt-ink-muted)"
                                    fontSize="10.5px"
                                    rightIcon={<RiExternalLinkLine size={11} />}
                                    _hover={{ color: "var(--bt-ink)" }}
                                  >
                                    {c.title.slice(0, 28)}
                                  </Button>
                                </WrapItem>
                              ))}
                            </Wrap>
                          )}
                        </Stack>
                      )}
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>

            {isAuthorizing && <Text px={4} py={2} fontSize="13px" role="status">Confirm the Studio request in your wallet. This does not publish or transfer funds.</Text>}
            {isStreaming && !isAuthorizing && <Button mx={4} mb={2} h="44px" variant="outline" onClick={() => activeRequest.current?.abort()}>Stop response</Button>}
            {/* Bottom composer */}
            <Flex
              p={3.5}
              gap={2}
              borderTop="1px solid var(--bt-border)"
              bg="var(--bt-surface)"
              align="center"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="e.g. Pull my info from x.com/handle & LinkedIn…"
                h="44px"
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                color="var(--bt-ink)"
                fontSize="13.5px"
                isDisabled={isStreaming}
                _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              />
              <IconButton
                aria-label="Send to Studio AI"
                h="44px"
                w="44px"
                rounded="10px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                isLoading={isStreaming}
                isDisabled={!input.trim()}
                _hover={{ bg: "var(--bt-accent-hover)" }}
                icon={<RiArrowUpLine size={18} />}
                onClick={() => sendMessage()}
              />
            </Flex>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}
