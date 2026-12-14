import { Box, Button, Flex, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import React from "react";
import { useAtom } from "jotai";
import { variantAtom, buttonBgColorAtom, roundAtom } from "core/atoms";
import { RiCheckLine } from "react-icons/ri";
import { BUTTON_ROUNDS } from "core/utils/constants";

const ROUND_LABELS: Record<string, string> = {
  none: "Sharp",
  md: "Medium",
  lg: "Rounded",
  full: "Pill",
};

export default function ButtonRoundPicker() {
  const [buttonBgColor] = useAtom(buttonBgColorAtom);
  const [round, setRound] = useAtom(roundAtom);
  const [variant] = useAtom(variantAtom);

  return (
    <Stack spacing={2.5} pt={4} borderTop="1px solid var(--bt-border)">
      <Flex align="center" justify="space-between">
        <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
          Button corners
        </Text>
        <Box
          as="span"
          px={2}
          py={0.5}
          fontFamily="mono"
          fontSize="11px"
          color="var(--bt-ink-muted)"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
          rounded={round}
        >
          {ROUND_LABELS[round] || round}
        </Box>
      </Flex>
      <SimpleGrid columns={4} gap={2}>
        {BUTTON_ROUNDS.map((_round) => {
          const active = round === _round;
          return (
            <Button
              key={`button-round-${_round}`}
              size="sm"
              h="38px"
              onClick={() => setRound(_round)}
              colorScheme={buttonBgColor}
              color={
                buttonBgColor === "dark" && variant !== "outline"
                  ? "white"
                  : undefined
              }
              variant={variant}
              rounded={_round}
              outline={active ? "2px solid var(--bt-accent)" : "none"}
              outlineOffset="2px"
              fontSize="xs"
              gap={1}
            >
              {ROUND_LABELS[_round] || _round}
              {active && <RiCheckLine size={14} />}
            </Button>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
