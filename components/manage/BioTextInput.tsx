import { Box, Flex, Stack, Text, Textarea } from "@chakra-ui/react";
import { bioAtom } from "core/atoms";
import { useAtom } from "jotai";

export default function BioTextInput() {
  const [bio, setBio] = useAtom(bioAtom);
  const maxLen = 160;

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
      className="bio"
    >
      <Stack spacing={2.5}>
        <Flex align="center" justify="space-between">
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Bio
          </Text>
          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
            {bio.length}/{maxLen}
          </Text>
        </Flex>

        <Textarea
          w="100%"
          rows={3}
          maxLength={maxLen}
          placeholder="Short description shown on your BaseTree profile and share card…"
          rounded="10px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border-strong)"
          fontSize="15px"
          color="var(--bt-ink)"
          _placeholder={{ color: "var(--bt-ink-muted)" }}
          _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
          resize="vertical"
          value={bio}
          onChange={(e) => setBio(e.currentTarget.value)}
        />
      </Stack>
    </Box>
  );
}
