import { Flex, Switch, Text } from "@chakra-ui/react";
interface Props { title: string; value: boolean; setValue: (next: boolean) => void; top?: boolean; bottom?: boolean }
export default function SettingsButton({ title, value, setValue, top, bottom }: Props) {
  return <Flex as="label" px={3} minH="46px" py={2} w="100%" align="center" justify="space-between" gap={3} cursor="pointer"
    bg="var(--bt-bg)" border="1px solid var(--bt-border)" borderTopWidth={top ? "1px" : "0px"}
    borderTopRadius={top ? "9px" : "0px"} borderBottomRadius={bottom ? "9px" : "0px"}>
    <Text fontSize="13px" fontWeight="500" color="var(--bt-ink)">{title}</Text>
    <Switch aria-label={title} isChecked={value} onChange={event => setValue(event.target.checked)} flexShrink={0} />
  </Flex>;
}
