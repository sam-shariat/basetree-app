import React, { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  Heading,
  HStack,
  IconButton,
  Input,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { keyframes } from "@emotion/react";
import {
  RiAddLine,
  RiArrowLeftLine,
  RiArrowRightLine,
  RiCheckLine,
  RiDeleteBinLine,
  RiSmartphoneLine,
} from "react-icons/ri";
import { useAtom } from "jotai";
import {
  aiConfigAtom,
  bioAtom,
  horizontalSocialAtom,
  linksAtom,
  showAiChatAtom,
  socialsArrayAtom,
  titleAtom,
} from "core/atoms";
import { createBlock } from "core/lib/blocks/builder";
import {
  applyAssistantFocusPreset,
  buildRoleStarterBlocks,
  normalizeSocialHandle,
  upsertSocialEntry,
  WIZARD_ASSISTANT_FOCUS_OPTIONS,
  WIZARD_ROLE_PRESETS,
  type WizardAssistantFocus,
  type WizardRoleId,
  type WizardSocialKey,
} from "core/lib/studio/wizard";
import { SITE_URL_SHORT } from "core/utils/constants";
import { LinkIcon } from "components/logos";
import EditAvatar from "components/manage/EditAvatar";
import CropAvatar from "components/manage/CropAvatar";
import Preview from "components/Profile/Preview";

const fadeSlideIn = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;

interface OnboardingWizardProps {
  isOpen: boolean;
  domainName: string;
  draftJson: any;
  recipientAddress: string;
  onClose: () => void;
  onPublish: () => Promise<void> | void;
}

const STEP_META = [
  {
    key: "basics",
    focusLabel: "Profile identity",
    title: "Start with the basics",
    subtitle: "Set the display name, bio, and avatar visitors see first.",
  },
  {
    key: "socials",
    focusLabel: "Social links",
    title: "Connect your profiles",
    subtitle: "Add the handles visitors use to verify and follow your work.",
  },
  {
    key: "links",
    focusLabel: "Links & payments",
    title: "Add your first links",
    subtitle: "Start with a role preset or drop in a featured link.",
  },
  {
    key: "assistant",
    focusLabel: "AI Assistant",
    title: "Tune your AI assistant",
    subtitle: "Pick how your Basename agent greets visitors and handles requests.",
  },
  {
    key: "publish",
    focusLabel: "Final review",
    title: "Ready to publish on Base",
    subtitle: "Save everything on-chain in one confirmation, or keep fine-tuning in Studio.",
  },
] as const;

const SOCIAL_FIELDS: Array<{
  key: WizardSocialKey;
  label: string;
  placeholder: string;
}> = [
  { key: "com.twitter", label: "X (Twitter)", placeholder: "@handle" },
  { key: "xyz.farcaster", label: "Farcaster", placeholder: "@handle" },
  { key: "com.github", label: "GitHub", placeholder: "username" },
  { key: "org.telegram", label: "Telegram", placeholder: "@handle" },
];

export default function OnboardingWizard({
  isOpen,
  domainName,
  draftJson,
  recipientAddress,
  onClose,
  onPublish,
}: OnboardingWizardProps) {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const [title, setTitle] = useAtom(titleAtom);
  const [bio, setBio] = useAtom(bioAtom);
  const [socials, setSocials] = useAtom(socialsArrayAtom);
  const [, setHorizontalSocial] = useAtom(horizontalSocialAtom);
  const [links, setLinks] = useAtom(linksAtom);
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const [, setShowAiChat] = useAtom(showAiChatAtom);

  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [selectedRole, setSelectedRole] = useState<WizardRoleId | null>(null);
  const [selectedFocus, setSelectedFocus] =
    useState<WizardAssistantFocus>("collab");
  const [publishing, setPublishing] = useState(false);

  const socialValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const entry of socials) {
      if (entry.value) map[entry.key] = entry.value;
    }
    return map;
  }, [socials]);

  if (!isOpen) return null;

  const currentStep = STEP_META[step];

  const handleSocialChange = (key: WizardSocialKey, raw: string) => {
    const cleaned = raw.trim() ? normalizeSocialHandle(key, raw) : "";
    const normalizedEntries = socials.map((entry) => ({
      key: entry.key,
      value: String(entry.value || ""),
    }));
    const next = upsertSocialEntry(normalizedEntries, key, cleaned);
    setSocials(next);
    if (next.length > 0) setHorizontalSocial(true);
  };

  const handleApplyRolePreset = (role: WizardRoleId) => {
    const blocks = buildRoleStarterBlocks(role, recipientAddress);
    const existingKeys = new Set(
      links.map((b) => `${b.type}:${String(b.title || "").toLowerCase()}`)
    );
    const toAppend = blocks.filter(
      (b) => !existingKeys.has(`${b.type}:${String(b.title || "").toLowerCase()}`)
    );
    if (toAppend.length === 0) {
      toast({ status: "info", title: "Preset blocks are already added" });
      return;
    }
    setSelectedRole(role);
    setLinks([...links, ...toAppend]);
    toast({
      status: "success",
      title: `Added ${toAppend.length} ${role} starter blocks`,
      duration: 2000,
    });
  };

  const handleAddInlineLink = () => {
    const cleanUrl = newLinkUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      toast({
        status: "warning",
        title: "Enter a full URL starting with https://",
      });
      return;
    }
    const base = createBlock("simple link", recipientAddress);
    const item = {
      ...base,
      title: newLinkTitle.trim() || cleanUrl.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 48),
      url: cleanUrl,
    };
    setLinks([...links, item]);
    setNewLinkTitle("");
    setNewLinkUrl("");
  };

  const handleRemoveBlock = (id?: string) => {
    if (!id) return;
    setLinks(links.filter((b) => b.id !== id));
  };

  const handleSelectFocus = (focus: WizardAssistantFocus) => {
    setSelectedFocus(focus);
    setShowAiChat(true);
    setAiConfig((prev) =>
      applyAssistantFocusPreset(prev, focus, title || domainName)
    );
  };

  const handlePublishClick = async () => {
    try {
      setPublishing(true);
      await onPublish();
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Box
      position="fixed"
      inset={0}
      zIndex={1200}
      bg="var(--bt-bg)"
      display="flex"
      flexDirection="column"
      color="var(--bt-ink)"
    >
      {/* Top Bar */}
      <Flex
        h="60px"
        px={[4, 6]}
        align="center"
        justify="space-between"
        bg="var(--bt-surface)"
        borderBottom="1px solid var(--bt-border)"
        flexShrink={0}
        gap={3}
      >
        <HStack spacing={3} minW={0}>
          <Badge
            px={2.5}
            py={1}
            rounded="full"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border)"
            fontFamily="mono"
            fontSize="11.5px"
            color="var(--bt-ink)"
            textTransform="none"
            noOfLines={1}
          >
            {domainName}
          </Badge>
          <Text
            fontFamily="mono"
            fontSize="11.5px"
            color="var(--bt-ink-muted)"
            whiteSpace="nowrap"
          >
            Step {step + 1} of {STEP_META.length}
          </Text>
        </HStack>

        <HStack spacing={2}>
          <Button
            display={["inline-flex", "inline-flex", "inline-flex", "none"]}
            size="sm"
            h="36px"
            px={3}
            rounded="8px"
            variant="outline"
            borderColor="var(--bt-border-strong)"
            leftIcon={<RiSmartphoneLine size={15} />}
            onClick={() => setMobilePreviewOpen(true)}
          >
            Preview
          </Button>
          <Button
            size="sm"
            h="36px"
            px={3}
            rounded="8px"
            variant="ghost"
            color="var(--bt-ink-muted)"
            _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
            onClick={onClose}
          >
            Skip to editor
          </Button>
        </HStack>
      </Flex>

      {/* Split Stage */}
      <Flex flex="1" minH={0} overflow="hidden">
        {/* Left Step Panel */}
        <Flex
          direction="column"
          flex={["1", "1", "1", "0 0 50%"]}
          minW={0}
          h="100%"
          borderRight={["none", "none", "none", "1px solid var(--bt-border)"]}
        >
          <Box flex="1" minH={0} overflowY="auto" px={[4, 8]} py={[5, 8]}>
            <Stack
              key={step}
              maxW="520px"
              mx="auto"
              spacing={5}
              animation={`${fadeSlideIn} 0.24s cubic-bezier(0.22, 1, 0.36, 1)`}
              sx={{
                "@media (prefers-reduced-motion: reduce)": {
                  animation: "none",
                },
              }}
            >
              <Stack spacing={1.5}>
                <Heading
                  as="h2"
                  fontFamily="heading"
                  fontSize={["24px", "28px"]}
                  fontWeight="600"
                  letterSpacing="-0.02em"
                >
                  {currentStep.title}
                </Heading>
                <Text fontSize="14.5px" color="var(--bt-ink-muted)">
                  {currentStep.subtitle}
                </Text>
              </Stack>

              {/* Step 1: Basics */}
              {step === 0 && (
                <Stack spacing={4}>
                  <Stack spacing={1.5}>
                    <Text
                      as="label"
                      htmlFor="wizard-display-name"
                      fontSize="13px"
                      fontWeight="600"
                    >
                      Display name
                    </Text>
                    <Input
                      id="wizard-display-name"
                      h="44px"
                      rounded="10px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border-strong)"
                      placeholder={domainName.replace(/\.base\.eth$/i, "")}
                      value={title}
                      onChange={(e) => setTitle(e.currentTarget.value)}
                    />
                  </Stack>

                  <Stack spacing={1.5}>
                    <Text
                      as="label"
                      htmlFor="wizard-bio"
                      fontSize="13px"
                      fontWeight="600"
                    >
                      Short bio
                    </Text>
                    <Textarea
                      id="wizard-bio"
                      rows={3}
                      rounded="10px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border-strong)"
                      placeholder="What you build, create, or advise on Base…"
                      value={bio}
                      onChange={(e) => setBio(e.currentTarget.value)}
                    />
                  </Stack>

                  <EditAvatar />
                  <CropAvatar />
                </Stack>
              )}

              {/* Step 2: Social Profiles */}
              {step === 1 && (
                <Stack spacing={3}>
                  {SOCIAL_FIELDS.map((field) => (
                    <Stack key={field.key} spacing={1.5}>
                      <HStack spacing={2}>
                        <LinkIcon type={field.key} size={15} />
                        <Text fontSize="13px" fontWeight="600">
                          {field.label}
                        </Text>
                      </HStack>
                      <Input
                        h="44px"
                        rounded="10px"
                        bg="var(--bt-surface)"
                        border="1px solid var(--bt-border-strong)"
                        fontFamily="mono"
                        fontSize="13px"
                        placeholder={field.placeholder}
                        value={socialValues[field.key] || ""}
                        onChange={(e) =>
                          handleSocialChange(field.key, e.currentTarget.value)
                        }
                      />
                    </Stack>
                  ))}
                  <Text fontSize="12px" color="var(--bt-ink-muted)">
                    Handles update your public page immediately and are stored as standard Base ENS text records.
                  </Text>
                </Stack>
              )}

              {/* Step 3: Links & Blocks */}
              {step === 2 && (
                <Stack spacing={4}>
                  <Stack spacing={2}>
                    <Text fontSize="13px" fontWeight="600">
                      Quick starter sets
                    </Text>
                    <SimpleGrid columns={[1, 2]} spacing={2.5}>
                      {WIZARD_ROLE_PRESETS.map((preset) => {
                        const active = selectedRole === preset.id;
                        return (
                          <Button
                            key={preset.id}
                            h="auto"
                            minH="68px"
                            p={3.5}
                            rounded="12px"
                            flexDir="column"
                            alignItems="flex-start"
                            justifyContent="center"
                            gap={1}
                            bg={
                              active
                                ? "rgba(0, 82, 255, 0.14)"
                                : "var(--bt-surface)"
                            }
                            border="1px solid"
                            borderColor={
                              active
                                ? "var(--bt-accent)"
                                : "var(--bt-border-strong)"
                            }
                            _hover={{ borderColor: "var(--bt-accent)" }}
                            textAlign="left"
                            whiteSpace="normal"
                            onClick={() => handleApplyRolePreset(preset.id)}
                          >
                            <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                              {preset.label}
                            </Text>
                            <Text fontSize="11.5px" fontWeight="400" color="var(--bt-ink-muted)">
                              {preset.summary}
                            </Text>
                          </Button>
                        );
                      })}
                    </SimpleGrid>
                  </Stack>

                  <Stack
                    spacing={2.5}
                    p={3.5}
                    rounded="12px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border)"
                  >
                    <Text fontSize="13px" fontWeight="600">
                      Or add a custom link
                    </Text>
                    <Input
                      h="44px"
                      rounded="9px"
                      bg="var(--bt-bg)"
                      border="1px solid var(--bt-border-strong)"
                      placeholder="Link title (e.g. Portfolio)"
                      value={newLinkTitle}
                      onChange={(e) => setNewLinkTitle(e.currentTarget.value)}
                    />
                    <HStack spacing={2}>
                      <Input
                        h="44px"
                        flex={1}
                        rounded="9px"
                        bg="var(--bt-bg)"
                        border="1px solid var(--bt-border-strong)"
                        fontFamily="mono"
                        fontSize="12.5px"
                        placeholder="https://…"
                        value={newLinkUrl}
                        onChange={(e) => setNewLinkUrl(e.currentTarget.value)}
                      />
                      <Button
                        h="44px"
                        px={4}
                        rounded="9px"
                        bg="var(--bt-accent)"
                        color="#FFFFFF"
                        leftIcon={<RiAddLine size={16} />}
                        _hover={{ bg: "var(--bt-accent-hover)" }}
                        onClick={handleAddInlineLink}
                      >
                        Add
                      </Button>
                    </HStack>
                  </Stack>

                  {links.length > 0 && (
                    <Stack spacing={1.5}>
                      <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                        ON YOUR PAGE ({links.length})
                      </Text>
                      {links.slice(0, 5).map((item) => (
                        <Flex
                          key={item.id}
                          px={3}
                          py={2}
                          rounded="9px"
                          bg="var(--bt-surface)"
                          border="1px solid var(--bt-border)"
                          align="center"
                          justify="space-between"
                          gap={2}
                        >
                          <Text fontSize="13px" fontWeight="500" noOfLines={1}>
                            {item.title || item.type}
                          </Text>
                          <IconButton
                            aria-label={`Remove ${item.title || item.type}`}
                            size="sm"
                            h="32px"
                            w="32px"
                            variant="ghost"
                            color="var(--bt-ink-muted)"
                            _hover={{ color: "#F87171" }}
                            icon={<RiDeleteBinLine size={14} />}
                            onClick={() => handleRemoveBlock(item.id)}
                          />
                        </Flex>
                      ))}
                      {links.length > 5 && (
                        <Text fontSize="12px" color="var(--bt-ink-muted)">
                          +{links.length - 5} more blocks editable in Studio
                        </Text>
                      )}
                    </Stack>
                  )}
                </Stack>
              )}

              {/* Step 4: Tune AI Assistant */}
              {step === 3 && (
                <Stack spacing={4}>
                  <Stack spacing={2}>
                    <Text fontSize="13px" fontWeight="600">
                      Main focus for visitors
                    </Text>
                    <Stack spacing={2}>
                      {WIZARD_ASSISTANT_FOCUS_OPTIONS.map((opt) => {
                        const active = selectedFocus === opt.id;
                        return (
                          <Button
                            key={opt.id}
                            h="auto"
                            minH="62px"
                            p={3.5}
                            rounded="12px"
                            flexDir="column"
                            alignItems="flex-start"
                            gap={0.5}
                            bg={
                              active
                                ? "rgba(0, 82, 255, 0.14)"
                                : "var(--bt-surface)"
                            }
                            border="1px solid"
                            borderColor={
                              active
                                ? "var(--bt-accent)"
                                : "var(--bt-border-strong)"
                            }
                            _hover={{ borderColor: "var(--bt-accent)" }}
                            textAlign="left"
                            whiteSpace="normal"
                            onClick={() => handleSelectFocus(opt.id)}
                          >
                            <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                              {opt.title}
                            </Text>
                            <Text fontSize="12px" fontWeight="400" color="var(--bt-ink-muted)">
                              {opt.subtitle}
                            </Text>
                          </Button>
                        );
                      })}
                    </Stack>
                  </Stack>

                  <Stack spacing={1.5}>
                    <Text
                      as="label"
                      htmlFor="wizard-greeting"
                      fontSize="13px"
                      fontWeight="600"
                    >
                      Welcome message
                    </Text>
                    <Textarea
                      id="wizard-greeting"
                      rows={2}
                      rounded="10px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border-strong)"
                      placeholder="Ask me about my projects, Base activity, or send a direct request."
                      value={aiConfig.greeting || ""}
                      onChange={(e) =>
                        setAiConfig((prev) => ({
                          ...prev,
                          enabled: true,
                          greeting: e.currentTarget.value,
                        }))
                      }
                    />
                  </Stack>
                </Stack>
              )}

              {/* Step 5: Publish */}
              {step === 4 && (
                <Stack spacing={4}>
                  <Stack
                    spacing={2.5}
                    p={4}
                    rounded="14px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border-strong)"
                  >
                    {[
                      {
                        label: "Profile basics",
                        detail: title.trim()
                          ? `${title.trim()}${bio.trim() ? " · Bio set" : ""}`
                          : "Using Basename handle",
                      },
                      {
                        label: "Social profiles",
                        detail:
                          socials.length > 0
                            ? `${socials.length} connected`
                            : "None added yet",
                      },
                      {
                        label: "Links & blocks",
                        detail: `${links.length} ${
                          links.length === 1 ? "block" : "blocks"
                        } on page`,
                      },
                      {
                        label: "AI Assistant & Requests Inbox",
                        detail: "Enabled with verified on-chain tools",
                      },
                    ].map((row) => (
                      <Flex
                        key={row.label}
                        justify="space-between"
                        align="center"
                        gap={3}
                        py={1}
                      >
                        <HStack spacing={2}>
                          <RiCheckLine size={16} color="#4ADE80" />
                          <Text fontSize="13.5px" fontWeight="600">
                            {row.label}
                          </Text>
                        </HStack>
                        <Text
                          fontFamily="mono"
                          fontSize="11.5px"
                          color="var(--bt-ink-muted)"
                          textAlign="right"
                        >
                          {row.detail}
                        </Text>
                      </Flex>
                    ))}
                  </Stack>

                  <Stack spacing={2.5}>
                    <Button
                      h="44px"
                      rounded="10px"
                      bg="var(--bt-accent)"
                      color="#FFFFFF"
                      fontWeight="600"
                      fontSize="14px"
                      isLoading={publishing}
                      loadingText="Publishing…"
                      _hover={{ bg: "var(--bt-accent-hover)" }}
                      onClick={handlePublishClick}
                    >
                      Publish on Base
                    </Button>
                    <Button
                      h="44px"
                      rounded="10px"
                      variant="outline"
                      borderColor="var(--bt-border-strong)"
                      fontSize="14px"
                      fontWeight="600"
                      onClick={onClose}
                    >
                      Open full Studio editor
                    </Button>
                  </Stack>
                </Stack>
              )}
            </Stack>
          </Box>

          {/* Bottom Navigation Footer */}
          <Flex
            px={[4, 8]}
            py={3.5}
            bg="var(--bt-surface)"
            borderTop="1px solid var(--bt-border)"
            justify="space-between"
            align="center"
            gap={2}
            flexShrink={0}
          >
            <Button
              h="44px"
              px={4}
              rounded="9px"
              variant="outline"
              borderColor="var(--bt-border-strong)"
              isDisabled={step === 0}
              leftIcon={<RiArrowLeftLine size={15} />}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Back
            </Button>

            <HStack spacing={2}>
              {step < STEP_META.length - 1 ? (
                <>
                  <Button
                    h="44px"
                    px={3.5}
                    rounded="9px"
                    variant="ghost"
                    color="var(--bt-ink-muted)"
                    onClick={() =>
                      setStep((s) => Math.min(STEP_META.length - 1, s + 1))
                    }
                  >
                    Skip for now
                  </Button>
                  <Button
                    h="44px"
                    px={5}
                    rounded="9px"
                    bg="var(--bt-accent)"
                    color="#FFFFFF"
                    fontWeight="600"
                    rightIcon={<RiArrowRightLine size={15} />}
                    _hover={{ bg: "var(--bt-accent-hover)" }}
                    onClick={() =>
                      setStep((s) => Math.min(STEP_META.length - 1, s + 1))
                    }
                  >
                    Continue
                  </Button>
                </>
              ) : (
                <Button
                  h="44px"
                  px={5}
                  rounded="9px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  fontWeight="600"
                  isLoading={publishing}
                  loadingText="Publishing…"
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                  onClick={handlePublishClick}
                >
                  Publish on Base
                </Button>
              )}
            </HStack>
          </Flex>
        </Flex>

        {/* Right Live Assembling Preview Stage (Desktop >= 1000px) */}
        <Center
          display={["none", "none", "none", "flex"]}
          flex="1"
          h="100%"
          p={6}
          bg="radial-gradient(circle at 50% 0%, rgba(0, 82, 255, 0.1), transparent 62%)"
          overflow="hidden"
        >
          <Flex
            direction="column"
            w="390px"
            h="100%"
            maxH="calc(100vh - 116px)"
            rounded="28px"
            border="1px solid rgba(0, 82, 255, 0.35)"
            bg="var(--bt-surface)"
            boxShadow="0 28px 80px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(0, 82, 255, 0.14)"
            overflow="hidden"
            transition="box-shadow 0.25s ease, border-color 0.25s ease"
          >
            <Flex
              h="44px"
              px={4}
              align="center"
              justify="space-between"
              bg="rgba(16, 21, 30, 0.96)"
              borderBottom="1px solid var(--bt-border)"
              flexShrink={0}
            >
              <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)" noOfLines={1}>
                {SITE_URL_SHORT}/{domainName.replace(".bst", "")}
              </Text>
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg="rgba(0, 82, 255, 0.16)"
                color="#93B8FF"
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                {currentStep.focusLabel}
              </Badge>
            </Flex>
            <Box flex="1" minH={0} overflowY="auto" className="noscroll">
              <Preview json={draftJson} />
            </Box>
          </Flex>
        </Center>
      </Flex>

      {/* Mobile Live Preview Drawer */}
      <Drawer
        isOpen={mobilePreviewOpen}
        onClose={() => setMobilePreviewOpen(false)}
        placement="bottom"
        size="full"
      >
        <DrawerOverlay />
        <DrawerContent bg="var(--bt-surface)" color="var(--bt-ink)" maxH="95dvh">
          <DrawerHeader borderBottom="1px solid var(--bt-border)">
            Live preview · {domainName}
          </DrawerHeader>
          <DrawerCloseButton h="44px" w="44px" />
          <DrawerBody p={0} overflowY="auto">
            <Preview json={draftJson} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </Box>
  );
}
