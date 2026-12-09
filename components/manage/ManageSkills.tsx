import { Box, Stack, Text } from "@chakra-ui/react";
import { showSkillsAtom, skillsAtom } from "core/atoms";
import { useAtom } from "jotai";
import SelectOption from "./SelectOption";
import { SKILLS } from "@/core/utils/constants";
import SettingsButton from "./SettingButton";

export default function ManageSkills() {
  const [skills, setSkills] = useAtom(skillsAtom);
  const [showSkills, setShowSkills] = useAtom(showSkillsAtom);

  const selected = skills
    ? skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((skill) => ({ label: skill, value: skill }))
    : [];

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
    >
      <Stack spacing={3.5}>
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
        >
          Skills &amp; Tags
        </Text>

        <SelectOption
          options={SKILLS.map((skill) => ({ label: skill, value: skill }))}
          value={selected}
          isMulti={true}
          setValue={(items: any) => {
            setSkills(
              Array.isArray(items)
                ? items.map((s: any) => s.label).join(",")
                : ""
            );
          }}
          title="Skills"
          showTitle={false}
        />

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
