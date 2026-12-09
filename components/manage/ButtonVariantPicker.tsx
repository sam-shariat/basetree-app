import { Box, Button, Flex, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import React from "react";
import { useAtom } from "jotai";
import { variantAtom, buttonBgColorAtom, roundAtom, lightModeAtom } from "core/atoms";
import { RiCheckLine } from "react-icons/ri";
import { BUTTON_VARIANTS } from "core/utils/constants";
import { getColor } from "core/utils";

export default function ButtonVariantPicker() {
  const [buttonBgColor] = useAtom(buttonBgColorAtom);
  const [round] = useAtom(roundAtom);
  const [lightMode] = useAtom(lightModeAtom);
  const [variant, setVariant] = useAtom(variantAtom);

  return (
    <Stack spacing={2.5} pt={4} borderTop="1px solid var(--bt-border)">
      <Flex align="center" justify="space-between">
        <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
          Button Style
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
          {variant}
        </Box>
      </Flex>
      <SimpleGrid columns={3} gap={2}>
        {BUTTON_VARIANTS.map((_variant) => {
          const active = variant === _variant;
          return (
            <Button
              key={`button-variant-${_variant}`}
              size="sm"
              h="38px"
              onClick={() => setVariant(_variant)}
              colorScheme={buttonBgColor}
              variant={_variant}
              color={getColor(_variant, buttonBgColor, lightMode)}
              rounded={round}
              outline={active ? "2px solid var(--bt-accent)" : "none"}
              outlineOffset="2px"
              fontSize="xs"
              gap={1}
            >
              {_variant}
              {active && <RiCheckLine size={14} />}
            </Button>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
