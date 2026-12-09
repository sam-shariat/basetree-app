import { Box, Button, Flex, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import React from "react";
import { useAtom } from "jotai";
import {
  variantAtom,
  buttonBgColorAtom,
  lightModeAtom,
  roundAtom,
} from "core/atoms";
import { RiCheckLine } from "react-icons/ri";
import { BUTTON_BG_COLORS } from "core/utils/constants";
import { getColor } from "core/utils";

interface Props {
  value?: string;
  setValue?: (next: string) => void;
}

export default function ButtonColorPicker({ value, setValue }: Props) {
  const [buttonBgColor, setButtonBgColor] = useAtom(buttonBgColorAtom);
  const [lightMode] = useAtom(lightModeAtom);
  const [round] = useAtom(roundAtom);
  const [variant] = useAtom(variantAtom);
  const activeColor = value ?? buttonBgColor;

  return (
    <Stack spacing={2.5} pt={4} borderTop="1px solid var(--bt-border)">
      <Flex align="center" justify="space-between">
        <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
          Button Color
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
          rounded="md"
        >
          {activeColor}
        </Box>
      </Flex>
      <SimpleGrid columns={[3, 4]} gap={2}>
        {BUTTON_BG_COLORS.map((bg) => {
          const isSelected = activeColor === bg;
          return (
            <Button
              key={`button-bg-color-${bg}`}
              size="sm"
              h="36px"
              onClick={() => (setValue ? setValue(bg) : setButtonBgColor(bg))}
              colorScheme={bg}
              fontSize="xs"
              variant={variant}
              color={getColor(variant, bg, lightMode)}
              rounded={round}
              outline={isSelected ? "2px solid var(--bt-accent)" : "none"}
              outlineOffset="2px"
              gap={1}
            >
              {bg}
              {isSelected && <RiCheckLine size={14} />}
            </Button>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
