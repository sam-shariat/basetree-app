import { Button, Flex, Text } from "@chakra-ui/react";

interface Props { title?: string; value: string; setValue: (value: any) => void; options: any[] }
export default function SelectOptionButton({ title, value, setValue, options }: Props) {
  return <Flex gap={3} w="100%" align="center" justify={title ? "space-between" : "center"} wrap="wrap">
    {title && <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">{title}</Text>}
    <Flex role="group" aria-label={title || "Options"} gap={1} flexWrap="wrap" minW={0}>
      {options.map(option => <Button key={String(option)} h="44px" minW="44px" px={3} fontSize="13px" variant="outline" aria-pressed={String(value) === String(option)}
        bg={String(value) === String(option) ? "rgba(0,82,255,.16)" : "var(--bt-bg)"}
        borderColor={String(value) === String(option) ? "var(--bt-accent)" : "var(--bt-border-strong)"}
        color="var(--bt-ink)" onClick={() => setValue(option)}>{String(option)}</Button>)}
    </Flex>
  </Flex>;
}
