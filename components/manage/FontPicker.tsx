import { Box, Button, Flex, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import React from "react";
import { useAtom } from "jotai";
import { fontAtom } from "core/atoms";
import { RiCheckLine } from "react-icons/ri";
import { FONTS } from "core/utils/constants";

export default function FontPicker() {
  const [font, setFont] = useAtom(fontAtom);

  return (
    <Stack spacing={2.5} pt={4} borderTop="1px solid var(--bt-border)">
      <Flex align="center" justify="space-between">
        <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
          Typography
        </Text>
        <Text fontFamily={font} fontSize="12.5px" color="var(--bt-ink-muted)">
          {font}
        </Text>
      </Flex>
      <SimpleGrid columns={2} gap={2}>
        {FONTS.map((_font) => {
          const active = font === _font;
          return (
            <Button
              key={`button-font-${_font}`}
              size="sm"
              h="40px"
              px={3}
              justifyContent="space-between"
              onClick={() => setFont(_font)}
              bg={active ? "rgba(0, 82, 255, 0.14)" : "var(--bt-bg)"}
              color={active ? "#FFFFFF" : "var(--bt-ink)"}
              border="1px solid"
              borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
              _hover={{
                bg: active ? "rgba(0, 82, 255, 0.2)" : "var(--bt-surface-2)",
                borderColor: active ? "var(--bt-accent)" : "var(--bt-border-strong)",
              }}
              fontFamily={_font}
              fontSize="13.5px"
              fontWeight="500"
              rounded="10px"
            >
              <Box as="span" isTruncated>
                {_font}
              </Box>
              {active && <RiCheckLine size={15} color="#78A6FF" />}
            </Button>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
