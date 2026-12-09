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
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { RiAddLine, RiCloseLine } from "react-icons/ri";
import { showSkillsAtom, skillsAtom } from "core/atoms";
import { useAtom } from "jotai";
import { SKILLS } from "@/core/utils/constants";
import SettingsButton from "./SettingButton";

const SUGGESTED_SKILLS = [
  "AI Agents",
  "Base",
  "DeFi",
  "Onchain",
  ...SKILLS,
];

export default function ManageSkills() {
  const [skills, setSkills] = useAtom(skillsAtom);
  const [showSkills, setShowSkills] = useAtom(showSkillsAtom);
  const [customSkill, setCustomSkill] = useState("");

  const selectedList = useMemo(
    () =>
      skills
        ? Array.from(
            new Set(
              skills
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            )
          )
        : [],
    [skills]
  );

  const selectedLower = useMemo(
    () => new Set(selectedList.map((s) => s.toLowerCase())),
    [selectedList]
  );

  const setList = (next: string[]) => {
    setSkills(next.slice(0, 12).join(","));
  };

  const toggleSkill = (label: string) => {
    if (selectedLower.has(label.toLowerCase())) {
      setList(selectedList.filter((s) => s.toLowerCase() !== label.toLowerCase()));
    } else if (selectedList.length < 12) {
      setList([...selectedList, label]);
    }
  };

  const addCustom = () => {
    const cleaned = customSkill.trim().replace(/,/g, "").slice(0, 28);
    if (!cleaned) return;
    if (!selectedLower.has(cleaned.toLowerCase()) && selectedList.length < 12) {
      setList([...selectedList, cleaned]);
    }
    setCustomSkill("");
  };

  const quickSuggestions = useMemo(
    () =>
      SUGGESTED_SKILLS.filter((s) => !selectedLower.has(s.toLowerCase())).slice(
        0,
        14
      ),
    [selectedLower]
  );

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
    >
      <Stack spacing={4}>
        <Flex align="center" justify="space-between" gap={2}>
          <Stack spacing={0.5}>
            <Text
              fontFamily="mono"
              fontSize="11px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              Skills &amp; Tags
            </Text>
            <Text fontSize="12.5px" color="var(--bt-ink-muted)">
              Saved to your Basename <Box as="span" fontFamily="mono">keywords</Box> record and indexed by your AI Agent.
            </Text>
          </Stack>
          <Badge
            px={2.5}
            py={0.5}
            rounded="full"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink-muted)"
            fontFamily="mono"
            fontSize="11px"
          >
            {selectedList.length} / 12
          </Badge>
        </Flex>

        {/* Active selected pills */}
        {selectedList.length > 0 && (
          <Wrap spacing={2}>
            {selectedList.map((skill) => (
              <WrapItem key={skill}>
                <HStack
                  spacing={1.5}
                  pl={3}
                  pr={2}
                  h="32px"
                  rounded="full"
                  bg="rgba(0, 82, 255, 0.16)"
                  border="1px solid rgba(0, 82, 255, 0.45)"
                  color="#FFFFFF"
                  fontSize="12.5px"
                  fontWeight="600"
                >
                  <Text>{skill}</Text>
                  <Box
                    as="button"
                    type="button"
                    aria-label={`Remove ${skill}`}
                    display="inline-flex"
                    alignItems="center"
                    color="#78A6FF"
                    _hover={{ color: "#FFFFFF" }}
                    onClick={() => toggleSkill(skill)}
                  >
                    <RiCloseLine size={15} />
                  </Box>
                </HStack>
              </WrapItem>
            ))}
          </Wrap>
        )}

        {/* Add custom tag */}
        <HStack spacing={2}>
          <Input
            value={customSkill}
            onChange={(e) => setCustomSkill(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="Add a custom skill or role (e.g. Base Builder, Audits)…"
            h="40px"
            rounded="10px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            fontSize="13.5px"
            isDisabled={selectedList.length >= 12}
            _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
          />
          <Button
            h="40px"
            px={4}
            rounded="10px"
            bg="var(--bt-surface-2)"
            color="var(--bt-ink)"
            border="1px solid var(--bt-border-strong)"
            fontSize="13px"
            fontWeight="600"
            leftIcon={<RiAddLine size={15} />}
            isDisabled={!customSkill.trim() || selectedList.length >= 12}
            _hover={{ borderColor: "var(--bt-accent)" }}
            onClick={addCustom}
          >
            Add
          </Button>
        </HStack>

        {/* Suggested quick-pick pills */}
        <Stack spacing={1.5}>
          <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
            QUICK PICK
          </Text>
          <Wrap spacing={1.5}>
            {quickSuggestions.map((tag) => (
              <WrapItem key={tag}>
                <Button
                  size="xs"
                  h="30px"
                  px={3}
                  rounded="full"
                  bg="var(--bt-bg)"
                  color="var(--bt-ink-muted)"
                  border="1px solid var(--bt-border)"
                  fontSize="12px"
                  fontWeight="500"
                  isDisabled={selectedList.length >= 12}
                  _hover={{
                    color: "var(--bt-ink)",
                    borderColor: "var(--bt-accent)",
                    bg: "var(--bt-surface-2)",
                  }}
                  onClick={() => toggleSkill(tag)}
                >
                  + {tag}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
        </Stack>

        <SettingsButton
          title="Show skills on profile"
          value={showSkills}
          setValue={setShowSkills}
          top
          bottom
        />
      </Stack>
    </Box>
  );
}
