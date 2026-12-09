import { Box, Stack, Text } from "@chakra-ui/react";
import React from "react";
import SettingsButton from "./SettingButton";
import { useAtom } from "jotai";
import {
  aiConfigAtom,
  avatarShapeAtom,
  avatarSizeAtom,
  headerModeAtom,
  horizontalSocialAtom,
  onchainScoreTypeAtom,
  showDomainAtom,
  showAiChatAtom,
  showOnChainScoreAtom,
  showSkillsAtom,
  socialButtonsAtom,
} from "core/atoms";
import { capFirstLetter } from "@/core/utils";
import SelectOption from "./SelectOption";
import SelectOptionButton from "./SelectOptionButton";

export default function ManageLayoutBox() {
  const [showDomain, setShowDomain] = useAtom(showDomainAtom);
  const [headerMode, setHeaderMode] = useAtom(headerModeAtom);
  const [horizontalSocial, setHorizontalSocial] = useAtom(horizontalSocialAtom);
  const [showSkills, setShowSkills] = useAtom(showSkillsAtom);
  const [socialButtons, setSocialButtons] = useAtom(socialButtonsAtom);
  const [avatarShape, setAvatarShape] = useAtom(avatarShapeAtom);
  const [avatarSize, setAvatarSize] = useAtom(avatarSizeAtom);
  const [showOnChainScore, setShowOnChainScore] = useAtom(showOnChainScoreAtom);
  const [showAiChat, setShowAiChat] = useAtom(showAiChatAtom);
  const [, setAiConfig] = useAtom(aiConfigAtom);
  const [onChainScoreType, setOnChainScoreType] = useAtom(onchainScoreTypeAtom);

  return (
    <Stack spacing={5}>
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
          Visibility &amp; Header
        </Text>

        <SettingsButton
          title="Show Basename handle"
          top
          value={showDomain}
          setValue={setShowDomain}
        />
        <SettingsButton
          title="AI Assistant chat"
          value={showAiChat}
          setValue={(val: boolean) => {
            setShowAiChat(val);
            setAiConfig((prev) => ({ ...prev, enabled: val }));
          }}
        />
        <SettingsButton
          title="Show OnChain Score"
          value={showOnChainScore}
          setValue={setShowOnChainScore}
        />
        <SettingsButton
          title="Show Skills"
          value={showSkills}
          setValue={setShowSkills}
        />
        <SettingsButton
          title="Compact horizontal header"
          value={headerMode}
          setValue={setHeaderMode}
        />
        <SettingsButton
          title="Social icon row"
          value={horizontalSocial}
          setValue={setHorizontalSocial}
        />
        <SettingsButton
          title="Full-width social buttons"
          value={socialButtons}
          setValue={setSocialButtons}
          bottom
        />
      </Box>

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
          Avatar Presentation
        </Text>
        <Stack spacing={4}>
          <SelectOptionButton
            options={["sm", "md", "lg"]}
            value={String(avatarSize)}
            setValue={(e: any) => setAvatarSize(e)}
            title="Size"
          />
          <SelectOption
            options={["hex", "circle", "round", "none"].map((item) => ({
              value: item,
              label: capFirstLetter(item),
            }))}
            value={String(avatarShape)}
            isMulti={false}
            setValue={(e: any) => setAvatarShape(e)}
            title="Shape"
            size="md"
          />
        </Stack>
      </Box>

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
          OnChain Score Display
        </Text>
        <SelectOptionButton
          options={["modal", "direct"]}
          title="Layout"
          value={onChainScoreType}
          setValue={setOnChainScoreType}
        />
      </Box>
    </Stack>
  );
}
