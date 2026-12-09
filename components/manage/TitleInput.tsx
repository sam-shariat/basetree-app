import { Box, Input, Stack, Text } from "@chakra-ui/react";
import { subtitleAtom, titleAtom } from "core/atoms";
import { useAtom } from "jotai";

export default function TitleInput() {
  const [title, setTitle] = useAtom(titleAtom);
  const [subtitle, setSubtitle] = useAtom(subtitleAtom);

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
    >
      <Stack spacing={4}>
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
        >
          Identity
        </Text>

        <Stack spacing={1.5}>
          <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
            Display name
          </Text>
          <Input
            h="44px"
            rounded="10px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            fontSize="15px"
            color="var(--bt-ink)"
            placeholder="e.g. BaseTree"
            _placeholder={{ color: "var(--bt-ink-muted)" }}
            _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
          />
        </Stack>

        <Stack spacing={1.5}>
          <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
            Tagline or location
          </Text>
          <Input
            h="44px"
            rounded="10px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border-strong)"
            fontSize="15px"
            color="var(--bt-ink)"
            placeholder="e.g. Builder on Base · San Francisco"
            _placeholder={{ color: "var(--bt-ink-muted)" }}
            _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
            value={subtitle}
            onChange={(e) => setSubtitle(e.currentTarget.value)}
          />
        </Stack>
      </Stack>
    </Box>
  );
}
