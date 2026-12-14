import React, { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Collapse,
  Flex,
  HStack,
  IconButton,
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
  RiAddLine,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiEditLine,
} from "react-icons/ri";
import { useAtom, useAtomValue } from "jotai";
import { useAccount } from "wagmi";
import { aiConfigAtom, ethAtom, walletsArrayAtom } from "core/atoms";
import { truncAddress } from "core/utils";
import { walletsObjectToReceivingMap } from "core/lib/wallets";
import { normalizeX402PriceUsdc } from "core/lib/x402";
import { OwnerSkillDef, normalizeCommand } from "core/lib/ai/config";
import { OWNER_SKILL_TEMPLATES } from "core/lib/ai/skills/catalog";
import { TokenLogo } from "components/TokenLogo";

const X402_PRICE_PRESETS = ["0.10", "0.50", "1.00", "5.00"] as const;

export default function ManageCustomSkills({
  defaultExpanded = false,
}: { defaultExpanded?: boolean } = {}) {
  const toast = useToast();
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const ethWallet = useAtomValue(ethAtom);
  const walletsArr = useAtomValue(walletsArrayAtom);
  const { address: connectedAddress } = useAccount();
  const [expanded, setExpanded] = useState(defaultExpanded);

  const payoutAddress = useMemo(() => {
    const map = walletsObjectToReceivingMap(walletsArr);
    return map.evm || ethWallet || connectedAddress || "";
  }, [walletsArr, ethWallet, connectedAddress]);

  const [skillCmd, setSkillCmd] = useState("");
  const [skillLabel, setSkillLabel] = useState("");
  const [skillSummary, setSkillSummary] = useState("");
  const [skillInstructions, setSkillInstructions] = useState("");
  const [skillPrompt, setSkillPrompt] = useState("");
  const [skillNeedsInput, setSkillNeedsInput] = useState(false);
  const [skillX402Enabled, setSkillX402Enabled] = useState(false);
  const [skillPriceUsdc, setSkillPriceUsdc] = useState("0.50");
  const [editingId, setEditingId] = useState<string | null>(null);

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
        {
          ...tpl,
          id: `skill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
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
      promptTemplate: (skillPrompt.trim() || `Run ${skillLabel.trim()}`).slice(0, 200),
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

  const updateSkillPricing = (id: string, enabled: boolean, rawPrice?: string) => {
    setAiConfig((prev) => ({
      ...prev,
      customSkills: prev.customSkills.map((s) => {
        if (s.id !== id) return s;
        if (!enabled) {
          const { x402Enabled: _e, priceUsdc: _p, ...rest } = s;
          return rest;
        }
        const nextPrice = normalizeX402PriceUsdc(rawPrice ?? s.priceUsdc ?? "0.50") || "0.50";
        return { ...s, x402Enabled: true, priceUsdc: nextPrice };
      }),
    }));
  };

  const updateSkillCopy = (
    id: string,
    patch: Partial<Pick<OwnerSkillDef, "label" | "summary" | "instructions">>
  ) => {
    setAiConfig((prev) => ({
      ...prev,
      customSkills: prev.customSkills.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeCustomSkill = (id: string) => {
    if (editingId === id) setEditingId(null);
    setAiConfig((prev) => ({
      ...prev,
      customSkills: prev.customSkills.filter((s) => s.id !== id),
    }));
  };

  const paidCount = aiConfig.customSkills.filter((s) => s.x402Enabled && s.priceUsdc).length;

  return (
    <Box p={4} rounded="14px" bg="var(--bt-surface)" border="1px solid var(--bt-border)">
      <Flex
        as="button"
        type="button"
        w="100%"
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
            <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
              Custom Skills &amp; x402 Pricing
            </Text>
            <Badge
              px={2}
              py={0.5}
              rounded="full"
              bg="var(--bt-surface-2)"
              color="var(--bt-ink-muted)"
              fontFamily="mono"
              fontSize="10.5px"
            >
              {aiConfig.customSkills.length}/10
            </Badge>
            {paidCount > 0 && (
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
                {paidCount} paid
              </Badge>
            )}
          </HStack>
          <Text fontSize="12px" color="var(--bt-ink-muted)" noOfLines={1}>
            Create custom /commands and optionally charge Base USDC via x402
          </Text>
        </Stack>

        <Box color="var(--bt-ink-muted)" flexShrink={0} px={1}>
          {expanded ? <RiArrowUpSLine size={20} /> : <RiArrowDownSLine size={20} />}
        </Box>
      </Flex>

      <Collapse in={expanded} animateOpacity>
        <Box pt={4} mt={3} borderTop="1px solid var(--bt-border)">
          {/* Payout destination status */}
      <Flex
        mb={3.5}
        px={3}
        py={2.5}
        rounded="10px"
        bg="var(--bt-bg)"
        border="1px solid var(--bt-border)"
        align="center"
        justify="space-between"
        gap={2}
        flexWrap="wrap"
      >
        <HStack spacing={2}>
          <TokenLogo sym="USDC" size={16} chainId={8453} showChainBadge />
          <Text fontSize="12px" color="var(--bt-ink-muted)">
            {payoutAddress
              ? `Direct Base USDC payouts to ${truncAddress(payoutAddress)} (0% protocol fee)`
              : "Set an EVM payout address in Settings to enable x402 Base USDC gating."}
          </Text>
        </HStack>
      </Flex>

      {/* 1-click template gallery */}
      <Stack spacing={2} mb={4}>
        <Text fontSize="12px" fontWeight="600" color="var(--bt-ink-muted)">
          Quick-install templates:
        </Text>
        <Wrap spacing={1.5}>
          {OWNER_SKILL_TEMPLATES.map((tpl) => {
            const added = aiConfig.customSkills.some(
              (s) => s.command.toLowerCase() === tpl.command.toLowerCase()
            );
            return (
              <WrapItem key={tpl.command}>
                <Button
                  size="sm"
                  h="36px"
                  px={3}
                  rounded="8px"
                  bg={added ? "rgba(0, 82, 255, 0.14)" : "var(--bt-bg)"}
                  color={added ? "#93B8FF" : "var(--bt-ink)"}
                  border="1px solid"
                  borderColor={added ? "rgba(0, 82, 255, 0.45)" : "var(--bt-border-strong)"}
                  fontFamily="mono"
                  fontSize="12px"
                  leftIcon={added ? <RiCheckLine size={14} /> : <RiAddLine size={14} />}
                  _hover={{ borderColor: "var(--bt-accent)" }}
                  onClick={() => installTemplateSkill(tpl)}
                >
                  {tpl.command}
                </Button>
              </WrapItem>
            );
          })}
        </Wrap>
      </Stack>

      {/* Active custom skills */}
      {aiConfig.customSkills.length > 0 && (
        <Stack spacing={2.5} mb={4}>
          {aiConfig.customSkills.map((skill) => {
            const isPaid = Boolean(skill.x402Enabled && skill.priceUsdc);
            const isEditing = editingId === skill.id;
            return (
              <Stack
                key={skill.id}
                p={3.5}
                spacing={2.5}
                rounded="11px"
                bg="var(--bt-bg)"
                border="1px solid"
                borderColor={isPaid ? "rgba(34, 197, 94, 0.4)" : "var(--bt-border)"}
              >
                <Flex justify="space-between" align="flex-start" gap={2.5}>
                  <Stack spacing={0.5} minW={0} flex={1}>
                    <HStack spacing={2} flexWrap="wrap">
                      <Text fontFamily="mono" fontSize="12.5px" fontWeight="700" color="#60A5FA">
                        {skill.command}
                      </Text>
                      <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                        {skill.label}
                      </Text>
                      {isPaid ? (
                        <Badge
                          px={2}
                          py={0.5}
                          rounded="md"
                          bg="rgba(34, 197, 94, 0.16)"
                          color="#4ADE80"
                          fontFamily="mono"
                          fontSize="10.5px"
                          textTransform="none"
                        >
                          x402 · ${skill.priceUsdc} USDC
                        </Badge>
                      ) : (
                        <Badge
                          px={2}
                          py={0.5}
                          rounded="md"
                          bg="var(--bt-surface)"
                          color="var(--bt-ink-muted)"
                          fontFamily="mono"
                          fontSize="10px"
                          textTransform="none"
                        >
                          Free
                        </Badge>
                      )}
                    </HStack>
                    <Text fontSize="12.5px" color="var(--bt-ink-muted)" noOfLines={2}>
                      {skill.summary}
                    </Text>
                  </Stack>

                  <HStack spacing={1} flexShrink={0}>
                    <IconButton
                      aria-label={`Edit ${skill.command}`}
                      size="sm"
                      h="36px"
                      w="36px"
                      rounded="8px"
                      variant="ghost"
                      color={isEditing ? "#78A6FF" : "var(--bt-ink-muted)"}
                      _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                      icon={isEditing ? <RiCheckLine size={16} /> : <RiEditLine size={15} />}
                      onClick={() => setEditingId(isEditing ? null : skill.id)}
                    />
                    <IconButton
                      aria-label={`Remove ${skill.command}`}
                      size="sm"
                      h="36px"
                      w="36px"
                      rounded="8px"
                      variant="ghost"
                      color="var(--bt-ink-muted)"
                      _hover={{ color: "#F87171", bg: "rgba(239, 68, 68, 0.12)" }}
                      icon={<RiDeleteBin6Line size={15} />}
                      onClick={() => removeCustomSkill(skill.id)}
                    />
                  </HStack>
                </Flex>

                {isEditing && (
                  <Stack spacing={2} pt={1}>
                    <Input
                      h="36px"
                      rounded="8px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border-strong)"
                      fontSize="13px"
                      value={skill.label}
                      placeholder="Skill title"
                      onChange={(e) =>
                        updateSkillCopy(skill.id, { label: e.currentTarget.value.slice(0, 48) })
                      }
                    />
                    <Input
                      h="36px"
                      rounded="8px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border-strong)"
                      fontSize="12.5px"
                      value={skill.summary}
                      placeholder="Summary shown in / skills menu"
                      onChange={(e) =>
                        updateSkillCopy(skill.id, { summary: e.currentTarget.value.slice(0, 140) })
                      }
                    />
                    <Textarea
                      rows={2}
                      rounded="8px"
                      bg="var(--bt-surface)"
                      border="1px solid var(--bt-border-strong)"
                      fontSize="12.5px"
                      value={skill.instructions}
                      placeholder="Agent instructions for this skill…"
                      onChange={(e) =>
                        updateSkillCopy(skill.id, {
                          instructions: e.currentTarget.value.slice(0, 1200),
                        })
                      }
                    />
                  </Stack>
                )}

                {/* Per-skill x402 Monetization Bar */}
                <Flex
                  pt={2.5}
                  borderTop="1px solid var(--bt-border)"
                  align="center"
                  justify="space-between"
                  gap={2}
                  flexWrap="wrap"
                >
                  <HStack spacing={2} minH="36px">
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
                    <Text fontSize="12px" fontWeight="500" color="var(--bt-ink-muted)">
                      Gate with x402 (Base USDC)
                    </Text>
                  </HStack>

                  {isPaid && (
                    <HStack spacing={1.5} flexWrap="wrap">
                      {X402_PRICE_PRESETS.map((preset) => (
                        <Button
                          key={`${skill.id}-${preset}`}
                          size="sm"
                          h="36px"
                          px={2.5}
                          rounded="8px"
                          bg={
                            skill.priceUsdc === preset
                              ? "rgba(34, 197, 94, 0.2)"
                              : "var(--bt-surface)"
                          }
                          color={skill.priceUsdc === preset ? "#4ADE80" : "var(--bt-ink-muted)"}
                          border="1px solid"
                          borderColor={
                            skill.priceUsdc === preset
                              ? "rgba(34, 197, 94, 0.5)"
                              : "var(--bt-border)"
                          }
                          fontFamily="mono"
                          fontSize="11.5px"
                          onClick={() => updateSkillPricing(skill.id, true, preset)}
                        >
                          ${preset}
                        </Button>
                      ))}
                      <Input
                        h="36px"
                        w="84px"
                        px={2}
                        rounded="8px"
                        bg="var(--bt-surface)"
                        border="1px solid var(--bt-border-strong)"
                        color="var(--bt-ink)"
                        fontFamily="mono"
                        fontSize="12px"
                        key={`${skill.id}:${skill.priceUsdc}`}
                        aria-label={`Price in USDC for ${skill.label}`}
                        defaultValue={skill.priceUsdc}
                        onBlur={(e) =>
                          updateSkillPricing(skill.id, true, e.currentTarget.value)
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
        <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
          Create a custom skill
        </Text>
        <HStack spacing={2}>
          <Input
            h="40px"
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
            h="40px"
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
          h="40px"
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
          p={3}
          rounded="10px"
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border)"
        >
          <Flex justify="space-between" align="center" gap={2} minH="36px">
            <HStack spacing={2}>
              <Switch
                size="sm"
                colorScheme="green"
                isChecked={skillX402Enabled}
                onChange={(e) => setSkillX402Enabled(e.target.checked)}
              />
              <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
                Charge via x402 (Base USDC)
              </Text>
            </HStack>
            <Badge
              px={2}
              py={0.5}
              rounded="full"
              bg={skillX402Enabled ? "rgba(34, 197, 94, 0.14)" : "var(--bt-surface-2)"}
              color={skillX402Enabled ? "#4ADE80" : "var(--bt-ink-muted)"}
              fontFamily="mono"
              fontSize="10.5px"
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
                  size="sm"
                  h="36px"
                  px={3}
                  rounded="8px"
                  bg={skillPriceUsdc === preset ? "rgba(34, 197, 94, 0.2)" : "var(--bt-bg)"}
                  color={skillPriceUsdc === preset ? "#4ADE80" : "var(--bt-ink-muted)"}
                  border="1px solid"
                  borderColor={
                    skillPriceUsdc === preset ? "rgba(34, 197, 94, 0.5)" : "var(--bt-border)"
                  }
                  fontFamily="mono"
                  fontSize="12px"
                  onClick={() => setSkillPriceUsdc(preset)}
                >
                  ${preset}
                </Button>
              ))}
              <Input
                h="36px"
                w="88px"
                px={2}
                rounded="8px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border-strong)"
                color="var(--bt-ink)"
                fontFamily="mono"
                fontSize="12px"
                placeholder="0.50"
                value={skillPriceUsdc}
                onChange={(e) => setSkillPriceUsdc(e.currentTarget.value)}
              />
            </Flex>
          )}
        </Stack>

        <Flex align="center" justify="space-between" gap={2} flexWrap="wrap">
          <HStack spacing={2} minH="36px">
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
            h="40px"
            px={4}
            rounded="9px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            fontSize="13px"
            fontWeight="600"
            leftIcon={<RiAddLine size={16} />}
            _hover={{ bg: "var(--bt-accent-hover)" }}
            onClick={addCustomSkill}
          >
            Add Skill
          </Button>
        </Flex>
      </Stack>
        </Box>
      </Collapse>
    </Box>
  );
}
