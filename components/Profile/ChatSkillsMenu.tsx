import React, { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { RiCloseLine } from "react-icons/ri";
import { TokenLogo } from "components/TokenLogo";
import {
  ChatSkillCategory,
  ChatSkillItem,
  filterSkills,
} from "core/lib/ai/skills/catalog";

interface Props {
  skills: readonly ChatSkillItem[];
  slashQuery?: string | null;
  onRunSkill: (skill: ChatSkillItem) => void;
  onPrefillSkill: (skill: ChatSkillItem) => void;
  onClose: () => void;
}

const CATEGORY_TABS: Array<{ id: "all" | ChatSkillCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "custom", label: "Custom" },
  { id: "onchain", label: "On-Chain" },
  { id: "web", label: "Web" },
  { id: "action", label: "Pay" },
];

export default function ChatSkillsMenu({
  skills,
  slashQuery = null,
  onRunSkill,
  onPrefillSkill,
  onClose,
}: Props) {
  const isSlashMode = slashQuery !== null;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | ChatSkillCategory>("all");

  const hasCustom = useMemo(
    () => skills.some((s) => s.isCustom),
    [skills]
  );

  const visibleTabs = useMemo(
    () =>
      hasCustom
        ? CATEGORY_TABS
        : CATEGORY_TABS.filter((t) => t.id !== "custom"),
    [hasCustom]
  );

  const filtered = useMemo(
    () =>
      filterSkills(
        skills,
        isSlashMode ? slashQuery || "" : search,
        isSlashMode ? "all" : category
      ),
    [skills, isSlashMode, slashQuery, search, category]
  );

  const handleSelect = (item: ChatSkillItem) => {
    if (item.needsInput) {
      onPrefillSkill(item);
    } else {
      onRunSkill(item);
    }
    onClose();
  };

  return (
    <Box
      position="absolute"
      bottom="calc(100% + 8px)"
      left={0}
      zIndex={40}
      w={["100%", "360px"]}
      maxW="calc(100vw - 2rem)"
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border-strong)"
      boxShadow="0 18px 44px rgba(0, 0, 0, 0.55)"
      overflow="hidden"
    >
      {/* Header */}
      <Box px={3} py={2.5} borderBottom="1px solid var(--bt-border)">
        <Flex align="center" justify="space-between" mb={isSlashMode ? 0 : 2}>
          <HStack spacing={2}>
            <Text
              fontFamily="mono"
              fontSize="11px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              Skills &amp; Commands
            </Text>
            <Badge
              px={1.5}
              py={0}
              rounded="md"
              bg="var(--bt-surface-2)"
              color="var(--bt-ink-muted)"
              fontFamily="mono"
              fontSize="10px"
            >
              {filtered.length}
            </Badge>
          </HStack>
          <Button
            size="sm"
            variant="ghost"
            minW="36px"
            w="36px"
            h="36px"
            p={0}
            rounded="8px"
            color="var(--bt-ink-muted)"
            _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
            onClick={onClose}
            aria-label="Close skills menu"
          >
            <RiCloseLine size={18} />
          </Button>
        </Flex>

        {!isSlashMode && (
          <>
            <Input
              size="sm"
              h="36px"
              rounded="8px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border)"
              color="var(--bt-ink)"
              fontFamily="mono"
              fontSize="12.5px"
              placeholder="Filter skills or /command…"
              value={search}
              _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <HStack spacing={1.5} mt={2} overflowX="auto">
              {visibleTabs.map((tab) => {
                const active = category === tab.id;
                return (
                  <Button
                    key={tab.id}
                    size="sm"
                    h="36px"
                    px={3}
                    rounded="8px"
                    fontSize="12px"
                    flexShrink={0}
                    fontWeight={active ? "600" : "500"}
                    bg={active ? "rgba(0, 82, 255, 0.18)" : "transparent"}
                    color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                    border="1px solid"
                    borderColor={active ? "var(--bt-accent)" : "transparent"}
                    _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                    onClick={() => setCategory(tab.id)}
                  >
                    {tab.label}
                  </Button>
                );
              })}
            </HStack>
          </>
        )}
      </Box>

      {/* Skill rows */}
      <Stack spacing={0} maxH="260px" overflowY="auto" p={1.5}>
        {filtered.length === 0 ? (
          <Box px={3} py={5} textAlign="center">
            <Text fontSize="12.5px" color="var(--bt-ink-muted)">
              No matching skills.
            </Text>
          </Box>
        ) : (
          filtered.map((item) => (
            <Box
              key={item.id}
              as="button"
              type="button"
              textAlign="left"
              w="100%"
              px={2.5}
              py={2}
              rounded="9px"
              transition="background 0.12s ease"
              _hover={{ bg: "var(--bt-surface-2)" }}
              onClick={() => handleSelect(item)}
            >
              <Flex align="center" justify="space-between" gap={2}>
                <HStack spacing={2} minW={0}>
                  <Text
                    fontFamily="mono"
                    fontSize="12px"
                    fontWeight="600"
                    color="#60A5FA"
                    flexShrink={0}
                  >
                    {item.command}
                  </Text>
                  <Text
                    fontSize="13px"
                    fontWeight="600"
                    color="var(--bt-ink)"
                    noOfLines={1}
                  >
                    {item.label}
                  </Text>
                </HStack>
                <HStack spacing={1.5} flexShrink={0}>
                  {item.x402Enabled && item.priceUsdc && (
                    <Badge
                      display="inline-flex"
                      alignItems="center"
                      gap="4px"
                      px={2}
                      py={0.5}
                      rounded="md"
                      bg="rgba(34, 197, 94, 0.16)"
                      color="#4ADE80"
                      fontFamily="mono"
                      fontSize="10px"
                      textTransform="none"
                    >
                      <TokenLogo sym="USDC" size={11} chainId={8453} />
                      x402 · ${item.priceUsdc} USDC
                    </Badge>
                  )}
                  {item.isCustom && (
                    <Badge
                      px={1.5}
                      py={0}
                      rounded="md"
                      bg="rgba(0, 82, 255, 0.16)"
                      color="#78A6FF"
                      fontSize="9.5px"
                      textTransform="none"
                    >
                      Custom
                    </Badge>
                  )}
                </HStack>
              </Flex>
              <Text
                fontSize="11.5px"
                color="var(--bt-ink-muted)"
                mt={0.5}
                noOfLines={2}
              >
                {item.summary}
              </Text>
            </Box>
          ))
        )}
      </Stack>
    </Box>
  );
}
