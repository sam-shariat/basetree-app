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
import {
  aiConfigAtom,
  bioAtom,
  linksArrayAtom,
  linksAtom,
  skillsAtom,
  socialsArrayAtom,
  subtitleAtom,
  titleAtom,
} from "core/atoms";
import { getSocialTitle } from "core/utils/constants";
import { setOrderInCustomLinks } from "core/utils";
import ChatMarkdown from "components/Profile/ChatMarkdown";
import type { WebCitation } from "core/lib/ai/tools/types";
import type { StudioProposal } from "pages/api/ai/studio-assist";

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
  draftProfile: Record<string, any>;
}

const STARTER_ACTIONS = [
  "Research my X, GitHub, and web presence and draft my full BaseTree profile",
  "Rewrite my bio & skills so they read sharper and more concrete",
  "Configure my public AI Agent persona, greeting, and starter prompts",
  "Check my multichain portfolio & recent on-chain activity",
];

export default function StudioAiCopilot({ domainName, draftProfile }: Props) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const toast = useToast();

  const [, setTitle] = useAtom(titleAtom);
  const [, setSubtitle] = useAtom(subtitleAtom);
  const [, setBio] = useAtom(bioAtom);
  const [, setSkills] = useAtom(skillsAtom);
  const [socialsArray, setSocialsArray] = useAtom(socialsArrayAtom);
  const [linksArray, setLinksArray] = useAtom(linksArrayAtom);
  const [, setLinksState] = useAtom(linksAtom);
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);

  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState("");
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
    if (proposal.kind === "profile_fields") {
      const p = proposal.payload || {};
      if (typeof p.title === "string" && p.title.trim()) setTitle(p.title.trim());
      if (typeof p.subtitle === "string" && p.subtitle.trim())
        setSubtitle(p.subtitle.trim());
      if (typeof p.bio === "string" && p.bio.trim()) setBio(p.bio.trim());
      if (typeof p.skills === "string" && p.skills.trim())
        setSkills(p.skills.trim());
    } else if (proposal.kind === "socials_and_links") {
      const p = proposal.payload || {};
      if (p.socials && typeof p.socials === "object") {
        const nextMap = new Map<string, string>();
        for (const item of socialsArray) {
          if (item.key && item.value) nextMap.set(item.key, item.value);
        }
        for (const [k, v] of Object.entries(p.socials)) {
          if (k && typeof v === "string" && v.trim()) {
            nextMap.set(k, v.trim());
          }
        }
        setSocialsArray(
          Array.from(nextMap.entries()).map(([key, value]) => ({ key, value }))
        );
      }
      if (Array.isArray(p.links) && p.links.length > 0) {
        const existingUrls = new Set(
          linksArray.map((l) => (l.url || "").toLowerCase().trim())
        );
        const newLinks = p.links
          .filter(
            (l: any) =>
              l &&
              l.url &&
              !existingUrls.has(String(l.url).toLowerCase().trim())
          )
          .map((l: any) => ({
            type: l.type || "simple link",
            title: String(l.title || l.url),
            url: String(l.url),
            image: "",
            content: "",
            styles: { size: "md" as const, icon: "RiLinksLine" },
          }));
        if (newLinks.length > 0) {
          const ordered = setOrderInCustomLinks([...newLinks, ...linksArray]);
          setLinksState(ordered);
        }
      }
    } else if (proposal.kind === "ai_agent_setup") {
      const p = proposal.payload || {};
      setAiConfig({
        ...aiConfig,
        ...(p.agentName ? { agentName: String(p.agentName) } : {}),
        ...(p.greeting ? { greeting: String(p.greeting) } : {}),
        ...(p.instructions ? { instructions: String(p.instructions) } : {}),
        ...(Array.isArray(p.starterPrompts) && p.starterPrompts.length > 0
          ? { starterPrompts: p.starterPrompts.slice(0, 3) }
          : {}),
      });
    }

    setAppliedIds((prev) => new Set(prev).add(proposal.id));
    toast({
      status: "success",
      title: "Applied to Studio draft",
      description:
        "Check the live preview, then click Publish when ready.",
      duration: 3000,
    });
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
      };
      const unsigned = { address, timestamp: Date.now(), nonce: crypto.randomUUID() };
      setIsAuthorizing(true);
      const signature = await signMessageAsync({ message: studioAuthMessage(domainName, unsigned, studioRequestDigest(payload)) });
      setIsAuthorizing(false);
      if (controller.signal.aborted) return;
      const res = await fetch("/api/ai/studio-assist", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, proof: { ...unsigned, signature } }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody?.error || `Studio AI request failed (HTTP ${res.status})`
        );
      }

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
                content: err?.message || "Could not reach Studio AI Copilot.",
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
        h="36px"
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
        AI Builder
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
                    Studio AI Builder
                  </Text>
                </HStack>
                <Text fontSize="12px" color="var(--bt-ink-muted)" fontWeight="400">
                  Web search, on-chain lookup &amp; 1-click profile drafting for {domainName}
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
                      Tell me your X handle, LinkedIn, GitHub, or website — I can
                      search the web, read your pages, inspect your on-chain
                      activity, and draft your profile, links, and AI Agent setup.
                      Nothing is written on-chain until you click{" "}
                      <Box as="span" fontWeight="600" color="#78A6FF">
                        Publish
                      </Box>
                      .
                    </Text>
                  </Box>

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
                    {STARTER_ACTIONS.map((prompt) => (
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
                                        : "AI Agent Draft"}
                                    </Badge>
                                    <Button
                                      size="xs"
                                      h="28px"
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
                                      onClick={() => applyProposal(prop)}
                                    >
                                      {isApplied ? "Applied" : "Apply to Draft"}
                                    </Button>
                                  </Flex>

                                  <Text fontSize="12px" color="var(--bt-ink-muted)" mb={2}>
                                    {prop.summary}
                                  </Text>

                                  {prop.kind === "profile_fields" && (
                                    <Stack spacing={1.5} fontSize="12.5px">
                                      {prop.payload.title && (
                                        <Text>
                                          <Box as="span" color="var(--bt-ink-muted)">Title: </Box>
                                          {prop.payload.title}
                                        </Text>
                                      )}
                                      {prop.payload.subtitle && (
                                        <Text>
                                          <Box as="span" color="var(--bt-ink-muted)">Subtitle: </Box>
                                          {prop.payload.subtitle}
                                        </Text>
                                      )}
                                      {prop.payload.bio && (
                                        <Text>
                                          <Box as="span" color="var(--bt-ink-muted)">Bio: </Box>
                                          {prop.payload.bio}
                                        </Text>
                                      )}
                                      {prop.payload.skills && (
                                        <Text>
                                          <Box as="span" color="var(--bt-ink-muted)">Skills: </Box>
                                          {prop.payload.skills}
                                        </Text>
                                      )}
                                    </Stack>
                                  )}

                                  {prop.kind === "socials_and_links" && (
                                    <Stack spacing={1.5} fontSize="12px">
                                      {prop.payload.socials &&
                                        Object.entries(prop.payload.socials).map(
                                          ([k, v]) => (
                                            <Text key={k} fontFamily="mono">
                                              {getSocialTitle(k) || k}: {String(v)}
                                            </Text>
                                          )
                                        )}
                                      {Array.isArray(prop.payload.links) &&
                                        prop.payload.links.map((l: any, i: number) => (
                                          <Text key={i}>
                                            Link: <strong>{l.title}</strong> → {l.url}
                                          </Text>
                                        ))}
                                    </Stack>
                                  )}

                                  {prop.kind === "ai_agent_setup" && (
                                    <Stack spacing={1.5} fontSize="12.5px">
                                      {prop.payload.agentName && (
                                        <Text>
                                          <Box as="span" color="var(--bt-ink-muted)">Name: </Box>
                                          {prop.payload.agentName}
                                        </Text>
                                      )}
                                      {prop.payload.greeting && (
                                        <Text>
                                          <Box as="span" color="var(--bt-ink-muted)">Greeting: </Box>
                                          {prop.payload.greeting}
                                        </Text>
                                      )}
                                      {prop.payload.instructions && (
                                        <Text noOfLines={4}>
                                          <Box as="span" color="var(--bt-ink-muted)">Instructions: </Box>
                                          {prop.payload.instructions}
                                        </Text>
                                      )}
                                    </Stack>
                                  )}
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
                                    h="24px"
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
                h="42px"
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
                h="42px"
                w="42px"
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
