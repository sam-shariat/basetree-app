import { Box, Flex, Switch, Text } from "@chakra-ui/react";

interface Props {
  title: string;
  value: boolean;
  setValue: (next: boolean) => void;
  top?: boolean;
  bottom?: boolean;
}

export default function SettingsButton({
  title,
  value,
  setValue,
  top,
  bottom,
}: Props) {
  return (
    <Flex
      as="button"
      type="button"
      px={4}
      h="46px"
      w="100%"
      align="center"
      justify="space-between"
      bg="var(--bt-bg)"
      border="1px solid var(--bt-border)"
      borderTopWidth={top ? "1px" : "0px"}
      borderTopRadius={top ? "10px" : "0px"}
      borderBottomRadius={bottom ? "10px" : "0px"}
      transition="background 0.15s ease"
      _hover={{ bg: "var(--bt-surface-2)" }}
      onClick={() => setValue(!value)}
    >
      <Text fontSize="14px" fontWeight="500" color="var(--bt-ink)">
        {title}
      </Text>
      <Box pointerEvents="none">
        <Switch colorScheme="blue" size="md" isChecked={value} readOnly />
      </Box>
    </Flex>
  );
}
